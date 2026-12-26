"""Read-only Markdown report for Kestrel replays, timed drives and DXGI observations.

python tools/car_validation/frame_report.py --compact trace.log logs/kestrel-frames.csv
python tools/car_validation/frame_report.py logs/kestrel_trace_1.csv --track ember

No Python package dependencies. Replay input can be the benchmark folder, the
console log, the JSON sidecar or one archived CSV. Each CSV is processed on its
own. Retain only numeric series needed for percentiles, never all frame rows.
"""
import argparse
import csv
import json
import math
import re
import sys
from array import array
from collections import Counter, defaultdict
from pathlib import Path


COURSES = 'alpine mesa harbour verde sakura marina quay cape ember'.split()
ARCHIVE = re.compile(r'(.+)-(' + '|'.join(COURSES) + r')-(\d+)$')
WINDOWS = ((2370, 2675), (2610, 2640), (3300, 3410))
PHASES = ('dry', 'rain', 'drying')
TIMING = ['Drive','N','Hz','p95','p99','Max','>50','GPU p95','GPU N','Wait slow','Wait normal','Cuts']
RAIN = ['Drive','Mean rain/wet','Exposure p95','Rays max','Queue max','Hits max','Emit/s max','Particles max']


def pct(ordered, p=95):
    return f'{ordered[(len(ordered)*p-1)//100]:.2f}' if ordered else '-'


def table(header, rows):
    for row in [header, ['---'] + ['---:']*(len(header)-1), *rows]:
        print('| ' + ' | '.join(str(x).replace('|', r'\|') for x in row) + ' |')
    print()


def rows(path):
    with path.open(encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        for row in reader:
            if None in row or None in row.values():
                raise ValueError(f'{path.name} line {reader.line_num} is incomplete')
            yield row


def gpu_samples(path):
    """Match delayed samples to their captured frame, not the delivery row."""
    result = {}
    for row in rows(path):
        if not {'current_frame', 'sample_frame', 'gpu_sample_ms'} <= row.keys():
            break
        key = int(row['sample_frame'])
        ms = float(row['gpu_sample_ms'])
        if key > 0 and ms > 0 and math.isfinite(ms):
            result.setdefault(key, ms)
    return result


def dimensions(row, meta):
    def pair(prefix):
        w, h = row.get(prefix+'_w'), row.get(prefix+'_h')
        if prefix == 'input' and not w:
            w, h = row.get('width'), row.get('height')
        if w and h:
            return f'{w}x{h}'
        return meta.get(prefix, '?')
    return '/'.join(pair(x) for x in ('output', 'base', 'input'))


class Group:
    def __init__(self):
        self.ms = array('d')
        self.gpu = array('d')
        self.wait = [0, 0]
        self.count = [0, 0]
        self.slow = self.cut = 0
        self.dim = Counter()
        self.exposure = array('d')
        self.peaks = Counter()
        self.rain = self.wet = 0

    def add(self, ms, gpu, wait, cut, dim, work):
        self.ms.append(ms)
        slow = ms > 50
        self.slow += slow
        if wait >= 0 and math.isfinite(wait):
            self.wait[slow] += wait > 20
            self.count[slow] += 1
        if gpu is not None:
            self.gpu.append(gpu)
        if cut:
            self.cut += 1
        self.dim[dim] += 1
        if work:
            rain, wet, exposure, *counters = work
            self.rain += rain
            self.wet += wet
            self.exposure.append(exposure)
            for i, v in enumerate(counters):
                self.peaks[i] = max(self.peaks[i], v)

    def results(self, label, cut):
        times = sorted(self.ms)
        n = len(times)
        def waits(slow):
            return f'{self.wait[slow]}/{self.count[slow]}' if self.count[slow] else '-'
        return [label, n, f'{1000*n/math.fsum(times):.2f}', pct(times), pct(times, 99),
                f'{times[-1]:.2f}', self.slow, pct(sorted(self.gpu)), len(self.gpu),
                waits(1), waits(0), cut]

    def weather(self, label):
        n = len(self.exposure)
        return [label, f'{self.rain/n:.2f}/{self.wet/n:.2f}', pct(sorted(self.exposure)),
                *(f'{self.peaks[j]:.0f}' for j in range(5))]


def summarize(path, meta, track_hint, compact=None, prefix=''):
    gpu = gpu_samples(path)
    legacy_seen = set()
    grouped = defaultdict(Group)
    cut_groups = [Group(), Group()]
    previous = None
    rejected = 0
    live = has_cuts = approximate = False
    totals = Group()
    flags = meta.get('flags', [])
    stride = .75 if '--kestrel-fast' in flags else 1/3 if '--kestrel-slow' in flags else .5
    start = 2370 if '--kestrel-approach' in flags else 0
    for i, row in enumerate(rows(path)):
        live = 'garage' in row
        has_cuts = 'cut_count' in row
        current = row.get('cut_count')
        cut = previous is not None and current != previous
        previous = current
        if live and (int(row['garage']) or int(row['replay']) or not int(row['running'])):
            continue
        track = COURSES[int(row['track'])] if live else track_hint
        ms = float(row['update_ms'])
        if not math.isfinite(ms) or ms <= 0:
            rejected += 1
            continue
        sample = None
        if 'current_frame' in row:
            sample = gpu.pop(int(row['current_frame']), None)
        elif 'sample_frame' in row:
            key = int(row['sample_frame'])
            v = float(row['gpu_sample_ms'])
            if key > 0 and key not in legacy_seen and math.isfinite(v) and v > 0:
                sample = v
                legacy_seen.add(key)
        work = None
        if 'exposure_ms' in row:
            work = tuple(float(row[k]) for k in ('rain','wetness','exposure_ms','exposure_queries',
                         'exposure_backlog','cache_hits','emission_rate','particles_estimate'))
        item = (ms, sample, float(row.get('physics_wait_ms', -1)), cut, dimensions(row, meta), work)
        totals.add(*item)
        grouped[track].add(*item)
        if live and has_cuts:
            cut_groups[cut].add(*item)
        if track == 'ember' and ('route_m' in row or not live):
            approximate = 'route_m' not in row
            distance = float(row.get('route_m', start+i*stride))
            for a, b in WINDOWS:
                if a <= distance < b:
                    grouped[f'ember {"~" if approximate else ""}{a}-{b} m'].add(*item)
        if track == 'harbour' and 0 <= int(row.get('phase', -1)) < 3:
            grouped['harbour '+PHASES[int(row['phase'])]].add(*item)
    if not totals.ms:
        print(f'{path.name} has no valid timed driving rows.\n')
        return
    if len([x for x in grouped if x in COURSES]) > 1:
        grouped['All timed'] = totals
    if cut_groups[1].ms:
        for group, name in zip(cut_groups, ['No cut', 'Cut changed']):
            if group.ms:
                grouped[name] = group
    if not live and 'polls' in meta and 'sample_frame' not in row:
        # v1.7 repeated the last known GPU time on every row, without its frame ID.
        # The unique MCP polls can only describe the full run.
        grouped[track_hint].gpu.extend(meta['polls'])
    if not live and meta.get('n') and len(totals.ms) != meta['n']:
        print(f'**Incomplete file**. Expected {meta["n"]} updates.\n')
    if rejected:
        print(f'Excluded {rejected} invalid update times.\n')
    weather = totals.exposure and (totals.rain or totals.wet or max(totals.exposure) or any(totals.peaks.values()))
    if compact is not None:
        for label, g in grouped.items():
            dim = g.dim.most_common(1)[0][0] + ('*' if len(g.dim)>1 else '')
            compact[0].append(g.results(prefix+label, g.cut if has_cuts else meta.get('cut','-'))+[dim])
            if weather and g.exposure:
                compact[1].append(g.weather(prefix+label))
        return
    if approximate:
        print('Legacy route distances use the scripted stride. GPU polls cover the whole run only.\n')
    print('Output/base/input ' + ', '.join(f'{dim} ({n})' for dim,n in totals.dim.most_common(5)) +
          (f' and {len(totals.dim)-5} more combinations' if len(totals.dim)>5 else '') + '.\n')
    table(TIMING, [g.results(label, g.cut if has_cuts else meta.get('cut','-')) for label,g in grouped.items()])
    if weather:
        table(RAIN, [g.weather(label) for label,g in grouped.items() if g.exposure])


def dxgi(path):
    """Only contiguous non-disjoint observations can describe ID deltas."""
    n = valid = repeats = gaps = missed = advanced = resets = 0
    errors = Counter()
    prev = None
    for row in rows(path):
        n += 1
        status = int(row['status'])
        if status:
            errors[f'0x{status & 0xffffffff:08X}'] += 1
            prev = None
            continue
        qpc, hz, sub, shown, refresh, sync, stamp = (int(row[k]) for k in
            ('qpc','hz','submitted','presented','present_refresh','sync_refresh','sync_qpc'))
        if min(qpc,hz,sub,shown,refresh,sync,stamp) <= 0 or shown > sub:
            prev = None
            continue
        valid += 1
        if prev is not None:
            q,h,s,p,r = prev
            if hz != h or qpc <= q or sub < s or shown < p or refresh < r:
                resets += 1
            elif shown == p:
                repeats += 1
            elif shown == p+1:
                advanced += 1
            else:
                gaps += 1
                missed += shown-p-1
        prev = (qpc,hz,sub,shown,refresh)
    table(['DXGI observations','Valid','Failed','Empty/inconsistent','Repeated','+1 ID','Gaps','Unseen IDs','Resets'],
          [[n,valid,sum(errors.values()),n-valid-sum(errors.values()),repeats,advanced,gaps,missed,resets]])
    if errors:
        print('Status counts ' + ', '.join(f'{code} ({count})' for code,count in errors.items()) + '.\n')
    print('DXGI includes menus. Asynchronous observations can miss IDs without dropped frames. '
          'These counters cannot establish display timing percentiles.\n')


def sidecar(path):
    # Only one report is decoded at a time. Discard captures and nested pass
    # timings before opening the frame series.
    if not path.is_file():
        return {}
    with path.open(encoding='utf-8-sig') as f:
        doc = json.load(f)
    info = {}
    counts = Counter()
    for trace in doc.get('traces', []):
        item = trace['stats']
        track = item['id']
        counts[track] += 1
        name = trace.get('csv', f'{path.stem}-{track}-{counts[track]}.csv')
        polls, dims = {}, Counter()
        for sample in trace.get('samples', []):
            frame, duration = sample.get('frame'), sample.get('gpu_ms')
            if frame and duration and math.isfinite(duration) and duration > 0:
                polls.setdefault(frame, duration)
            render = sample.get('render') or {}
            if render.get('width') and render.get('height'):
                dims[f'{render["width"]}x{render["height"]}'] += 1
        info[name] = dict(n=item['frames'], flags=doc.get('flags', []), polls=list(polls.values()),
                          cut='cmd' if trace.get('cutFrame') is not None else 'uncut',
                          output='x'.join(str(x) for x in doc.get('output', [])) or '?',
                          input=dims.most_common(1)[0][0] if dims else '?')
    return info


def discover(path):
    if path.is_dir():
        archives = sorted(f for f in path.glob('*.csv') if ARCHIVE.fullmatch(f.stem))
        yield from archives
        for d in [path, path/'logs', path/'Kestrel'/'logs']:
            for name in ['kestrel-frames.csv', 'kestrel-presents.csv']:
                if (d/name).is_file():
                    yield d/name
            if not archives:
                yield from sorted(d.glob('kestrel_trace_*.csv'))
    elif path.suffix.lower() == '.log':
        with path.open('rb') as f:
            enc = 'utf-16' if f.read(2) in (b'\xff\xfe', b'\xfe\xff') else 'utf-8-sig'
        with path.open(encoding=enc, errors='replace') as f:
            for line in f:
                if line.strip().startswith('report '):
                    report = Path(line.strip()[7:])
                    local = path.parent/report.name
                    yield from discover(local if local.exists() else report)
    elif path.suffix.lower() == '.json':
        yield from sorted(path.parent.glob(path.stem+'-*-*.csv'))
    else:
        yield path
        if path.name == 'kestrel-frames.csv' and path.with_name('kestrel-presents.csv').exists():
            yield path.with_name('kestrel-presents.csv')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('paths', nargs='+', type=Path)
    parser.add_argument('--track', choices=COURSES, help='Only needed for unnamed raw replay CSV files')
    parser.add_argument('--compact', action='store_true', help='Combine timing rows and weather rows across runs')
    args = parser.parse_args()
    print('Hz measures game updates per second. Times are milliseconds, using nearest-rank percentiles. '
          'Wait columns count physics waits >20 ms among slow (>50 ms) and normal updates. '
          'Live driving excludes menus, replay and stopped clocks. Cuts count changes in the cut counter '
          'or indicate a replay camera command. Distance ranges exclude the upper endpoint.\n')
    print('GPU N counts distinct positive profiler samples matched by captured frame when possible. '
          'Older live logs use the first delivery row. Legacy replays use unique profiler polls. '
          'A dash means the sample or denominator is unavailable.\n')
    previous, reports, seen = None, {}, set()
    compact = ([], []) if args.compact else None
    labels = {}
    failed = False
    for source in args.paths:
        files = list(discover(source))
        if not files:
            print(f'No traces found in {source}', file=sys.stderr)
            failed = True
        for path in files:
            path = path.resolve()
            if path in seen:
                continue
            seen.add(path)
            if not args.compact or path.name == 'kestrel-presents.csv':
                print(f'### {path.parent.name}/{path.name}\n')
            try:
                if path.name == 'kestrel-presents.csv':
                    dxgi(path)
                    continue
                m = ARCHIVE.fullmatch(path.stem)
                report = path.with_name(m[1]+'.json') if m else None
                if report != previous:
                    try:
                        reports = sidecar(report) if report else {}
                    except (json.JSONDecodeError, KeyError) as exc:
                        print(f'Skipped incomplete sidecar {report.name} ({exc})', file=sys.stderr)
                        reports = {}
                    previous = report
                meta = reports.get(path.name, {})
                prefix = ''
                if args.compact:
                    key = report or path
                    if key not in labels:
                        labels[key] = len(labels)+1
                        print(f'- Run {labels[key]} \u0060{key.parent.name}/{key.stem}\u0060 ' + ' '.join(meta.get('flags',[])))
                    prefix = str(labels[key]) + ('.'+m[3] if m else '') + ' '
                elif meta.get('flags'):
                    print(' '.join(meta['flags']) + '\n')
                summarize(path, meta, m[2] if m else args.track or 'replay', compact, prefix)
            except (ValueError, IndexError, KeyError, OSError) as error:
                print(f'{path.name} unavailable ({error})', file=sys.stderr)
                failed = True
    if compact and compact[0]:
        print('\nRun.attempt precedes the course. ~ indicates a legacy route estimate. '
              '* indicates the most frequent of multiple sizes.\n')
        table(TIMING+['Output/base/input'], compact[0])
        if compact[1]:
            table(RAIN, compact[1])
    return int(failed)


if __name__ == '__main__':
    sys.exit(main())
