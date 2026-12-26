Hz measures game updates per second. Times are milliseconds, using nearest-rank percentiles. Wait columns count physics waits >20 ms among slow (>50 ms) and normal updates. Live driving excludes menus, replay and stopped clocks. Cuts count changes in the cut counter or indicate a replay camera command. Distance ranges exclude the upper endpoint.

GPU N counts distinct positive profiler samples matched by captured frame when possible. Older live logs use the first delivery row. Legacy replays use unique profiler polls. A dash means the sample or denominator is unavailable.

- Run 1 `baseline/performance180_performance_1798308130539` --kestrel-60 --kestrel-trace --kestrel-full-lap
- Run 2 `Kestrel/visual_performance_1798308265944` --kestrel-60 --kestrel-trace --kestrel-full-lap
- Run 3 `baseline/performance180_performance_1798308400594` --kestrel-60 --kestrel-trace --kestrel-full-lap
- Run 4 `Kestrel/visual_performance_1798308534584` --kestrel-60 --kestrel-trace --kestrel-full-lap
- Run 5 `baseline/performance180_performance_1798308668882` --kestrel-60 --kestrel-trace --kestrel-full-lap
- Run 6 `Kestrel/visual_performance_1798308803246` --kestrel-60 --kestrel-trace --kestrel-full-lap

Run.attempt precedes the course. ~ indicates a legacy route estimate. * indicates the most frequent of multiple sizes.

| Drive | N | Hz | p95 | p99 | Max | >50 | GPU p95 | GPU N | Wait slow | Wait normal | Cuts | Output/base/input |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.1 ember | 6840 | 60.00 | 16.67 | 16.98 | 17.76 | 0 | 8.19 | 215 | - | - | uncut | 1920x1080/?/1286x723 |
| 1.1 ember ~2370-2675 m | 610 | 60.00 | 16.67 | 17.07 | 17.44 | 0 | - | 0 | - | - | uncut | 1920x1080/?/1286x723 |
| 1.1 ember ~2610-2640 m | 60 | 60.00 | 16.67 | 16.75 | 16.75 | 0 | - | 0 | - | - | uncut | 1920x1080/?/1286x723 |
| 1.1 ember ~3300-3410 m | 220 | 60.00 | 16.68 | 17.23 | 17.35 | 0 | - | 0 | - | - | uncut | 1920x1080/?/1286x723 |
| 2.1 ember | 6840 | 60.00 | 16.83 | 17.30 | 18.02 | 0 | 8.31 | 439 | - | 0/6840 | uncut | 1920x1080/1920x1080/1286x723 |
| 2.1 ember 2370-2675 m | 610 | 60.00 | 16.91 | 17.59 | 17.82 | 0 | 7.87 | 39 | - | 0/610 | uncut | 1920x1080/1920x1080/1286x723 |
| 2.1 ember 2610-2640 m | 60 | 60.00 | 16.79 | 17.15 | 17.15 | 0 | 7.88 | 4 | - | 0/60 | uncut | 1920x1080/1920x1080/1286x723 |
| 2.1 ember 3300-3410 m | 220 | 60.00 | 16.80 | 17.04 | 17.30 | 0 | 7.46 | 14 | - | 0/220 | uncut | 1920x1080/1920x1080/1286x723 |
| 3.1 ember | 6840 | 60.00 | 16.67 | 16.93 | 17.83 | 0 | 7.48 | 214 | - | - | cmd | 1920x1080/?/1286x723 |
| 3.1 ember ~2370-2675 m | 610 | 60.00 | 16.67 | 17.09 | 17.40 | 0 | - | 0 | - | - | cmd | 1920x1080/?/1286x723 |
| 3.1 ember ~2610-2640 m | 60 | 60.00 | 16.67 | 17.35 | 17.35 | 0 | - | 0 | - | - | cmd | 1920x1080/?/1286x723 |
| 3.1 ember ~3300-3410 m | 220 | 60.00 | 16.67 | 16.75 | 16.82 | 0 | - | 0 | - | - | cmd | 1920x1080/?/1286x723 |
| 4.1 ember | 6840 | 60.00 | 16.80 | 17.23 | 18.05 | 0 | 6.79 | 440 | - | 0/6840 | cmd | 1920x1080/1920x1080/1286x723 |
| 4.1 ember 2370-2675 m | 610 | 60.00 | 16.85 | 17.25 | 17.63 | 0 | 7.32 | 39 | - | 0/610 | cmd | 1920x1080/1920x1080/1286x723 |
| 4.1 ember 2610-2640 m | 60 | 60.00 | 17.02 | 17.26 | 17.26 | 0 | 6.54 | 4 | - | 0/60 | cmd | 1920x1080/1920x1080/1286x723 |
| 4.1 ember 3300-3410 m | 220 | 60.00 | 16.83 | 17.16 | 18.05 | 0 | 6.41 | 15 | - | 0/220 | cmd | 1920x1080/1920x1080/1286x723 |
| 5.1 ember | 6840 | 60.00 | 16.72 | 17.14 | 17.97 | 0 | 7.74 | 215 | - | - | uncut | 1920x1080/?/1286x723 |
| 5.1 ember ~2370-2675 m | 610 | 60.00 | 16.69 | 17.18 | 17.67 | 0 | - | 0 | - | - | uncut | 1920x1080/?/1286x723 |
| 5.1 ember ~2610-2640 m | 60 | 60.00 | 16.67 | 17.66 | 17.66 | 0 | - | 0 | - | - | uncut | 1920x1080/?/1286x723 |
| 5.1 ember ~3300-3410 m | 220 | 60.00 | 16.74 | 17.17 | 17.79 | 0 | - | 0 | - | - | uncut | 1920x1080/?/1286x723 |
| 6.1 ember | 6840 | 60.00 | 16.77 | 17.25 | 23.48 | 0 | 7.96 | 439 | - | 0/6840 | uncut | 1920x1080/1920x1080/1286x723 |
| 6.1 ember 2370-2675 m | 610 | 60.00 | 16.67 | 17.20 | 17.68 | 0 | 7.71 | 39 | - | 0/610 | uncut | 1920x1080/1920x1080/1286x723 |
| 6.1 ember 2610-2640 m | 60 | 60.00 | 16.67 | 16.67 | 16.67 | 0 | 7.71 | 4 | - | 0/60 | uncut | 1920x1080/1920x1080/1286x723 |
| 6.1 ember 3300-3410 m | 220 | 59.99 | 16.72 | 19.80 | 21.92 | 0 | 11.52 | 14 | - | 0/220 | uncut | 1920x1080/1920x1080/1286x723 |

| Drive | Mean rain/wet | Exposure p95 | Rays max | Queue max | Hits max | Emit/s max | Particles max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.1 ember | 0.00/0.00 | 0.08 | 512 | 497 | 128 | 0 | 0 |
| 2.1 ember 2370-2675 m | 0.00/0.00 | 0.09 | 255 | 0 | 87 | 0 | 0 |
| 2.1 ember 2610-2640 m | 0.00/0.00 | 0.08 | 255 | 0 | 0 | 0 | 0 |
| 2.1 ember 3300-3410 m | 0.00/0.00 | 0.11 | 128 | 0 | 0 | 0 | 0 |
| 4.1 ember | 0.00/0.00 | 0.10 | 512 | 1536 | 128 | 0 | 0 |
| 4.1 ember 2370-2675 m | 0.00/0.00 | 0.09 | 255 | 0 | 0 | 0 | 0 |
| 4.1 ember 2610-2640 m | 0.00/0.00 | 0.09 | 255 | 0 | 0 | 0 | 0 |
| 4.1 ember 3300-3410 m | 0.00/0.00 | 0.06 | 128 | 0 | 0 | 0 | 0 |
| 6.1 ember | 0.00/0.00 | 0.09 | 512 | 497 | 128 | 0 | 0 |
| 6.1 ember 2370-2675 m | 0.00/0.00 | 0.09 | 255 | 0 | 87 | 0 | 0 |
| 6.1 ember 2610-2640 m | 0.00/0.00 | 0.08 | 255 | 0 | 0 | 0 | 0 |
| 6.1 ember 3300-3410 m | 0.00/0.00 | 0.08 | 128 | 0 | 0 | 0 | 0 |
