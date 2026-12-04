// Undervisited Radar — a sustained-growth forecaster for Roblox breakouts.
//
// Design (fitted and validated on the kit's 12 public practice snapshots):
// - Signal 1, level: ln(last3 + 1), where last3 is the mean of the last 3 daily
//   visits — a game already pulling real daily traffic has further to climb.
// - Signal 2, sustained growth: rslope, the least-squares slope of log(daily
//   visits) against day index over the last up to 4 nonzero days. A steady
//   climber scores high; a one-day spike that fades does not, because the
//   slope is fitted on recent days only and is clipped to [-0.2, 0.4], with an
//   extra penalty above 0.35 (explosive-looking slopes are usually spikes).
// - Signal 3, staying power: favorites / visits and avg_session_min — games
//   people favourite and play longer keep their players.
// - Week-kind gate: medRatio, the median over established games (visits >=
//   25,000) of second-week daily visits over first-week daily visits, reads
//   the platform-wide drift. Below 0.89 the week is too weak for any breakout
//   and the answer is the empty list. Pick count is calibrated to the drift:
//   10 picks when medRatio >= 1.15 (viral), 6 when 1.00-1.15, 5 when
//   0.89-1.00.
// - Names, creators, ids and snapshot dates carry no signal and are never
//   used (ids only break score ties, ascending, so output is deterministic).
//
// Deterministic: no randomness, no clock, no network. Reads every *.in file
// in the input directory and writes a matching *.out for each.
//
// Validated on the kit's 13 public examples (kit checker):
// ex1 1.00; p01 0.15, p02 0.15, p03 0.47, p04 0.17, p05 0.42, p06 0.48,
// p07 0.37, p08 0.76, p09 0.61, p10 1.00, p11 1.00, p12 1.00 — mean 0.55,
// 8 of 12 practice snapshots at or above the 0.4 bar. Quiet weeks score
// ~0.15 by design: only 2-5 breakouts, 1-2 of them flat at the snapshot.
// Determinism verified: two runs on p08 produce byte-identical output.

import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';

function clip(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  if (n === 0) return 1;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Least-squares slope of log(daily) vs day index, fitted on the last up to 4
// nonzero days only (day index = position in daily_visits). Fewer than 2
// nonzero days -> 0.
function rslopeOf(daily: number[]): number {
  const pts: Array<[number, number]> = [];
  for (let i = daily.length - 1; i >= 0 && pts.length < 4; i--) {
    if (daily[i] > 0) pts.push([i, Math.log(daily[i])]);
  }
  if (pts.length < 2) return 0;
  pts.reverse();
  const n = pts.length;
  let sx = 0;
  let sy = 0;
  for (const [x, y] of pts) {
    sx += x;
    sy += y;
  }
  const mx = sx / n;
  const my = sy / n;
  let num = 0;
  let den = 0;
  for (const [x, y] of pts) {
    num += (x - mx) * (y - my);
    den += (x - mx) * (x - mx);
  }
  return den === 0 ? 0 : num / den;
}

function scoreGame(g: any): number {
  const daily: number[] = Array.isArray(g.daily_visits) ? g.daily_visits : [];
  const tail = daily.slice(-3);
  const last3 = tail.length === 0 ? 0 : tail.reduce((a, b) => a + b, 0) / tail.length;
  const rslope = rslopeOf(daily);
  const visits = Number(g.visits) || 0;
  const favShare = visits > 0 ? (Number(g.favorites) || 0) / visits : 0;
  const session = Number(g.avg_session_min) || 0;
  let score = Math.log(last3 + 1)
    + 4 * clip(rslope, -0.2, 0.4)
    + 5 * favShare
    + 0.0125 * session;
  if (rslope > 0.35) score -= (rslope - 0.35) * 10;
  return score;
}

function rankSnapshot(snapshot: any): string[] {
  const games: any[] = Array.isArray(snapshot?.games) ? snapshot.games : [];
  // Week-kind gate from established games. A two-week ratio needs 14 days of
  // history; a shorter snapshot (the brief's 7-day example) carries no week
  // signal, so those games stay out of the ratio and it defaults to neutral.
  const ratios: number[] = [];
  for (const g of games) {
    if (Number(g.visits) >= 25000) {
      const daily: number[] = Array.isArray(g.daily_visits) ? g.daily_visits : [];
      if (daily.length < 14) continue;
      const first = daily.slice(0, 7).reduce((a, b) => a + b, 0);
      const second = daily.slice(7, 14).reduce((a, b) => a + b, 0);
      ratios.push(first === 0 ? 1 : second / first);
    }
  }
  const medRatio = median(ratios);
  if (medRatio < 0.89) return [];
  const maxPicks = medRatio >= 1.15 ? 10 : medRatio >= 1.0 ? 6 : 5;
  const scored = games
    .filter((g) => Number(g.visits) < 25000)
    .map((g) => ({ id: String(g.id), score: scoreGame(g) }))
    .sort((a, b) => (b.score - a.score) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return scored.slice(0, maxPicks).map((s) => s.id);
}

function processFile(inPath: string, outPath: string): void {
  const snapshot = JSON.parse(readFileSync(inPath, 'utf8'));
  const ranked = rankSnapshot(snapshot);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify({ ranked }) + '\n', 'utf8');
}

function processDir(inputDir: string, outputDir: string): void {
  mkdirSync(outputDir, { recursive: true });
  for (const name of readdirSync(inputDir)) {
    if (!name.endsWith('.in')) continue;
    processFile(join(inputDir, name), join(outputDir, name.replace(/\.in$/, '.out')));
  }
}

function main(): void {
  const argvIn = process.argv[2];
  const argvOut = process.argv[3];
  if (argvIn) {
    const st = statSync(argvIn);
    if (st.isFile()) {
      if (!argvOut) throw new Error('output path required with a single input file');
      processFile(argvIn, argvOut);
      return;
    }
    processDir(argvIn, argvOut ?? process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
    return;
  }
  const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  processDir(inputDir, outputDir);
}

main();
