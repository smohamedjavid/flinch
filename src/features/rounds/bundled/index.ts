import type { Round } from '../../game/engine/types'

import bundle from './rounds.json'

// Rounds baked from CoinGecko onchain data (Data by CoinGecko API) by server/bake.py --bundle.
// Shipped inside the app so it plays with no network and no server.
export const bundledRounds = bundle.rounds as unknown as Round[]
/** UTC date -> pool. Fixed at bake time so everyone gets the same round on the same day. */
export const bundledDaily = bundle.daily as Record<string, string>
