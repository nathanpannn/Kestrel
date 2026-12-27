"""Join a packaged --kestrel-frame-log capture to an optional PresentMon CSV.

Use raw QPC ticks at Present start (QPCTime or PresentStartQPC), not CPUStartTime.
DisplayedTime or MsBetweenDisplayChange must be durations in milliseconds.
Select a single uninterrupted warm lap with --first/--last (inclusive current_frame).
"""
import argparse
import csv
import json
import math
from bisect import bisect_left
from collections import Counter
from pathlib import Path


def rows(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream)


def stats(values):
    data = sorted(x for x in values if x is not None and math.isfinite(x) and x > 0)
    if not data:
        return {"n": 0}
    return {"n": len(data), "peak": max(data),
            **{f"p{p}": data[math.ceil(len(data) * p / 100) - 1] for p in (95, 99)}}


def match_display(source, pid, chain, presents):
    # A swap chain pointer in PresentMon and the application may differ (proxy).
    # Select both explicitly where necessary. Never infer a drop from an ID gap.
    times = [int(p["present_qpc"]) for p in presents]
    hz = int(presents[0]["hz"])
    if not times or times != sorted(times) or not times[0] or not hz:
        raise ValueError("Expected sorted positive raw Present QPC timestamps")
    matches = {}
    duplicates = set()
    outside = 0
    for row in source:
        if int(row["ProcessID"]) != pid or int(row["SwapChainAddress"], 0) != chain:
            continue
        tick = int(row.get("PresentStartQPC") or row["QPCTime"])
        i = bisect_left(times, tick)
        nearest = min((j for j in (i-1, i) if 0 <= j < len(times)), key=lambda j: abs(times[j]-tick))
        if abs(times[nearest]-tick) > hz * 0.001:
            outside += 1
            continue
        if nearest in matches:
            duplicates.add(nearest)
            matches[nearest] = ("ambiguous", None)
            continue
        dropped = row.get("Dropped", "").strip().lower() in {"1", "true", "yes"}
        duration = row.get("DisplayedTime") or row.get("msBetweenDisplayChange") or row.get("MsBetweenDisplayChange")
        try:
            ms = float(duration)
        except (ValueError, TypeError):
            ms = 0
        matches[nearest] = (("discarded", None) if dropped else
                            ("displayed", ms) if math.isfinite(ms) and ms > 0 else ("unknown", None))
    return matches, len(duplicates), outside


def report(frames, presents, first, last, capture=None, pid=None, address=None, offset=1):
    # Use the delayed measurement ID, not the frame when the query was read.
    readings = {}
    conflicts = set()
    for f in frames:
        sample, ms = int(f["sample_frame"]), float(f["gpu_sample_ms"])
        if not first <= sample <= last or not sample or not math.isfinite(ms) or ms <= 0:
            continue
        if sample in readings and readings[sample] != ms:
            conflicts.add(sample)
        readings[sample] = ms
    gpu = {k: v for k, v in readings.items() if k not in conflicts}
    scoped = [f for f in frames if first <= int(f["current_frame"]) <= last]
    # In the packaged loop a simulation update precedes the renderer tick.
    # Repeated IDs at startup are ambiguous. Exclude both, never pick a winner.
    ids_seen = Counter(int(f["current_frame"]) for f in scoped)
    by_id = {int(f["current_frame"]): f for f in scoped if ids_seen[int(f["current_frame"])] == 1}
    if not scoped or not presents:
        raise ValueError("Empty frame selection or presentation log")
    observed, duplicates, outside = ({}, 0, 0)
    if capture is not None:
        observed, duplicates, outside = match_display(capture, pid, address, presents)
    presented_ids = Counter(int(p["render_frame"]) for p in presents)
    joined = []
    previous = None
    for i, p in enumerate(presents):
        fid, hz = int(p["render_frame"])-offset, int(p["hz"])
        f = by_id.get(fid)
        returned = int(p["qpc"])
        interval = 1000*(returned-previous)/hz if previous else None
        previous = returned
        if f is None or presented_ids[fid+offset] != 1 or int(f["limiter_wake_qpc"]) > int(p["present_qpc"]):
            continue
        def delta(a, b):
            return 1000*(a-b)/hz if a >= b > 0 else None
        status, displayed = observed.get(i, ("missing" if capture is not None else "uncaptured", None))
        joined.append(dict(frame=fid, render_frame=fid+offset, track=f["track"], route_m=f["route_m"], lap=f["laps"],
                           update_ms=float(f["update_ms"]), gpu_ms=gpu.get(fid),
                           limiter_ms=float(f["limiter_ms"]), wake_to_present_ms=delta(int(p["present_qpc"]), int(f["limiter_wake_qpc"])),
                           acquire_ms=delta(int(p["acquired_qpc"]), int(p["acquire_qpc"])),
                           present_ms=delta(returned, int(p["present_qpc"])), return_interval_ms=interval,
                           display=status, displayed_ms=displayed, submitted=p["submitted"], qpc=p["present_qpc"]))
    if not joined:
        raise ValueError("No shared frame IDs for this swap chain")
    counts = Counter(j["display"] for j in joined)
    metrics = {k: stats(j[k] for j in joined) for k in joined[0] if k.endswith("_ms")}
    durations = [j["displayed_ms"] for j in joined if j["displayed_ms"]]
    display, samples = metrics["displayed_ms"], metrics["gpu_ms"]
    if durations:
        display.update(fps=len(durations)*1000/sum(durations), over_50=sum(x > 50 for x in durations))
    sizes = sorted({tuple(int(f[p+"_"+axis]) for p in ("output", "base", "input") for axis in ("w", "h"))
                    for f in scoped})
    ids = [j["frame"] for j in joined]
    gaps = sum(b != a+1 for a, b in zip(ids, ids[1:]))
    missing = last - first + 1 - len(set(ids))
    # Report exact context for outliers. A long Present call or acquire wait
    # is evidence of a wait, not proof of the driver or renderer responsible.
    def context(row):
        f = by_id[row["frame"]]
        return {**row, **{k: f[k] for k in ("rain", "wetness", "shader_queue", "pipeline_queue",
                "last_mount_ms", "saving", "particles_estimate", "exposure_backlog", "vram_sample_mb") if k in f}}
    def longest(metric):
        return [context(j) for j in sorted((j for j in joined if j[metric] is not None),
                                          key=lambda j: j[metric], reverse=True)[:10]]
    complete = (bool(durations) and counts["displayed"]+counts["discarded"] == len(joined)
                and len(set(ids)) == len(scoped) == len(joined) and not gaps and samples["n"] == len(joined)
                and ids[0] == first and ids[-1] == last and not duplicates and not outside
                and len(sizes) == 1 and all(f["warming"] == "0" and f["running"] == "1" for f in scoped))
    gate = "insufficient data"
    if complete:
        # Check each rolling five-minute window, including shorter laps.
        t, previous_stall, recurring = 0, -math.inf, False
        for duration in durations:
            if duration > 50:
                recurring |= t-previous_stall < 300000
                previous_stall = t
            t += duration
        gate = ("within numeric limits" if display["fps"] >= 59 and display["p95"] <= 17.5
                and display["p99"] <= 25 and samples["p95"] <= 14 and not recurring else "outside numeric limits")
    return dict(frames=len(scoped), joined=len(joined), render_offset=offset, frame_discontinuities=gaps,
                missing_or_ambiguous_frames=missing, repeated_update_ids=sum(n>1 for n in ids_seen.values()),
                repeated_render_ids=sum(n>1 for i,n in presented_ids.items() if first<=i-offset<=last),
                absent_gpu_samples=len(joined)-samples["n"], conflicting_gpu_ids=len(conflicts),
                longest_updates=longest("update_ms"), longest_displays=longest("displayed_ms"),
                display_observations=dict(counts), ambiguous_presents=duplicates, unmatched_capture_rows=outside,
                dimensions_output_base_input=sizes, peak_commit_mib=max(int(p["commit_bytes"]) for p in presents)/2**20,
                peak_vram_sample_mb=max(float(f["vram_sample_mb"]) for f in scoped),
                warming_frames=sum(f["warming"] == "1" for f in scoped),
                metrics=metrics, warm_drive_screen=gate), joined


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("logs", type=Path)
    parser.add_argument("--presentmon", type=Path)
    parser.add_argument("--pid", type=int)
    parser.add_argument("--chain", type=lambda x: int(x, 0), help="engine chain address, required for multiple chains")
    parser.add_argument("--capture-chain", type=lambda x: int(x, 0), help="PresentMon chain, defaults to engine address")
    parser.add_argument("--first", type=int)
    parser.add_argument("--last", type=int)
    parser.add_argument("--joined", type=Path)
    parser.add_argument("--render-offset", type=int, choices=(0, 1), default=1,
                        help="render_frame minus current_frame, verify with a timing trace")
    args = parser.parse_args()
    frames = list(rows(args.logs/"kestrel-frames.csv"))
    if not frames:
        parser.error("no logged update frames")
    if args.first is None:
        args.first = min(int(f["current_frame"]) for f in frames)
    if args.last is None:
        args.last = max(int(f["current_frame"]) for f in frames)
    presents = list(rows(args.logs/"kestrel-presents.csv"))
    chains = Counter(int(p["chain"]) for p in presents)
    if args.chain is None and len(chains) != 1:
        parser.error(f"choose --chain from {dict(chains)}")
    chain = args.chain if args.chain is not None else next(iter(chains))
    if args.presentmon and not args.pid:
        parser.error("specify --pid of Kestrel.exe")
    summary, joined = report(frames, [p for p in presents if int(p["chain"]) == chain],
                             args.first, args.last, rows(args.presentmon) if args.presentmon else None,
                             args.pid, args.capture_chain or chain, args.render_offset)
    if args.joined:
        with args.joined.open("x", encoding="utf8", newline="") as output:
            writer = csv.DictWriter(output, list(joined[0]))
            writer.writeheader()
            writer.writerows(joined)
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
