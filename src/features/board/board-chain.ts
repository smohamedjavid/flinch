import { LEGACY_MEMO_PROGRAM_ADDRESS_V1, getAddMemoInstruction } from '@solana-program/memo'
import {
  AccountRole,
  address,
  getBase58Decoder,
  getBase58Encoder,
  getPublicKeyFromAddress,
  verifySignature,
  type Address,
  type Instruction,
  type SignatureBytes,
} from '@solana/kit'

import { boardSeed } from '@/features/game/engine/sha256'

/**
 * The day's board address: the 32 bytes of sha-256("flinch:board:v1:<YYYY-MM-DD>") read as an address.
 * Nobody holds a key for it; it only tags transactions so one getSignaturesForAddress call finds a day.
 */
export function boardAddress(dateUtc: string): Address {
  return address(getBase58Decoder().decode(boardSeed(dateUtc)))
}

/**
 * One memo instruction carrying the canonical result string, with the day's board address as a
 * read-only, non-signer account (the Solana Pay "reference" pattern).
 *
 * Uses the original Memo program (Memo1Uhk...). The current Memo program, and MemoSq4..., reject any
 * account that is not a signer (MissingRequiredSignature, checked by simulation on devnet), so they cannot
 * carry a reference. The v1 program ignores accounts, and RPC nodes still fill the `memo` field from it.
 */
export function boardPostInstruction(text: string, board: Address): Instruction {
  const memo = getAddMemoInstruction({ memo: text }, { programAddress: LEGACY_MEMO_PROGRAM_ADDRESS_V1 })
  return { ...memo, accounts: [{ address: board, role: AccountRole.READONLY }] }
}

/**
 * Splits the RPC `memo` field ("[len] text; [len] text" for several memos) into memo texts.
 * Lengths are UTF-8 byte counts; canonical strings are ASCII, so anything else is dropped later.
 */
export function parseMemoField(memo: string | null | undefined): string[] {
  if (!memo) return []
  const out: string[] = []
  for (const part of memo.split('; ')) {
    const m = /^\[(\d+)\] ([\s\S]*)$/.exec(part)
    if (m && Number(m[1]) === m[2].length) out.push(m[2])
  }
  return out
}

/** Block explorer link for a transaction on the given cluster. */
export function explorerTxUrl(signature: string, clusterId: string, rpcUrl?: string): string {
  const base = `https://explorer.solana.com/tx/${signature}`
  switch (clusterId) {
    case 'solana:mainnet':
      return base
    case 'solana:devnet':
      return `${base}?cluster=devnet`
    case 'solana:testnet':
      return `${base}?cluster=testnet`
    default:
      return rpcUrl ? `${base}?cluster=custom&customUrl=${encodeURIComponent(rpcUrl)}` : `${base}?cluster=devnet`
  }
}

/** The short human-readable text the wallet signs. */
export function resultMessage(canonical: string): string {
  return `Flinch result\n${canonical}\nA replay of my buys and sells. Signing is free and moves nothing.`
}

/**
 * Pulls the 64-byte ed25519 signature out of what a wallet returned for signMessages.
 * Wallets return either the bare signature or the message with the signature appended.
 */
export function signatureCandidates(payload: Uint8Array, message: Uint8Array): Uint8Array[] {
  if (payload.length === 64) return [payload]
  const out: Uint8Array[] = []
  if (payload.length >= 64) out.push(payload.slice(payload.length - 64))
  if (payload.length === message.length + 64) out.push(payload.slice(0, 64))
  return out
}

export const toBase58 = (bytes: Uint8Array) => getBase58Decoder().decode(bytes)
export const fromBase58 = (text: string) => getBase58Encoder().encode(text)

const BASE58 = '[1-9A-HJ-NP-Za-km-z]'

export interface SignedResult {
  canonical: string
  signer: string
  signature: string
}

/** The text "Share signed result" sends: everything needed to check the signature, nothing else. */
export function signedShareText({ canonical, signer, signature }: SignedResult): string {
  return [
    'My Flinch result, signed by my wallet.',
    canonical,
    `Wallet: ${signer}`,
    `Signature: ${signature}`,
    'Anyone can check it: paste this text into "Check a signed result" on the Flinch board.',
  ].join('\n')
}

/** Finds the result string, wallet and signature in a pasted text. Null if any part is missing. */
export function parseSignedShare(text: string): SignedResult | null {
  const canonical = /flinch:\d+:\S+/.exec(text)?.[0]
  const signer = new RegExp(`Wallet:\\s*(${BASE58}{32,44})\\b`).exec(text)?.[1]
  const signature = new RegExp(`Signature:\\s*(${BASE58}{64,90})\\b`).exec(text)?.[1]
  if (!canonical || !signer || !signature) return null
  return { canonical, signer, signature }
}

export type SignedCheck =
  | { status: 'valid'; signed: SignedResult }
  | { status: 'invalid'; signed: SignedResult }
  | { status: 'unreadable' }
  | { status: 'cannot-check' }

/**
 * Checks a shared signed result: an ed25519 signature by the wallet's key over resultMessage(canonical),
 * the exact text "Sign this result" asks the wallet to sign.
 */
export async function checkSignedShare(text: string): Promise<SignedCheck> {
  const signed = parseSignedShare(text)
  if (!signed) return { status: 'unreadable' }
  let sig: Uint8Array
  let signer: Address
  try {
    sig = new Uint8Array(fromBase58(signed.signature))
    signer = address(signed.signer)
  } catch {
    return { status: 'unreadable' }
  }
  if (sig.length !== 64) return { status: 'unreadable' }
  let key: CryptoKey
  try {
    key = await getPublicKeyFromAddress(signer)
  } catch {
    return { status: 'cannot-check' }
  }
  try {
    const ok = await verifySignature(
      key,
      sig as SignatureBytes,
      new TextEncoder().encode(resultMessage(signed.canonical)),
    )
    return { status: ok ? 'valid' : 'invalid', signed }
  } catch {
    return { status: 'cannot-check' }
  }
}

/** How many rows the board shows: one per wallet, best first. */
export const BOARD_ROW_LIMIT = 10

/** At most this many "who posted" lookups per board view; keeps one board view inside public RPC limits. */
export const BOARD_LOOKUP_LIMIT = 20

export interface BoardEntry {
  tx: string
  cash: number
}

export interface BoardRow extends BoardEntry {
  /** The fee payer, when its transaction could be read. */
  payer?: string
}

/**
 * The rows shown: best first, one row per wallet (its best result) among the posts whose payer is known, filled
 * up to `limit` rows. Posts whose payer is not known (not looked up, rate limit, slow RPC) still show.
 * `entries` must already be sorted best first.
 */
export function boardRows(
  entries: BoardEntry[],
  payers: Record<string, string | undefined>,
  limit = BOARD_ROW_LIMIT,
): BoardRow[] {
  const seen = new Set<string>()
  const rows: BoardRow[] = []
  for (const e of entries) {
    if (rows.length >= limit) break
    const payer = payers[e.tx]
    if (payer) {
      if (seen.has(payer)) continue
      seen.add(payer)
    }
    rows.push(payer ? { ...e, payer } : { ...e })
  }
  return rows
}

/**
 * How many of the best posts need a payer lookup: enough to fill `limit` rows after skipping repeat wallets
 * found so far, never more than `cap`.
 */
export function payerLookupCount(
  entries: BoardEntry[],
  payers: Record<string, string | undefined>,
  limit = BOARD_ROW_LIMIT,
  cap = BOARD_LOOKUP_LIMIT,
): number {
  const seen = new Set<string>()
  let rows = 0
  for (let i = 0; i < entries.length && i < cap; i++) {
    const payer = payers[entries[i].tx]
    if (payer) {
      if (seen.has(payer)) continue
      seen.add(payer)
    }
    rows++
    if (rows >= limit) return i + 1
  }
  return Math.min(entries.length, cap)
}

/** The fee payer of a transaction as getTransaction returns it: the first account key. */
export function feePayerOf(tx: unknown): string | undefined {
  const keys = (tx as { transaction?: { message?: { accountKeys?: unknown[] } } } | null)?.transaction?.message
    ?.accountKeys
  const first = keys?.[0]
  if (typeof first === 'string') return first
  if (first && typeof first === 'object' && 'pubkey' in first && typeof first.pubkey === 'string') return first.pubkey
  return undefined
}
