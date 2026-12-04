# Stillwater — strategy

Patient trend rider, drawdown-first. Starts in BTC, trades ETH, SOL,
RAY on 15-minute candles, one confirmed uptrend at a time.

Entry (own line, prior-step closes): 8-bar average above 48-bar; last
close above 8-bar; 48-bar average rising over the last 8 bars (regime
filter); close 100+ bps above 8 bars ago. Strongest such asset wins.
One position at a time, 4 bars of cooldown after an exit, nothing on
the last step. Through chop it sits in BTC.

Exits: 150 bps trailing stop once 200 bps up, 300 bps hard stop, 288-bar
cap (the window itself). No take-profit: retune tried 300 / 600 / 900 /
1000 / 1100 bps and none. 300–600 churned the ride away (0.99–1.02);
1000 caught one local top by luck (1.088; neighbours 900 / 1100 fall
back to 1.067 / 1.072); none sits on a plateau with its neighbours.

Size: 100% of holdings within 300 bps of the equity peak, 50% to 500,
20% past 500. Score multiplies final BTC by (1 − drawdown), so size is
a drawdown decision first.

Practice window (1–4 Dec, 288 steps): score 1,062,169,973,170 pBTC,
final 1,114,883,299,135 pBTC, worst drawdown 47,281 ppm, 4 trades: RAY
bought step 71, sold step 254 (+9.4%), SOL bought step 259, held to
the close. Neighbours are a plateau: fast 6–12, slow 32–48, momentum
8–16 bars, arm 200–300, stop 300–500, regime 8–16 bars all score
1.060–1.067. Regime filter costs 0.9% here; on a synthetic −0.05%/bar
down-trend it lifts the score 0.90 → 0.95 and halves the drawdown.

Mechanics: the bot mirrors its own ledger (no balance is sent); a
pending order settles on the asset's next line when its close lands
exactly one step on. BigInt only; no clock, randomness, network or
files. Two runs give byte-identical action logs.
