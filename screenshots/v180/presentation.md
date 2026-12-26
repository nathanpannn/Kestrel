### Presentation observations

Submission intervals measure elapsed time between returns from Present. The second series uses the change in DXGI sync timestamps only when the reported present IDs are consecutive, both samples succeeded and the refresh counters increased. It can skip intervals. The sync timestamp is a vertical blank reference. Neither series establishes full displayed percentiles. The submitted ID is aligned to the engine frame counter with a one-frame tolerance. The first and last updates of every phase are excluded.

| Drive | Source | N | Hz | p95 ms | p99 ms | Max ms | Over 50 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| cup | Submit | 8548 | 60.00 | 17.47 | 18.09 | 24.27 | 0 |
| cup | DXGI sync | 8548 | 60.00 | 20.79 | 20.90 | 25.03 | 0 |
| ghost | Submit | 8509 | 60.00 | 17.40 | 18.07 | 23.81 | 0 |
| ghost | DXGI sync | 8509 | 60.00 | 20.83 | 20.85 | 25.00 | 0 |
| weather dry | Submit | 6621 | 60.00 | 17.27 | 17.74 | 24.05 | 0 |
| weather dry | DXGI sync | 6621 | 60.00 | 16.71 | 20.81 | 25.01 | 0 |
| weather rain | Submit | 6679 | 59.96 | 17.29 | 17.91 | 39.47 | 0 |
| weather rain | DXGI sync | 6676 | 59.91 | 20.83 | 20.84 | 49.96 | 0 |
| weather drying | Submit | 6602 | 60.00 | 17.21 | 17.83 | 19.30 | 0 |
| weather drying | DXGI sync | 6602 | 60.00 | 20.83 | 20.84 | 20.92 | 0 |
| ember | Submit | 12578 | 59.99 | 18.68 | 21.55 | 36.83 | 0 |
| ember | DXGI sync | 12572 | 59.99 | 20.83 | 20.87 | 37.48 | 0 |
| memory | Submit | 5434 | 59.49 | 18.49 | 19.57 | 546.44 | 2 |
| memory | DXGI sync | 5423 | 59.84 | 22.16 | 23.83 | 213.35 | 2 |
