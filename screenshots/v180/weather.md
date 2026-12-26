Hz measures game updates per second. Times are milliseconds, using nearest-rank percentiles. Wait columns count physics waits >20 ms among slow (>50 ms) and normal updates. Live driving excludes menus, replay and stopped clocks. Cuts count changes in the cut counter or indicate a replay camera command. Distance ranges exclude the upper endpoint.

GPU N counts distinct positive profiler samples matched by captured frame when possible. Older live logs use the first delivery row. Legacy replays use unique profiler polls. A dash means the sample or denominator is unavailable.

- Run 1 `weather/kestrel-frames`
### weather/kestrel-presents.csv

| DXGI observations | Valid | Failed | Empty/inconsistent | Repeated | +1 ID | Gaps | Unseen IDs | Resets |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 21111 | 21110 | 0 | 1 | 138 | 20942 | 29 | 138 | 0 |

DXGI includes menus. Asynchronous observations can miss IDs without dropped frames. These counters cannot establish display timing percentiles.


Run.attempt precedes the course. ~ indicates a legacy route estimate. * indicates the most frequent of multiple sizes.

| Drive | N | Hz | p95 | p99 | Max | >50 | GPU p95 | GPU N | Wait slow | Wait normal | Cuts | Output/base/input |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 harbour | 19911 | 59.98 | 16.68 | 17.04 | 38.84 | 0 | 8.84 | 1279 | - | 0/19911 | 0 | 1920x1080/1920x1080/1286x723 |
| 1 harbour dry | 6623 | 60.00 | 16.68 | 16.81 | 17.58 | 0 | 7.19 | 425 | - | 0/6623 | 0 | 1920x1080/1920x1080/1286x723 |
| 1 harbour rain | 6684 | 59.94 | 16.68 | 17.17 | 38.84 | 0 | 9.15 | 430 | - | 0/6684 | 0 | 1920x1080/1920x1080/1286x723 |
| 1 harbour drying | 6604 | 60.00 | 16.68 | 17.01 | 17.75 | 0 | 8.77 | 424 | - | 0/6604 | 0 | 1920x1080/1920x1080/1286x723 |

| Drive | Mean rain/wet | Exposure p95 | Rays max | Queue max | Hits max | Emit/s max | Particles max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 harbour | 0.34/0.43 | 0.06 | 256 | 0 | 225 | 35987 | 80000 |
| 1 harbour dry | 0.00/0.00 | 0.06 | 255 | 0 | 123 | 0 | 0 |
| 1 harbour rain | 0.97/0.94 | 0.06 | 256 | 0 | 225 | 35987 | 80000 |
| 1 harbour drying | 0.03/0.34 | 0.06 | 255 | 0 | 218 | 35987 | 80000 |
