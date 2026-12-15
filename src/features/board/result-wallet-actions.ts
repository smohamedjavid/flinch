import {
  getBase64Encoder,
  getPublicKeyFromAddress,
  signature as toSignature,
  verifySignature,
  type SignatureBytes,
} from '@solana/kit'
import type { Account, useMobileWallet } from '@wallet-ui/react-native-kit'

import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { resultsStore, updateResult } from '@/features/game/data-access/results-store'
import { encodeResult } from '@/features/game/engine/replay'
import type { RoundResult } from '@/features/game/engine/types'
import { executeWalletSignAndSendTransaction } from '@/features/wallet/util/execute-wallet-sign-and-send-transaction'
import { executeWalletSignMessage } from '@/features/wallet/util/execute-wallet-sign-message'
import { PlainError } from '@/features/wallet/util/wallet-errors'
import { boardAddress, boardPostInstruction, resultMessage, signatureCandidates, toBase58 } from './board-chain'
import { errText, waitForPost } from './post-confirm'
import { withPost } from './result-posts'

type Wallet = ReturnType<typeof useMobileWallet>

async function pickSignature(payload: Uint8Array, message: Uint8Array, signer: Account['address']) {
  const candidates = signatureCandidates(payload, message)
  if (candidates.length === 0)
    throw new PlainError('The wallet returned something that is not a signature. Nothing was saved.')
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
  throw new PlainError('The signature the wallet returned does not match this wallet. Nothing was saved.')
}

const DIFFERENT_ACCOUNT =
  'The wallet chose a different account, so nothing was sent. Check the wallet shown above, then press Send to the board again.'

/** Asks the wallet to sign the result's short text, then stores the signature on the saved result. */
export async function signResult(result: RoundResult, account: Account, wallet: Wallet) {
  const canonical = encodeResult(result)
  if (!canonical) throw new PlainError('This round has too many trades to sign.')
  const text = resultMessage(canonical)
  const payload = getBase64Encoder().encode(await executeWalletSignMessage({ text, signMessages: wallet.signMessages }))
  // The wallet approves Flinch again inside signMessages and may pick another account; it signs with that one.
  const signer = wallet.store.$selectedAccount.get()?.address ?? account.address
  const sig = await pickSignature(new Uint8Array(payload), new TextEncoder().encode(text), signer)
  updateResult(result.pool, result.playedAt, { signature: toBase58(sig), signer, signedText: text })
}

export type PostSent = { signature: string; clusterId: string; clusterUrl: string }

/**
 * Sends the one memo transaction for the result's day board, paid by the player's wallet, then waits for the
 * network. The post is stored only once it is confirmed with no error. Returns 'pending' if it is still unknown.
 */
export async function postResult(
  result: RoundResult,
  account: Account,
  wallet: Wallet,
  client: SolanaClient,
  cluster: { id: string; url: string },
  onSent: (sent: PostSent) => void,
): Promise<{ status: 'confirmed' } | ({ status: 'pending' } & PostSent)> {
  const canonical = encodeResult(result)
  if (!canonical) throw new PlainError('This round has too many trades to post.')
  // No approval token (first post, or after a network switch): approve first, so the account the wallet picks
  // is known before the transaction is built with its fee payer.
  if (!wallet.store.$authToken.get()) await wallet.connect()
  const payer = wallet.store.$selectedAccount.get()
  if (!payer || payer.address !== account.address) throw new PlainError(DIFFERENT_ACCOUNT)
  const signature = await executeWalletSignAndSendTransaction({
    account: payer,
    client,
    text: canonical,
    getTransactionSigner: wallet.getTransactionSigner,
    instruction: boardPostInstruction(canonical, boardAddress(result.dateUtc)),
  })
  const sent = { signature, clusterId: cluster.id, clusterUrl: cluster.url }
  onSent(sent)
  const outcome = await waitForPost(async () => {
    const { value } = await client.rpc.getSignatureStatuses([toSignature(signature)]).send()
    return value[0]
  })
  if (outcome.status === 'failed') {
    throw new PlainError('The network refused the transaction. Nothing was posted.', errText(outcome.err))
  }
  if (outcome.status === 'pending') return { status: 'pending', ...sent }
  const current = resultsStore.get().find((r) => r.pool === result.pool && r.playedAt === result.playedAt)
  updateResult(result.pool, result.playedAt, {
    posts: withPost(current?.posts ?? result.posts, cluster.id, { tx: signature, clusterUrl: cluster.url }),
  })
  return { status: 'confirmed' }
}
