# Flinch

A one-thumb game for the Solana Seeker. Each round replays the real first hour of a real Solana token in 60 seconds,
with the name hidden. Press and hold to buy, lift to sell. Then the token is named and you see what happened to it
afterwards, next to what you did.

It is for people who trade new tokens on their phone and want to know, without risking money, how they behave when a
chart moves fast: do they sell the first dip, hold the losers, chase the second leg.

Data by CoinGecko API.

## Try it in 90 seconds

1. Install the APK on an Android phone (built for arm64; a Seeker works, so does any recent Android phone).
2. Open Flinch and press **Play today's token**. No account, no wallet and no network are needed to play.
3. Hold the big pad to buy with all of your $100 of pretend cash. Lift to sell. The pad turns yellow while you hold and
   the phone ticks on every candle.
4. After 60 seconds you get the reveal: the token's name, where it launched, where it was 6 and 24 hours later, whether
   it still trades today, and your result next to "held the whole hour" and "never touched it".
5. Optional, on the reveal screen: connect a wallet and press **Sign this result**. This is free and works with an
   empty wallet. **Post to today's board** puts the result on Solana (see below).

After ten rounds the Record tab shows a report on how you play: how long you hold losers against winners, how often you
buy back in, and how often you sold the bottom.

## Why it only makes sense on a phone

The whole game is one gesture: thumb down is "in", thumb up is "out". There is no order form and nothing to read while
the round runs. The phone ticks on each candle and thumps on a move of more than 10%, so you can feel a dump before
you have read it. A daily round takes one minute, standing up.

## Where the data comes from

Every round is real history from the CoinGecko onchain API (GeckoTerminal endpoints). Nothing is simulated.

| Step                                             | Script             | Endpoint                                     |
| ------------------------------------------------ | ------------------ | -------------------------------------------- |
| Record pools as they are created                 | `server/record.py` | `/networks/solana/new_pools`                 |
| Keep the ones that traded                        | `server/pick.py`   | `/networks/solana/pools/multi/{addresses}`   |
| First hour, minute by minute                     | `server/bake.py`   | `/networks/solana/pools/{pool}/ohlcv/minute` |
| Price 6, 24 and 48 hours later                   | `server/bake.py`   | `/networks/solana/pools/{pool}/ohlcv/hour`   |
| Token name, exchange, liquidity and volume today | `server/bake.py`   | `/networks/solana/pools/{pool}`              |

The phone never calls CoinGecko. The scripts run on a computer and write small JSON files, which ship inside the app.
Playing costs no API credits, and an API key, if one is used, never leaves the machine that runs the scripts
(`COINGECKO_API_KEY` in the environment; without it the scripts use the public host, slowly).

### How rounds are chosen

- Pools are recorded at creation, before anyone knows how they end.
- `pick.py` checks recorded pools in a fixed shuffled order and keeps those with at least $40,000 of volume in their
  first day. Nothing is ranked or hand-picked, so winners and losers come through at the rate they really happened.
- `bake.py` keeps a pool as a round only if its first hour is playable: trades in enough of the 60 minutes, at least
  $15,000 of volume in the hour, and a high at least 1.5 times the low.
- Each UTC day has one fixed round, the same for everyone. Once a day is assigned it never changes.

This build ships 157 rounds from pools created on 14 December 2026. When they were baked, 18 of the 157 tokens were
still trading. In 57% of them the first hour ended above twice the first price; in 23% it ended below it.

### What the numbers mean, and their limits

- Prices in a round are multiples of the token's first price, so the price itself does not give the token away.
- A one-minute candle is played as four steps: open, low, high, close for a rising minute; open, high, low, close for a
  falling one. The true order inside a minute is not known from candles.
- Every buy and every sell costs 1%. Real costs on a new pool (price impact, failed transactions, bots) are often worse.
  A result here is an upper bound on what the same thumb would have earned.
- Rounds leave out pools that barely traded. Most new pools are like that, so the set is more eventful than a typical
  launch, not a fair sample of all launches.
- "Still trading today" means at least $5,000 of liquidity and $1,000 of volume in the last 24 hours when the round was
  baked.
- This is practice with pretend money. It is not advice and it does not predict anything.

## Solana

The game plays with no wallet. A wallet adds two things, both on the reveal screen, both only when you press the button.

**Sign this result.** The wallet signs a short text that lists your buys and sells for the round. It is a message
signature: free, nothing moves, and it works with an empty wallet. The result then shows "Signed by" your `.skr` name
or address.

**Post to today's board.** One transaction with a single Memo instruction, paid by your wallet (a network fee of about
0.000005 SOL). The memo is the same text:

```
flinch:1:2026-12-15:7xKXtg2C:d:ya.43t,6y0.dpt,n5d.vtu,144g.1aao
        date       pool      daily  buy.sell times in milliseconds, base 36
```

- The transaction carries one extra read-only address derived from the date (sha-256 of `flinch:board:v1:<date>`).
  Nobody holds a key for it. It only tags the transaction, so the whole day's board is one
  `getSignaturesForAddress` call. There is no server and no database.
- A post is a replay, not a claim. The board ignores any number a post might state and recomputes every result on the
  phone from the buy and sell times and the public round data, with the same code that runs the game.
- What it cannot do: tell whether someone had seen the chart before playing. The board says so on screen.
- It uses the original Memo program (`Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo`), because the current one rejects
  an account that does not sign.

The app follows the network chosen in Settings and starts on devnet. Devnet's built-in faucet is closed, so "Get test
SOL" falls back to a link to faucet.solana.com with your address ready to copy. Mainnet needs an RPC address added in
Settings first (a limit of the template).

On a Seeker the Wallet tab also shows your `.skr` name and whether the Seeker Genesis Token is in the wallet (read from
mainnet).

## Build it yourself

Requirements: Node 22, JDK 17, Android SDK.

```bash
npm install
npm test                 # game rules: 1% costs, candle path, daily pick, report, share strip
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
- `src/features/game/` screens: play, round, reveal, record.
- `src/features/rounds/` the bundled rounds and their loader.
- `src/features/wallet/`, `src/features/cluster/` wallet connection and network choice (from the Solana Mobile template).
- `server/` the Python scripts that turn CoinGecko data into rounds.

Started from the Solana Mobile template (`npx solana-mobile@latest create`, `expo-kit-wallet`): Expo, React Native,
`@solana/kit`, `@wallet-ui/react-native-kit` (Mobile Wallet Adapter).
