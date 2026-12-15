/** One entry of getSignatureStatuses: null while the network has not seen the transaction. */
export type SignatureStatusLike = { confirmationStatus?: string | null; err?: unknown } | null | undefined

export type PostOutcome = { status: 'confirmed' } | { status: 'failed'; err: unknown } | { status: 'pending' }

/** Confirmed means confirmed or finalized with no error. Any error means the network refused it. */
export function postOutcomeOf(s: SignatureStatusLike): PostOutcome {
  if (!s) return { status: 'pending' }
  if (s.err !== null && s.err !== undefined) return { status: 'failed', err: s.err }
  if (s.confirmationStatus === 'confirmed' || s.confirmationStatus === 'finalized') return { status: 'confirmed' }
  return { status: 'pending' }
}

export const CONFIRM_INTERVAL_MS = 2000
export const CONFIRM_TIMEOUT_MS = 40_000

/**
 * Asks for the status about every 2 seconds for about 40 seconds. A failed read (rate limit, slow RPC) is
 * ignored and asked again inside the same window. Pending after the window means not known yet, not failed.
 */
export async function waitForPost(
  readStatus: () => Promise<SignatureStatusLike>,
  {
    intervalMs = CONFIRM_INTERVAL_MS,
    timeoutMs = CONFIRM_TIMEOUT_MS,
    sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
    now = () => Date.now(),
  }: { intervalMs?: number; timeoutMs?: number; sleep?: (ms: number) => Promise<void>; now?: () => number } = {},
): Promise<PostOutcome> {
  const deadline = now() + timeoutMs
  for (;;) {
    try {
      const outcome = postOutcomeOf(await readStatus())
      if (outcome.status !== 'pending') return outcome
    } catch {
      // Read failed; try again on the next tick.
    }
    if (now() + intervalMs > deadline) return { status: 'pending' }
    await sleep(intervalMs)
  }
}

/** The error a refused transaction carries, as short text for the small second line. */
export function errText(err: unknown): string {
  try {
    const text = JSON.stringify(err, (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v))
    return text.length > 160 ? `${text.slice(0, 157)}...` : text
  } catch {
    return String(err)
  }
}
