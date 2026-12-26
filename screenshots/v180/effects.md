Hz measures game updates per second. Times are milliseconds, using nearest-rank percentiles. Wait columns count physics waits >20 ms among slow (>50 ms) and normal updates. Live driving excludes menus, replay and stopped clocks. Cuts count changes in the cut counter or indicate a replay camera command. Distance ranges exclude the upper endpoint.

GPU N counts distinct positive profiler samples matched by captured frame when possible. Older live logs use the first delivery row. Legacy replays use unique profiler polls. A dash means the sample or denominator is unavailable.

- Run 1 `Kestrel/visual_balanced_1798306938646` --kestrel-rain --kestrel-fast --kestrel-trace
- Run 2 `Kestrel/visual_balanced_1798308954656` --kestrel-full-rain --kestrel-rain --kestrel-fast --kestrel-trace
- Run 3 `Kestrel/visual_balanced_1798308987154` --kestrel-half-rain --kestrel-rain --kestrel-fast --kestrel-trace
- Run 4 `Kestrel/visual_balanced_1798309017389` --kestrel-fresh-grid --kestrel-rain --kestrel-fast --kestrel-trace
- Run 5 `Kestrel/visual_balanced_1798309047557` --kestrel-no-spray --kestrel-rain --kestrel-fast --kestrel-trace
- Run 6 `Kestrel/visual_balanced_1798309077730` --kestrel-no-reflections --kestrel-rain --kestrel-fast --kestrel-trace
- Run 7 `Kestrel/visual_balanced_1798309107697` --kestrel-no-lens --kestrel-rain --kestrel-fast --kestrel-trace
- Run 8 `Kestrel/visual_balanced_1798309142516` --kestrel-no-bloom --kestrel-rain --kestrel-fast --kestrel-trace
- Run 9 `Kestrel/visual_balanced_1798309178696` --kestrel-rain --kestrel-slow --kestrel-trace
- Run 10 `Kestrel/visual_balanced_1798309215285` --kestrel-approach --kestrel-slow --kestrel-trace
- Run 11 `Kestrel/visual_balanced_1798309247099` --kestrel-approach --kestrel-fast --kestrel-trace

Run.attempt precedes the course. ~ indicates a legacy route estimate. * indicates the most frequent of multiple sizes.

| Drive | N | Hz | p95 | p99 | Max | >50 | GPU p95 | GPU N | Wait slow | Wait normal | Cuts | Output/base/input |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.1 harbour | 600 | 77.95 | 12.68 | 32.26 | 43.64 | 0 | 11.75 | 29 | - | 0/600 | cmd | 1920x1080/1920x1080/1440x810 |
| 2.1 harbour | 600 | 77.93 | 12.51 | 28.23 | 48.18 | 0 | 11.15 | 29 | - | 0/600 | cmd | 1920x1080/1920x1080/1440x810 |
| 3.1 harbour | 600 | 77.90 | 12.54 | 34.98 | 45.60 | 0 | 10.25 | 30 | - | 0/600 | cmd | 1920x1080/1920x1080/1440x810 |
| 4.1 harbour | 600 | 77.93 | 12.51 | 35.54 | 43.12 | 0 | 10.20 | 30 | - | 0/600 | cmd | 1920x1080/1920x1080/1440x810 |
| 5.1 harbour | 600 | 77.54 | 12.51 | 40.03 | 49.36 | 0 | 11.12 | 30 | - | 0/600 | cmd | 1920x1080/1920x1080/1440x810 |
| 6.1 harbour | 600 | 78.07 | 12.59 | 28.33 | 43.30 | 0 | 8.76 | 29 | - | 0/600 | cmd | 1920x1080/1920x1080/1440x810 |
| 7.1 harbour | 600 | 70.06 | 20.06 | 45.38 | 66.71 | 6 | 19.00 | 30 | 0/6 | 4/594 | cmd | 1920x1080/1920x1080/1440x810 |
| 8.1 harbour | 600 | 70.76 | 19.58 | 52.33 | 70.68 | 7 | 25.50 | 31 | 0/7 | 0/593 | cmd | 1920x1080/1920x1080/1440x810 |
| 9.1 harbour | 600 | 77.96 | 12.88 | 23.96 | 42.02 | 0 | 11.03 | 29 | - | 0/600 | uncut | 1920x1080/1920x1080/1440x810 |
| 10.1 ember | 600 | 80.00 | 12.50 | 12.60 | 13.05 | 0 | 11.99 | 29 | - | 0/600 | cmd | 1920x1080/1920x1080/1593x896 |
| 10.1 ember 2370-2675 m | 600 | 80.00 | 12.50 | 12.60 | 13.05 | 0 | 11.99 | 29 | - | 0/600 | cmd | 1920x1080/1920x1080/1593x896 |
| 11.1 ember | 600 | 80.00 | 12.51 | 12.59 | 12.94 | 0 | 12.21 | 29 | - | 0/600 | uncut | 1920x1080/1920x1080/1593x896 |
| 11.1 ember 2370-2675 m | 407 | 80.00 | 12.53 | 12.60 | 12.94 | 0 | 12.00 | 20 | - | 0/407 | uncut | 1920x1080/1920x1080/1593x896 |
| 11.1 ember 2610-2640 m | 40 | 80.00 | 12.54 | 12.94 | 12.94 | 0 | 11.12 | 1 | - | 0/40 | uncut | 1920x1080/1920x1080/1593x896 |

| Drive | Mean rain/wet | Exposure p95 | Rays max | Queue max | Hits max | Emit/s max | Particles max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.1 harbour | 1.00/1.00 | 0.13 | 512 | 1664 | 251 | 36000 | 80000 |
| 2.1 harbour | 1.00/1.00 | 0.13 | 512 | 1536 | 251 | 48000 | 80000 |
| 3.1 harbour | 1.00/1.00 | 0.15 | 512 | 1536 | 251 | 24000 | 68640 |
| 4.1 harbour | 1.00/1.00 | 0.15 | 512 | 1536 | 0 | 36000 | 80000 |
| 5.1 harbour | 1.00/1.00 | 0.08 | 512 | 1664 | 251 | 36000 | 80000 |
| 6.1 harbour | 1.00/1.00 | 0.18 | 512 | 1664 | 251 | 36000 | 80000 |
| 7.1 harbour | 1.00/1.00 | 0.24 | 512 | 1648 | 251 | 36000 | 80000 |
| 8.1 harbour | 1.00/1.00 | 0.23 | 512 | 1664 | 251 | 36000 | 80000 |
| 9.1 harbour | 1.00/1.00 | 0.14 | 512 | 372 | 123 | 36000 | 80000 |
| 10.1 ember | 0.00/0.00 | 0.14 | 512 | 15872 | 32 | 0 | 0 |
| 10.1 ember 2370-2675 m | 0.00/0.00 | 0.14 | 512 | 15872 | 32 | 0 | 0 |
| 11.1 ember | 0.00/0.00 | 0.16 | 512 | 15872 | 122 | 0 | 0 |
| 11.1 ember 2370-2675 m | 0.00/0.00 | 0.20 | 512 | 15872 | 86 | 0 | 0 |
| 11.1 ember 2610-2640 m | 0.00/0.00 | 0.13 | 382 | 0 | 0 | 0 | 0 |
