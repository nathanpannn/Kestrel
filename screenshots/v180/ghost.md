Hz measures game updates per second. Times are milliseconds, using nearest-rank percentiles. Wait columns count physics waits >20 ms among slow (>50 ms) and normal updates. Live driving excludes menus, replay and stopped clocks. Cuts count changes in the cut counter or indicate a replay camera command. Distance ranges exclude the upper endpoint.

GPU N counts distinct positive profiler samples matched by captured frame when possible. Older live logs use the first delivery row. Legacy replays use unique profiler polls. A dash means the sample or denominator is unavailable.

- Run 1 `ghost/kestrel-frames`
### ghost/kestrel-presents.csv

| DXGI observations | Valid | Failed | Empty/inconsistent | Repeated | +1 ID | Gaps | Unseen IDs | Resets |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10417 | 10415 | 0 | 2 | 150 | 10222 | 42 | 150 | 0 |

DXGI includes menus. Asynchronous observations can miss IDs without dropped frames. These counters cannot establish display timing percentiles.


Run.attempt precedes the course. ~ indicates a legacy route estimate. * indicates the most frequent of multiple sizes.

| Drive | N | Hz | p95 | p99 | Max | >50 | GPU p95 | GPU N | Wait slow | Wait normal | Cuts | Output/base/input |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 quay | 8511 | 60.00 | 16.79 | 17.20 | 17.99 | 0 | 6.37 | 546 | - | 0/8511 | 0 | 1920x1080/1920x1080/1286x723 |

| Drive | Mean rain/wet | Exposure p95 | Rays max | Queue max | Hits max | Emit/s max | Particles max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 quay | 0.00/0.00 | 0.05 | 255 | 0 | 226 | 0 | 0 |
