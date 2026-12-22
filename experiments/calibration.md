| fixture | clock | idle s covered | took s | ended | alarms | retries | deliveries | constructions | rows read | rows written | queue ops | last activity s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| runaway-onstart | real | 300.0 | 300.0 | time limit | 4 | 0 | 0 | 4 | 10 | 8 | 0 | 240.1 |
| runaway-onstart | virtual | 300.0 | 0.1 | window | 5 | 0 | 0 | 5 | 15 | 10 | 0 | 300.0 |
| ok-alarm-backoff | real | 255.5 | 255.5 | quiet | 8 | 0 | 0 | 4 | 8 | 14 | 0 | 255.3 |
| ok-alarm-backoff | virtual | 255.3 | 0.3 | quiet | 8 | 0 | 0 | 4 | 8 | 14 | 0 | 255.1 |
| ok-alarm-throws | real | 139.0 | 139.0 | quiet | 7 | 6 | 0 | 3 | 0 | 0 | 0 | 138.8 |
| ok-alarm-throws | virtual | 127.2 | 0.3 | quiet | 7 | 6 | 0 | 3 | 0 | 0 | 0 | 127.0 |
| ok-queue-dlq | real | 110.5 | 110.5 | quiet | 0 | 0 | 20 | 0 | 0 | 0 | 30 | 110.1 |
| ok-queue-dlq | virtual | 110.4 | 0.8 | quiet | 0 | 0 | 20 | 0 | 0 | 0 | 30 | 110.2 |
| runaway-queue | real | 30.1 | 30.1 | time limit | 0 | 0 | 135 | 0 | 0 | 0 | 405 | 30.1 |
| runaway-queue | virtual | 30.1 | 5.8 | window | 0 | 0 | 130 | 0 | 0 | 0 | 390 | 30.1 |
