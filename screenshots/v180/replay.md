Hz measures game updates per second. Times are milliseconds, using nearest-rank percentiles. Wait columns count physics waits >20 ms among slow (>50 ms) and normal updates. Live driving excludes menus, replay and stopped clocks. Cuts count changes in the cut counter or indicate a replay camera command. Distance ranges exclude the upper endpoint.

GPU N counts distinct positive profiler samples matched by captured frame when possible. Older live logs use the first delivery row. Legacy replays use unique profiler polls. A dash means the sample or denominator is unavailable.

- Run 1 `baseline/performance180_performance_1798304836283` --kestrel-60 --kestrel-trace --kestrel-full-lap
- Run 2 `Kestrel/visual_performance_1798306022752` --kestrel-60 --kestrel-trace --kestrel-full-lap
- Run 3 `Kestrel/visual_performance_1798306261050` --kestrel-60 --kestrel-stock-workers --kestrel-trace --kestrel-full-lap
- Run 4 `Kestrel/visual_performance_1798306561090` --kestrel-60 --kestrel-trace --kestrel-full-lap
- Run 5 `Kestrel/visual_performance_1798306767259` --kestrel-60 --kestrel-trace
- Run 6 `Kestrel/visual_balanced_1798306938646` --kestrel-rain --kestrel-fast --kestrel-trace

Run.attempt precedes the course. ~ indicates a legacy route estimate. * indicates the most frequent of multiple sizes.

| Drive | N | Hz | p95 | p99 | Max | >50 | GPU p95 | GPU N | Wait slow | Wait normal | Cuts | Output/base/input |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.1 ember | 6840 | 59.65 | 17.56 | 19.76 | 39.69 | 0 | 8.02 | 215 | - | - | uncut | 1920x1080/?/1286x723 |
| 1.1 ember ~2370-2675 m | 610 | 59.95 | 17.50 | 18.05 | 18.93 | 0 | - | 0 | - | - | uncut | 1920x1080/?/1286x723 |
| 1.1 ember ~2610-2640 m | 60 | 60.00 | 17.32 | 17.91 | 17.91 | 0 | - | 0 | - | - | uncut | 1920x1080/?/1286x723 |
| 1.1 ember ~3300-3410 m | 220 | 57.80 | 20.74 | 28.89 | 35.19 | 0 | - | 0 | - | - | uncut | 1920x1080/?/1286x723 |
| 1.1 harbour | 3423 | 56.21 | 23.93 | 32.18 | 50.71 | 1 | 6.72 | 114 | - | - | uncut | 1920x1080/?/1286x723 |
| 2.1 ember | 6840 | 58.85 | 16.67 | 16.98 | 248.78 | 17 | 8.15 | 447 | 17/17 | 17/6823 | uncut | 1920x1080/1920x1080/1286x723 |
| 2.1 ember 2370-2675 m | 610 | 60.00 | 16.67 | 16.72 | 16.87 | 0 | 8.01 | 39 | - | 0/610 | uncut | 1920x1080/1920x1080/1286x723 |
| 2.1 ember 2610-2640 m | 60 | 60.00 | 16.67 | 16.75 | 16.75 | 0 | 8.30 | 4 | - | 0/60 | uncut | 1920x1080/1920x1080/1286x723 |
| 2.1 ember 3300-3410 m | 220 | 60.00 | 16.67 | 17.36 | 17.60 | 0 | 7.44 | 14 | - | 0/220 | uncut | 1920x1080/1920x1080/1286x723 |
| 2.1 harbour | 3423 | 59.47 | 16.69 | 18.91 | 67.08 | 5 | 7.67 | 222 | 5/5 | 19/3418 | uncut | 1920x1080/1920x1080/1286x723 |
| 3.1 ember | 6840 | 58.84 | 16.98 | 26.44 | 105.70 | 17 | 8.29 | 439 | 1/17 | 28/6823 | uncut | 1920x1080/1920x1080/1286x723 |
| 3.1 ember 2370-2675 m | 610 | 60.00 | 16.79 | 17.31 | 20.09 | 0 | 8.14 | 39 | - | 0/610 | uncut | 1920x1080/1920x1080/1286x723 |
| 3.1 ember 2610-2640 m | 60 | 60.00 | 16.68 | 16.82 | 16.82 | 0 | 7.85 | 4 | - | 0/60 | uncut | 1920x1080/1920x1080/1286x723 |
| 3.1 ember 3300-3410 m | 220 | 60.00 | 16.78 | 17.81 | 18.03 | 0 | 8.39 | 14 | - | 0/220 | uncut | 1920x1080/1920x1080/1286x723 |
| 4.1 ember | 6840 | 59.99 | 16.73 | 17.24 | 21.36 | 0 | 10.59 | 436 | - | 0/6840 | uncut | 1920x1080/1920x1080/1286x723 |
| 4.1 ember 2370-2675 m | 610 | 60.00 | 16.73 | 17.20 | 17.50 | 0 | 7.23 | 39 | - | 0/610 | uncut | 1920x1080/1920x1080/1286x723 |
| 4.1 ember 2610-2640 m | 60 | 60.00 | 16.67 | 17.14 | 17.14 | 0 | 7.16 | 4 | - | 0/60 | uncut | 1920x1080/1920x1080/1286x723 |
| 4.1 ember 3300-3410 m | 220 | 60.00 | 16.67 | 17.04 | 17.31 | 0 | 6.90 | 14 | - | 0/220 | uncut | 1920x1080/1920x1080/1286x723 |
| 4.1 harbour | 3423 | 60.00 | 16.71 | 17.03 | 18.02 | 0 | 6.80 | 220 | - | 0/3423 | uncut | 1920x1080/1920x1080/1286x723 |
| 5.1 alpine | 600 | 60.00 | 16.67 | 17.18 | 17.45 | 0 | 7.04 | 38 | - | 0/600 | cmd | 1920x1080/1920x1080/1286x723 |
| 5.1 cape | 600 | 60.00 | 16.70 | 16.88 | 17.24 | 0 | 7.35 | 38 | - | 0/600 | cmd | 1920x1080/1920x1080/1286x723 |
| 5.1 ember | 600 | 60.00 | 16.68 | 16.88 | 17.68 | 0 | 7.50 | 39 | - | 0/600 | cmd | 1920x1080/1920x1080/1286x723 |
| 5.1 marina | 600 | 60.00 | 16.83 | 17.08 | 17.25 | 0 | 6.60 | 38 | - | 0/600 | cmd | 1920x1080/1920x1080/1286x723 |
| 5.1 mesa | 600 | 60.00 | 16.69 | 16.87 | 17.29 | 0 | 7.40 | 39 | - | 0/600 | cmd | 1920x1080/1920x1080/1286x723 |
| 5.1 quay | 600 | 60.00 | 16.68 | 16.81 | 17.16 | 0 | 6.81 | 39 | - | 0/600 | cmd | 1920x1080/1920x1080/1286x723 |
| 5.1 sakura | 600 | 60.00 | 16.67 | 16.92 | 17.51 | 0 | 7.13 | 38 | - | 0/600 | cmd | 1920x1080/1920x1080/1286x723 |
| 5.1 verde | 600 | 60.00 | 16.67 | 16.70 | 16.87 | 0 | 8.00 | 38 | - | 0/600 | cmd | 1920x1080/1920x1080/1286x723 |
| 6.1 harbour | 600 | 77.95 | 12.68 | 32.26 | 43.64 | 0 | 11.75 | 29 | - | 0/600 | cmd | 1920x1080/1920x1080/1440x810 |

| Drive | Mean rain/wet | Exposure p95 | Rays max | Queue max | Hits max | Emit/s max | Particles max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.1 ember | 0.00/0.00 | 0.08 | 512 | 497 | 128 | 0 | 0 |
| 2.1 ember 2370-2675 m | 0.00/0.00 | 0.08 | 255 | 0 | 87 | 0 | 0 |
| 2.1 ember 2610-2640 m | 0.00/0.00 | 0.09 | 255 | 0 | 0 | 0 | 0 |
| 2.1 ember 3300-3410 m | 0.00/0.00 | 0.07 | 128 | 0 | 0 | 0 | 0 |
| 2.1 harbour | 0.00/0.00 | 0.10 | 256 | 0 | 254 | 0 | 0 |
| 3.1 ember | 0.00/0.00 | 0.16 | 512 | 497 | 128 | 0 | 0 |
| 3.1 ember 2370-2675 m | 0.00/0.00 | 0.16 | 255 | 0 | 87 | 0 | 0 |
| 3.1 ember 2610-2640 m | 0.00/0.00 | 0.16 | 255 | 0 | 0 | 0 | 0 |
| 3.1 ember 3300-3410 m | 0.00/0.00 | 0.17 | 128 | 0 | 0 | 0 | 0 |
| 4.1 ember | 0.00/0.00 | 0.15 | 512 | 497 | 128 | 0 | 0 |
| 4.1 ember 2370-2675 m | 0.00/0.00 | 0.19 | 255 | 0 | 87 | 0 | 0 |
| 4.1 ember 2610-2640 m | 0.00/0.00 | 0.18 | 255 | 0 | 0 | 0 | 0 |
| 4.1 ember 3300-3410 m | 0.00/0.00 | 0.12 | 128 | 0 | 0 | 0 | 0 |
| 4.1 harbour | 0.00/0.00 | 0.13 | 256 | 0 | 254 | 0 | 0 |
| 5.1 alpine | 0.00/0.00 | 0.07 | 512 | 2086 | 461 | 0 | 0 |
| 5.1 cape | 0.00/0.00 | 0.05 | 512 | 1536 | 128 | 0 | 0 |
| 5.1 ember | 0.00/0.00 | 0.09 | 512 | 1536 | 128 | 0 | 0 |
| 5.1 marina | 0.00/0.00 | 0.14 | 512 | 15872 | 110 | 0 | 0 |
| 5.1 mesa | 0.00/0.00 | 0.07 | 512 | 2199 | 255 | 0 | 0 |
| 5.1 quay | 0.00/0.00 | 0.06 | 512 | 1648 | 128 | 0 | 0 |
| 5.1 sakura | 0.00/0.00 | 0.16 | 512 | 15872 | 104 | 0 | 0 |
| 5.1 verde | 0.00/0.00 | 0.06 | 512 | 1536 | 128 | 0 | 0 |
| 6.1 harbour | 1.00/1.00 | 0.13 | 512 | 1664 | 251 | 36000 | 80000 |
