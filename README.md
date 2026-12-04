# Undervisited Radar

A forecaster that reads one snapshot of Roblox game records and ranks the
under-25,000-visit games most likely to pass 100,000 visits within 30 days.

## Run

```sh
node main.ts
```

Reads every `*.in` file from `$MAKEFUN_INPUT_DIR` (default `/input`) and writes
a matching `*.out` (`{"ranked": ["g123", ...]}`) into `$MAKEFUN_OUTPUT_DIR`
(default `/output`). For local testing, `node main.ts <input> <output>` also
works with a single file or a directory. Node 22+, stdlib only, no network,
deterministic: two runs on the same input write byte-identical output.

## Design

- **Level:** `ln(last3 + 1)` — the mean of the last 3 daily visits; real daily
  traffic already in motion.
- **Sustained growth:** `rslope`, the least-squares slope of `log(daily)` vs
  day index over the last up to 4 nonzero days, clipped to `[-0.2, 0.4]`, with
  an extra penalty above `0.35` — steady climbers score high, one-day spikes
  that fade do not.
- **Staying power:** `favorites / visits` plus `avg_session_min` — games
  people favourite and play longer keep their players.
- **Week-kind gate:** the median over established games (visits ≥ 25,000) of
  second-week over first-week daily visits reads the platform-wide drift.
  Below `0.89` the week is too weak for any breakout and the answer is the
  empty list. Pick count follows the drift: 10 picks at ≥ 1.15 (viral),
  6 at 1.00–1.15, 5 at 0.89–1.00.
- **No name/creator/id/date signal:** ids only break score ties (ascending).

Practice scores on the kit's 12 public snapshots (bar 0.4): mean 0.55,
8 of 12 pass; quiet weeks score ~0.15–0.17 as expected (few, flat
breakouts). The brief example scores 1.000.

[![make.fun bounty](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)
[![rank](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4/muhamadyusufseptian6-lab/makefun-u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)
[![reward](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4/muhamadyusufseptian6-lab/makefun-u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)

Referral code: 515temp1

## Practice scores

Kit checker on the 13 public examples (bar 0.4):

| Example | Score |
|---|---|
| ex1 | 1.00 |
| p01 | 0.15 |
| p02 | 0.15 |
| p03 | 0.47 |
| p04 | 0.17 |
| p05 | 0.42 |
| p06 | 0.48 |
| p07 | 0.37 |
| p08 | 0.76 |
| p09 | 0.61 |
| p10 | 1.00 |
| p11 | 1.00 |
| p12 | 1.00 |

Mean 0.55 across the 12 practice snapshots; 8 of 12 at or above the 0.4
bar. Quiet weeks score ~0.15 by design (only 2–5 breakouts, 1–2 of them
flat at the snapshot). Runs are deterministic and each case completes in
under 0.5 s.
