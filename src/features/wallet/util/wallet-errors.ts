import { formatError } from './format-error'

/** What the player reads when a wallet or network request fails: one plain sentence, then the raw text small. */
export interface WalletProblem {
  text: string
  detail?: string
}

/** An error whose message is already a plain sentence for the player. */
export class PlainError extends Error {
  /** Optional raw text, shown small under the sentence. */
  detail?: string
  constructor(message: string, detail?: string) {
    super(message)
    this.name = 'PlainError'
    this.detail = detail
  }
}

function codeOf(e: unknown): string {
  return e !== null && typeof e === 'object' && 'code' in e ? String(e.code) : ''
}

export function isWalletConnectionCanceled(e: unknown): boolean {
  const code = codeOf(e)
  const message = formatError(e)
  return (
    code === 'ERROR_ASSOCIATION_CANCELLED' ||
    code === 'Session not established: Local association cancelled by user' ||
    message.includes('CancellationException') ||
    message.includes('Local association cancelled by user')
  )
}

function rawLine(e: unknown): string {
  const first = formatError(e).split('\n')[0].trim()
  return first.length > 160 ? `${first.slice(0, 157)}...` : first
}

/** Turns a failed wallet or RPC request into a plain sentence. `network` is the label of the chosen network. */
export function walletProblem(e: unknown, network?: string): WalletProblem {
  if (e instanceof PlainError) return e.detail ? { text: e.message, detail: e.detail } : { text: e.message }
  if (isWalletConnectionCanceled(e))
    return { text: 'The wallet request was closed before it finished. Nothing changed.' }
  const code = codeOf(e)
  const message = formatError(e)
  const detail = rawLine(e)
  if (code === 'ERROR_WALLET_NOT_FOUND' || message.includes('no installed wallet')) {
    return { text: 'No Solana wallet app was found on this phone. Install one, then try again.' }
  }
  if (code === '-1') {
    return {
      text: network
        ? `The wallet did not approve Flinch on ${network}. Nothing was signed or sent.`
        : 'The wallet did not approve Flinch. Nothing was signed or sent.',
      detail,
    }
  }
  if (code === '-3' || /declin|reject|cancel/i.test(message)) {
    return { text: 'The wallet said no. Nothing was signed or sent.' }
  }
  if (code === '-4') return { text: 'The wallet signed but could not send the transaction. Try again in a moment.' }
  if (code === '-2') return { text: 'The wallet could not read the request. Nothing was signed or sent.', detail }
  if (code === 'ERROR_SESSION_TIMEOUT' || code === 'ERROR_SESSION_CLOSED') {
    return { text: 'The connection to the wallet closed before it finished. Try again.', detail }
  }
  if (/fetch|network request failed|timed? ?out|HTTP error|429|ECONN|ENOTFOUND/i.test(message)) {
    return {
      text: network
        ? `Could not reach ${network}. Check the connection and try again.`
        : 'Could not reach the network. Check the connection and try again.',
      detail,
    }
  }
  return { text: 'The wallet request did not finish. Try again.', detail }
}
