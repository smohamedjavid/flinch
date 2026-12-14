import { LEGACY_MEMO_PROGRAM_ADDRESS_V1, getAddMemoInstruction } from '@solana-program/memo'
import { AccountRole, address, getBase58Decoder, getBase58Encoder, type Address, type Instruction } from '@solana/kit'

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
