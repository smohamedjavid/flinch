# Flinch

**APK:** [flinch-1.2.0.apk](https://github.com/smohamedjavid/flinch/releases/download/v1.2.0/flinch-1.2.0.apk) (Android, sideload; [release page](https://github.com/smohamedjavid/flinch/releases/tag/v1.2.0))
<!-- VIDEO: (link) -->

| A round: hold to buy, lift to sell | The reveal | Play it blind |
|---|---|---|
| ![A round in progress](docs/round.png) | ![The reveal names the token and shows what happened after](docs/reveal.png) | ![The blind round is felt, not seen](docs/blind.png) |

A one-thumb game for the Solana Seeker. Each round replays the real first hour of a real Solana token in 60 seconds,
with the name hidden. Press and hold to buy, lift to sell. Then the token is named and you see what happened to it
afterwards, next to what you did.

It is for people who trade new tokens on their phone and want to know, without risking money, how they behave when a
chart moves fast: do they sell the first dip, hold the losers, chase the second leg.

Data by CoinGecko API.

## Try it in 90 seconds

1. Install the APK on an Android phone (built for arm64; a Seeker works, so does any recent Android phone).
2. Open Flinch and press **Play today's token**. No account, no wallet and no network are needed to play.
3. Hold the big pad to buy with all of your $100 of pretend cash. Lift to sell. The pad turns red while you hold and
   the phone ticks on every candle.
4. After 60 seconds you get the reveal: the token's name, where it launched, where its price stood 6 and 24 hours
   after launch (a dash where the token was not that old when the data was checked), its liquidity and volume, the
   same pool live right now, and your result next to "held the whole hour" and "never touched it".
5. Optional, on the reveal screen: connect a wallet and press **Sign this result**. This is free and works with an
   empty wallet. **Post to today's board** puts the result on Solana (see below).

After three rounds the Record tab shows a report on how you play: how long you hold losers against winners, how often
you buy back in, and how often you sold the bottom. It gets sharper with more rounds.

**Play it blind** on the Home screen is a third way to play. See below.

## Why it only makes sense on a phone

The whole game is one gesture: thumb down is "in", thumb up is "out". There is no order form and nothing to read while
the round runs. The phone ticks on each candle and thumps on a move of more than 10%, so you can feel a dump before
you have read it. A daily round takes one minute, standing up.

### Play it blind

The screen shows no chart and no price, only the hold pad and the clock. The price is felt. Price moves in steps of a
quarter of a second, and each step has its own vibration: a rise is short crisp taps (more taps for a bigger step), a
fall is one long buzz (longer for a bigger fall), a flat price is silence, and a step of more than 10% is
unmistakable (a rattle of seven taps, or a buzz that fills the whole step). It uses the Vibration API with patterns
for the timing, inside the haptics switch on Home. With haptics off, the blind round says it needs them and offers to
turn them on. It plays the same rounds as Practice, the reveal says the round was played blind, and blind results
are saved with their own mode, so they never touch the daily streak or the report. The mapping lives in
`src/features/game/engine/blind.ts`. Whether a given phone's motor can tell the small bands apart is something only
the phone can say.

## Where the data comes from

Every round is real history from the CoinGecko onchain API (GeckoTerminal endpoints). Nothing is simulated.

| Step                                       | Script             | Endpoint                                     |
| ------------------------------------------ | ------------------ | -------------------------------------------- |
| Record pools as they are created           | `server/record.py` | `/networks/solana/new_pools`                 |
| Keep the ones that traded                  | `server/pick.py`   | `/networks/solana/pools/multi/{addresses}`   |
| First hour, minute by minute               | `server/bake.py`   | `/networks/solana/pools/{pool}/ohlcv/minute` |
| Price 6, 24 and 48 hours later             | `server/bake.py`   | `/networks/solana/pools/{pool}/ohlcv/hour`   |
| Token name, exchange, liquidity and volume | `server/bake.py`   | `/networks/solana/pools/{pool}`              |
| The same pool, live, on the reveal         | the app            | `/networks/solana/pools/{pool}`              |

The rounds are baked on a computer and ship inside the app, so playing makes no network call. The scripts write small
JSON files. An API key, if one is used, never leaves the machine that runs the scripts (`COINGECKO_API_KEY` in the
environment; without it the scripts use the public host, slowly). The app holds no key.

### The live line

On the reveal the app makes one call to CoinGecko's public onchain host, `api.geckoterminal.com`, which needs no key,
and shows the pool "Right now": its price as a multiple of the first price, its liquidity and its 24-hour volume,
marked as live with the time. A call times out after 6 seconds and the answer is cached per pool for 5 minutes. If it
fails or the phone is offline nothing is shown and the reveal keeps the numbers from when the data was checked. The
multiple needs the first price in USD, which `bake.py` now writes into each round as `first_price_usd`. Rounds baked
before that, and not refreshed with `bake.py --refresh`, show liquidity and volume without a multiple. The button
"See this pool on GeckoTerminal" opens the pool's page, so anyone can check the data.

### How rounds are chosen

- Pools are recorded at creation, before anyone knows how they end.
- `pick.py` checks recorded pools in a fixed shuffled order and keeps those with at least $40,000 of volume in their
  first day. Nothing is ranked or hand-picked, so winners and losers come through at the rate they really happened.
- `bake.py` keeps a pool as a round only if its first hour is playable: trades in enough of the 60 minutes, at least
  $15,000 of volume in the hour, and a high at least 1.5 times the low.
- Each UTC day has one fixed round, the same for everyone on the same build. Baking again keeps the days already
  assigned.

This build ships 157 rounds from pools created on 14 December 2026. In 57% of them the first hour ended above twice
the first price; in 23% it ended below it. A day later, 69 of the 157 were below their first price and 28 were below a
tenth of it. When the data was last checked, on 15 December, 11 of the 157 still had at least $5,000 of liquidity and
$1,000 of volume in 24 hours.

### What the numbers mean, and their limits

- Prices in a round are multiples of the token's first price, so the price itself does not give the token away.
- A one-minute candle is played as four steps: open, low, high, close for a rising minute; open, high, low, close for a
  falling one. The true order inside a minute is not known from candles.
- Every buy and every sell costs 1%. Real costs on a new pool (price impact, failed transactions, bots) are often worse.
  A result here is an upper bound on what the same thumb would have earned.
- Rounds leave out pools that barely traded. Most new pools are like that, so the set is more eventful than a typical
  launch, not a fair sample of all launches.
- The reveal states liquidity and 24-hour volume as they were when the data was checked, and says so with the date.
  Liquidity is sometimes reported as zero for a pool that traded six figures in a day. When the two disagree the reveal
  says that and gives no verdict.
- A value for "6 hours after" or "24 hours after" is a dash where the token was not that old when the data was
  checked. In this bundle that is every 24-hour value until the rounds are refreshed.
- This is practice with pretend money. It is not advice and it does not predict anything.

## Solana

The game plays with no wallet. A wallet adds two things, both on the reveal screen, both only when you press the button.

**Sign this result.** The wallet signs a short text that lists your buys and sells for the round. It is a message
signature: free, nothing moves, and it works with an empty wallet. The result then shows "Signed by" your `.skr` name
or address, and "Share signed result" sends the result, your address and the signature as plain text. Anyone can paste
that text into "Check a signed result" on the board screen: the phone checks the ed25519 signature against the address
and replays the result.

**Post to today's board.** One transaction with a single Memo instruction, paid by your wallet. It goes to Mainnet by
default and costs one network fee of 5,000 lamports, about 0.000005 SOL. No tokens move. The memo is the same text:

```
flinch:1:2026-12-15:4ad99mqn:d:ya.43t,6y0.dpt,n5d.vtu,144g.1aao
        date       pool      daily  buy.sell times in milliseconds, base 36
```

- The transaction carries one extra read-only address derived from the date (sha-256 of `flinch:board:v1:<date>`).
  Nobody holds a key for it. It only tags the transaction, so the whole day's board is one
  `getSignaturesForAddress` call. There is no server and no database.
- A post is a replay, not a claim. The board ignores any number a post might state and recomputes every result on the
  phone from the buy and sell times and the public round data, with the same code that runs the game.
- Each row shows who posted: the fee payer's `.skr` name, or a short address. The app reads the payer for the best 10
  posts only, to stay inside public RPC limits, and keeps one row per wallet, its best result.
- What it cannot do: tell whether someone had seen the chart before playing. The board says so on screen.
- It uses the original Memo program (`Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo`), because the current one rejects
  an account that does not sign.

The app starts on Mainnet with the public RPC (`api.mainnet-beta.solana.com`), so any wallet with a little SOL can
post. The post panel names the network and the fee before anything is sent, and offers nothing to send while the
balance is below the fee. To try it for free, tap "Use Devnet instead" in the post panel or on the Wallet tab. The app
remembers the choice. Devnet's built-in faucet is closed, so on Devnet the panel links to faucet.solana.com with your
address ready to copy and reads the balance again when you come back. Switching network asks the wallet to approve
Flinch again for that network on the next sign or post. There is no Settings screen.

On a Seeker the Wallet tab also shows your `.skr` name and whether the Seeker Genesis Token is in the wallet (read from
mainnet).

## Web preview

With Node 22, run `npm ci` and then `npm run web`. Open the local URL Expo prints. Gameplay needs no backend.
Use Android to test wallet integration and haptics.

## Build it yourself

Requirements: Node 22, JDK 17, Android SDK.

```bash
npm install
npm test                 # vitest: game rules, replay and result string, bundled rounds, live call, vibration patterns
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
# APK: android/app/build/outputs/apk/release/app-release.apk
```

For development with a device attached: `npm run android`.

### Bake new rounds

```bash
cd server
python3 pick.py path/to/pools.jsonl 2400 >> candidates.jsonl
python3 bake.py --from candidates.jsonl --limit 80 --bundle ../src/features/rounds/bundled/rounds.json
python3 bake.py --refresh --bundle ../src/features/rounds/bundled/rounds.json   # later: fill in "24 hours after"
```

`pools.jsonl` is written by `python3 record.py 40` (polls `new_pools` every few minutes for 40 hours): one JSON line
per pool. Python 3, standard library only.

## Layout

- `src/features/game/engine/` rules of the game in plain TypeScript, with tests. No React, no network.
- `src/features/game/` screens: play, round, blind round, reveal, record.
- `src/features/rounds/` the bundled rounds, their loader and the live pool call.
- `src/features/wallet/`, `src/features/cluster/` wallet connection and network choice (from the Solana Mobile template).
- `server/` the Python scripts that turn CoinGecko data into rounds.

Started from the Solana Mobile template (`npx solana-mobile@latest create`, `expo-kit-wallet`): Expo, React Native,
`@solana/kit`, `@wallet-ui/react-native-kit` (Mobile Wallet Adapter).
