import { createHash } from 'node:crypto'
import { AccountRole, getBase58Encoder } from '@solana/kit'
import { describe, expect, it } from 'vitest'

import { decodeResult } from '@/features/game/engine/replay'
import {
  boardAddress,
  boardPostInstruction,
  explorerTxUrl,
  parseMemoField,
  resultMessage,
  signatureCandidates,
} from './board-chain'

describe('board chain helpers', () => {
  it('derives the day address from sha-256 of the day string', () => {
    const a = boardAddress('2026-12-15')
    const bytes = getBase58Encoder().encode(a)
    expect(Buffer.from(bytes).toString('hex')).toBe(
      createHash('sha256').update('flinch:board:v1:2026-12-15').digest('hex'),
    )
    expect(boardAddress('2026-12-15')).toBe(a)
    expect(boardAddress('2026-12-16')).not.toBe(a)
  })

  it('builds one v1 memo instruction with the day as a read-only reference', () => {
    const board = boardAddress('2026-12-15')
    const ix = boardPostInstruction('flinch:1:2026-12-15:7xKXtg2C:d:-', board)
    expect(ix.programAddress).toBe('Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo')
    expect(ix.accounts).toEqual([{ address: board, role: AccountRole.READONLY }])
    expect(new TextDecoder().decode(ix.data)).toBe('flinch:1:2026-12-15:7xKXtg2C:d:-')
  })

  it('reads the RPC memo field', () => {
    expect(parseMemoField(null)).toEqual([])
    expect(parseMemoField('[32] flinch:1:2026-12-15:7xKXtg2C:d:-')).toEqual(['flinch:1:2026-12-15:7xKXtg2C:d:-'])
    expect(parseMemoField('[2] hi; [32] flinch:1:2026-12-15:7xKXtg2C:p:-')).toEqual([
      'hi',
      'flinch:1:2026-12-15:7xKXtg2C:p:-',
    ])
    expect(parseMemoField('[5] hi')).toEqual([])
    expect(parseMemoField('garbage')).toEqual([])
    const [text] = parseMemoField('[45] flinch:1:2026-12-15:7xKXtg2C:d:ya.43t,6y0.dpt')
    expect(decodeResult(text)?.trades).toHaveLength(2)
  })

  it('links the explorer for the right cluster', () => {
    expect(explorerTxUrl('sig', 'solana:mainnet')).toBe('https://explorer.solana.com/tx/sig')
    expect(explorerTxUrl('sig', 'solana:devnet')).toBe('https://explorer.solana.com/tx/sig?cluster=devnet')
    expect(explorerTxUrl('sig', 'solana:testnet')).toBe('https://explorer.solana.com/tx/sig?cluster=testnet')
    expect(explorerTxUrl('sig', 'solana:localnet', 'http://10.0.2.2:8899')).toBe(
      'https://explorer.solana.com/tx/sig?cluster=custom&customUrl=http%3A%2F%2F10.0.2.2%3A8899',
    )
  })

  it('finds the signature in what a wallet returns', () => {
    const msg = new TextEncoder().encode(resultMessage('flinch:1:2026-12-15:7xKXtg2C:d:-'))
    const sig = new Uint8Array(64).fill(9)
    expect(signatureCandidates(sig, msg)).toEqual([sig])
    const appended = new Uint8Array([...msg, ...sig])
    expect(signatureCandidates(appended, msg)[0]).toEqual(sig)
    expect(signatureCandidates(new Uint8Array(10), msg)).toEqual([])
  })
})
