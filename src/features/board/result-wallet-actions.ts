import {
  createSolanaRpc,
  devnet,
  getBase64Encoder,
  getPublicKeyFromAddress,
  lamports,
  verifySignature,
  type SignatureBytes,
} from '@solana/kit'
import type { Account, useMobileWallet } from '@wallet-ui/react-native-kit'

import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { updateResult } from '@/features/game/data-access/results-store'
import { encodeResult } from '@/features/game/engine/replay'
import type { RoundResult } from '@/features/game/engine/types'
import { executeWalletSignAndSendTransaction } from '@/features/wallet/util/execute-wallet-sign-and-send-transaction'
import { executeWalletSignMessage } from '@/features/wallet/util/execute-wallet-sign-message'
import { boardAddress, boardPostInstruction, resultMessage, signatureCandidates, toBase58 } from './board-chain'

type Wallet = ReturnType<typeof useMobileWallet>

/** Base fee for one signature; shown before posting. */
export const BASE_FEE_LAMPORTS = lamports(5000n)
/** What "Get test SOL" asks the faucet for: enough for many posts. */
export const AIRDROP_LAMPORTS = lamports(100_000_000n)

async function pickSignature(payload: Uint8Array, message: Uint8Array, signer: Account['address']) {
  const candidates = signatureCandidates(payload, message)
  if (candidates.length === 0) throw new Error('The wallet returned something that is not a signature.')
  let key: CryptoKey
  try {
    key = await getPublicKeyFromAddress(signer)
  } catch {
    // This runtime cannot check ed25519 signatures; keep what the wallet returned.
    return candidates[0]
  }
  for (const c of candidates) {
    try {
      if (await verifySignature(key, c as SignatureBytes, message)) return c
    } catch {
      return candidates[0]
    }
  }
  throw new Error('The signature the wallet returned does not match this wallet.')
}

/** Asks the wallet to sign the result's short text, then stores the signature on the saved result. */
export async function signResult(result: RoundResult, account: Account, signMessages: Wallet['signMessages']) {
  const canonical = encodeResult(result)
  if (!canonical) throw new Error('This round has too many trades to sign.')
  const text = resultMessage(canonical)
  const payload = getBase64Encoder().encode(await executeWalletSignMessage({ text, signMessages }))
  const sig = await pickSignature(new Uint8Array(payload), new TextEncoder().encode(text), account.address)
  updateResult(result.pool, result.playedAt, { signature: toBase58(sig), signer: account.address, signedText: text })
}

/** Sends the one memo transaction for the result's day board, paid by the player's wallet, and stores its signature. */
export async function postResult(
  result: RoundResult,
  account: Account,
  wallet: Wallet,
  client: SolanaClient,
  cluster: { id: string; url: string },
) {
  const canonical = encodeResult(result)
  if (!canonical) throw new Error('This round has too many trades to post.')
  const signature = await executeWalletSignAndSendTransaction({
    account,
    client,
    text: canonical,
    getTransactionSigner: wallet.getTransactionSigner,
    instruction: boardPostInstruction(canonical, boardAddress(result.dateUtc)),
  })
  updateResult(result.pool, result.playedAt, {
    postTx: signature,
    postCluster: cluster.id,
    postClusterUrl: cluster.url,
  })
  return signature
}

/**
 * Asks the cluster's RPC faucet for test SOL. Only called on devnet, testnet or localnet.
 * The public devnet and testnet RPC faucets answer 410 ("closed, use faucet.solana.com") as of Dec 2026.
 */
export async function requestTestSol(rpcUrl: string, account: Account) {
  // `devnet()` only brands the url so the typed RPC exposes requestAirdrop; the url is the selected cluster's.
  const rpc = createSolanaRpc(devnet(rpcUrl))
  await rpc.requestAirdrop(account.address, AIRDROP_LAMPORTS, { commitment: 'confirmed' }).send()
}
