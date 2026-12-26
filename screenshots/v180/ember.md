Hz measures game updates per second. Times are milliseconds, using nearest-rank percentiles. Wait columns count physics waits >20 ms among slow (>50 ms) and normal updates. Live driving excludes menus, replay and stopped clocks. Cuts count changes in the cut counter or indicate a replay camera command. Distance ranges exclude the upper endpoint.

GPU N counts distinct positive profiler samples matched by captured frame when possible. Older live logs use the first delivery row. Legacy replays use unique profiler polls. A dash means the sample or denominator is unavailable.

- Run 1 `ember/kestrel-frames`
### ember/kestrel-presents.csv

| DXGI observations | Valid | Failed | Empty/inconsistent | Repeated | +1 ID | Gaps | Unseen IDs | Resets |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 13550 | 13543 | 0 | 7 | 97 | 13411 | 34 | 98 | 0 |

DXGI includes menus. Asynchronous observations can miss IDs without dropped frames. These counters cannot establish display timing percentiles.


Run.attempt precedes the course. ~ indicates a legacy route estimate. * indicates the most frequent of multiple sizes.

| Drive | N | Hz | p95 | p99 | Max | >50 | GPU p95 | GPU N | Wait slow | Wait normal | Cuts | Output/base/input |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 ember | 12674 | 59.99 | 16.69 | 17.07 | 28.72 | 0 | 8.59 | 814 | - | 1/12674 | 0 | 1920x1080/1920x1080/1286x723 |
| 1 ember 2370-2675 m | 1123 | 60.00 | 16.71 | 16.79 | 17.13 | 0 | 8.59 | 72 | - | 0/1123 | 0 | 1920x1080/1920x1080/1286x723 |
| 1 ember 2610-2640 m | 109 | 60.00 | 16.70 | 16.75 | 17.03 | 0 | 8.02 | 7 | - | 0/109 | 0 | 1920x1080/1920x1080/1286x723 |
| 1 ember 3300-3410 m | 397 | 60.00 | 16.95 | 18.37 | 19.81 | 0 | 7.47 | 25 | - | 0/397 | 0 | 1920x1080/1920x1080/1286x723 |

| Drive | Mean rain/wet | Exposure p95 | Rays max | Queue max | Hits max | Emit/s max | Particles max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 ember | 0.00/0.00 | 0.08 | 255 | 0 | 126 | 0 | 0 |
| 1 ember 2370-2675 m | 0.00/0.00 | 0.06 | 255 | 0 | 120 | 0 | 0 |
| 1 ember 2610-2640 m | 0.00/0.00 | 0.06 | 255 | 0 | 0 | 0 | 0 |
| 1 ember 3300-3410 m | 0.00/0.00 | 0.09 | 214 | 0 | 121 | 0 | 0 |
