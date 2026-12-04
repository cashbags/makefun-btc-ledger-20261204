// Stillwater: patient trend rider for the BTC ledger (see STRATEGY.md).
// One confirmed uptrend at a time across ETH/SOL/RAY, all in, until it
// breaks. BigInt only; no clock, randomness, network or files.
import { createInterface } from "node:readline";
const ASSETS = ["ETH", "SOL", "RAY"];
const STEP_MS = 900000, STEPS = 288, START = 1000000000000n, Q = 1000000000000n;
const FAST = 8, SLOW = 48, LOOK = 8, RISE = 8, MOM = 100;
const TRAIL = 150, ARM = 200, STOP = 300, CAP = 288, COOL = 4;
const HALF_AT = 300, MIN_AT = 500;
const vs = new Map();
for (const a of ASSETS) vs.set(a, { c: [], latest: 0n, qty: 0n, avg: 0n, high: 0n, entered: -1, pend: null });
let btc = START, peak = START, held = null, lastExit = -1000000, t0 = -1;
function equity() {
  let e = btc;
  for (const v of vs.values()) if (v.qty > 0n) e += (v.qty * v.latest) / Q;
  return e;
}
function mean(v, n, k) {
  if (k < n - 1) return null;
  let s = 0n;
  for (let j = k - n + 1; j <= k; j++) {
    const x = v.c[j];
    if (x === undefined) return null;
    s += x;
  }
  return s / BigInt(n);
}
function rise(v, k) {
  if (k < LOOK) return null;
  const a = v.c[k], b = v.c[k - LOOK];
  if (a === undefined || b === undefined) return null;
  return Number(((a - b) * 10000n) / b);
}
function strength(v, k) {
  const f = mean(v, FAST, k), s = mean(v, SLOW, k);
  if (f === null || s === null || f < s) return -1;
  const b = mean(v, SLOW, k - RISE);
  if (b === null || s <= b) return -1;
  const last = v.c[k];
  if (last === undefined || last < f) return -1;
  const m = rise(v, k);
  return m === null || m < MOM ? -1 : m;
}
function settle(v, asset, t, open) {
  const p = v.pend;
  if (p === null) return;
  v.pend = null;
  if (t !== p.t + STEP_MS) return;
  if (p.side === "buy") {
    const q = (((p.spend * 9970n) / 10000n) * Q) / open;
    if (q <= 0n) return;
    btc -= p.spend;
    v.avg = (v.qty * v.avg + q * open) / (v.qty + q);
    v.qty += q;
    v.entered = p.step;
    v.high = open;
    held = asset;
    return;
  }
  const gross = (p.qty * open) / Q;
  btc += (gross * 9970n) / 10000n;
  v.qty -= p.qty;
  if (v.qty <= 0n) { v.qty = 0n; v.avg = 0n; v.high = 0n; v.entered = -1; if (held === asset) held = null; }
}
function decide(asset, step, t, open, close) {
  const v = vs.get(asset);
  settle(v, asset, t, open);
  v.c[step] = close;
  v.latest = close;
  const e = equity();
  if (e > peak) peak = e;
  const hold = '{"action":"hold"}';
  if (step >= STEPS - 1) return hold;
  if (held === asset && v.qty > 0n) {
    if (close > v.high) v.high = close;
    const armed = close * 10000n >= v.avg * BigInt(10000 + ARM);
    const trailed = armed && close * 10000n <= v.high * BigInt(10000 - TRAIL);
    const stopped = close * 10000n <= v.avg * BigInt(10000 - STOP);
    if (trailed || stopped || step - v.entered >= CAP) {
      let q = (e * Q) / close;
      if (q >= v.qty) q = v.qty;
      if (q > 0n) {
        v.pend = { side: "sell", t, spend: 0n, qty: q, step };
        lastExit = step;
        return '{"action":"sell","pct":100}';
      }
    }
    return hold;
  }
  if (held !== null) return hold;
  for (const x of vs.values()) if (x.pend !== null) return hold;
  if (step - lastExit < COOL) return hold;
  const k = step - 1;
  if (k < 0) return hold;
  const m = strength(v, k);
  if (m < 0) return hold;
  for (const [n, x] of vs) if (n !== asset && strength(x, k) > m) return hold;
  const dd = Number(((peak - e) * 10000n) / peak);
  const size = dd >= MIN_AT ? 20 : dd >= HALF_AT ? 50 : 100;
  v.pend = { side: "buy", t, spend: (e * BigInt(size)) / 100n, qty: 0n, step };
  return `{"action":"buy","pct":${size}}`;
}
const rl = createInterface({ input: process.stdin, terminal: false });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let m;
  try { m = JSON.parse(line); } catch { process.stdout.write('{"action":"hold"}\n'); return; }
  if (m === null || typeof m !== "object" || typeof m.asset !== "string" || !vs.has(m.asset) || !Number.isSafeInteger(m.t) || typeof m.open !== "string" || typeof m.close !== "string" || !/^[0-9]{1,20}$/.test(m.open) || !/^[0-9]{1,20}$/.test(m.close)) { process.stdout.write('{"action":"hold"}\n'); return; }
  if (t0 < 0) t0 = m.t;
  process.stdout.write(decide(m.asset, Math.floor((m.t - t0) / STEP_MS), m.t, BigInt(m.open), BigInt(m.close)) + "\n");
});
