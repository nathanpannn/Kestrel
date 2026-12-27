import unittest

from frame_report import report


class FrameJoin(unittest.TestCase):
    def setUp(self):
        self.frames, self.presents, self.capture = [], [], []
        for i in range(1, 6):
            q = i * 16666
            self.frames.append(dict(current_frame=i, sample_frame=i-1, gpu_sample_ms=8+i,
                                    limiter_wake_qpc=q-5000, warming="0", running="1", track="0",
                                    laps="1", route_m=i, update_ms=16.7, limiter_ms=3, vram_sample_mb=1200,
                                    output_w=3840, output_h=2160, base_w=2560, base_h=1440,
                                    input_w=1920, input_h=1080))
            self.presents.append(dict(render_frame=i+1, present_qpc=q, qpc=q+500, hz=1000000, submitted=i,
                                      acquire_qpc=q-4000, acquired_qpc=q-3500, commit_bytes=1024**3))
            self.capture.append(dict(ProcessID=12, SwapChainAddress="0xAB", QPCTime=q+30,
                                     Dropped="0", DisplayedTime="16.666"))

    def check_join(self):
        return report(self.frames, self.presents, 1, 4, self.capture, 12, 171)

    def test_delay(self):
        self.capture.extend([dict(self.capture[0], ProcessID=21), dict(self.capture[0], SwapChainAddress="0xC")])
        s, data = self.check_join()
        self.assertEqual(s["warm_drive_screen"], "within numeric limits")
        self.assertEqual([r["gpu_ms"] for r in data], [10, 11, 12, 13])
        self.assertEqual(s["metrics"]["acquire_ms"]["peak"], 0.5)
        self.assertEqual(s["dimensions_output_base_input"], [(3840, 2160, 2560, 1440, 1920, 1080)])
        self.capture[1]["DisplayedTime"] = "52"
        self.assertEqual(self.check_join()[0]["warm_drive_screen"], "outside numeric limits")

    def test_presentmon_v1(self):
        for row in self.capture:
            row["msBetweenDisplayChange"] = row.pop("DisplayedTime")
        s, _ = self.check_join()
        self.assertEqual(s["metrics"]["displayed_ms"]["n"], 4)

    def test_gaps(self):
        self.capture[0]["Dropped"] = "1"
        self.capture[1]["QPCTime"] = 0
        self.capture[2]["DisplayedTime"] = "NA"
        self.capture.append(self.capture[3])
        s, _ = self.check_join()
        self.assertEqual(s["display_observations"], dict(unknown=1, missing=1, ambiguous=1, discarded=1))
        self.assertEqual(s["warm_drive_screen"], "insufficient data")

    def test_repeated_render_id(self):
        self.presents[1]["render_frame"] = self.presents[0]["render_frame"]
        s, joined = self.check_join()
        self.assertEqual([j["frame"] for j in joined], [3, 4])
        self.assertEqual(s["warm_drive_screen"], "insufficient data")

    def test_no_capture(self):
        s, _ = report(self.frames, self.presents, 1, 4)
        self.assertEqual(s["metrics"]["displayed_ms"], {"n": 0})
        self.assertEqual(s["warm_drive_screen"], "insufficient data")

    def test_missing_gpu_and_outlier_context(self):
        self.frames[1].update(update_ms=81, rain=1, shader_queue=3)
        self.frames[-1]["gpu_sample_ms"] = "nan"
        s, _ = self.check_join()
        self.assertEqual(s["absent_gpu_samples"], 1)
        self.assertEqual(s["warm_drive_screen"], "insufficient data")
        self.assertEqual(s["longest_updates"][0]["shader_queue"], 3)
        self.assertEqual(s["longest_updates"][0]["gpu_ms"], 11)

    def test_conflicting_sample(self):
        self.frames.append(dict(self.frames[-1], current_frame=6, gpu_sample_ms=88))
        s, joined = self.check_join()
        self.assertEqual(s["conflicting_gpu_ids"], 1)
        self.assertIsNone(joined[-1]["gpu_ms"])
        self.assertEqual(s["warm_drive_screen"], "insufficient data")


if __name__ == "__main__":
    unittest.main()
