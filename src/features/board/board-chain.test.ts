import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  AccountRole,
  generateKeyPair,
  getAddressFromPublicKey,
  getBase58Decoder,
  getBase58Encoder,
  signBytes,
} from '@solana/kit'
import { describe, expect, it } from 'vitest'

import { decodeResult, replayCash } from '@/features/game/engine/replay'
import type { Round } from '@/features/game/engine/types'
import bundle from '@/features/rounds/bundled/rounds.json'
import {
  boardAddress,
  boardPostInstruction,
  boardRows,
  checkSignedShare,
  explorerTxUrl,
  feePayerOf,
  parseMemoField,
  payerLookupCount,
  resultMessage,
  signatureCandidates,
  signedShareText,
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

  it('keeps one row per known wallet, best first, and still shows rows with no known payer', () => {
    const entries = [
      { tx: 't1', cash: 300 },
      { tx: 't2', cash: 250 },
      { tx: 't3', cash: 200 },
      { tx: 't4', cash: 150 },
      { tx: 't5', cash: 100 },
    ]
    const rows = boardRows(entries, { t1: 'walletA', t2: 'walletA', t4: 'walletB', t5: 'walletB' })
    expect(rows.map((r) => r.tx)).toEqual(['t1', 't3', 't4'])
    expect(rows.map((r) => r.payer)).toEqual(['walletA', undefined, 'walletB'])
    expect(boardRows(entries, {}, 2).map((r) => r.tx)).toEqual(['t1', 't2'])
  })

  it('drops repeat wallets before the row limit, then fills up to it', () => {
    const entries = [
      { tx: 't1', cash: 300 },
      { tx: 't2', cash: 250 },
      { tx: 't3', cash: 200 },
      { tx: 't4', cash: 150 },
      { tx: 't5', cash: 100 },
    ]
    const payers = { t1: 'walletA', t2: 'walletA', t3: 'walletA', t4: 'walletB', t5: 'walletC' }
    expect(boardRows(entries, payers, 3).map((r) => r.tx)).toEqual(['t1', 't4', 't5'])
    expect(boardRows(entries, payers, 2).map((r) => r.tx)).toEqual(['t1', 't4'])
  })

  it('looks up enough payers to fill the rows, capped', () => {
    const entries = Array.from({ length: 30 }, (_, i) => ({ tx: `t${i}`, cash: 100 - i }))
    expect(payerLookupCount(entries, {}, 10, 20)).toBe(10)
    expect(payerLookupCount(entries.slice(0, 4), {}, 10, 20)).toBe(4)
    // Three repeats of one wallet among the first ten: three more lookups.
    const payers = { t0: 'w', t1: 'w', t2: 'w', t3: 'w' }
    expect(payerLookupCount(entries, payers, 10, 20)).toBe(13)
    // Everyone the same wallet: stops at the cap.
    const same = Object.fromEntries(entries.map((e) => [e.tx, 'w']))
    expect(payerLookupCount(entries, same, 10, 20)).toBe(20)
  })

  it('reads the fee payer from a transaction', () => {
    expect(feePayerOf({ transaction: { message: { accountKeys: ['payer', 'board', 'memo'] } } })).toBe('payer')
    expect(feePayerOf({ transaction: { message: { accountKeys: [{ pubkey: 'payer', signer: true }] } } })).toBe('payer')
    expect(feePayerOf(null)).toBeUndefined()
    expect(feePayerOf({})).toBeUndefined()
  })

  it('checks a shared signed result', async () => {
    const keys = await generateKeyPair()
    const signer = await getAddressFromPublicKey(keys.publicKey)
    const canonical = 'flinch:1:2026-12-15:4ad99mqn:d:ya.43t'
    const sig = await signBytes(keys.privateKey, new TextEncoder().encode(resultMessage(canonical)))
    const text = signedShareText({ canonical, signer, signature: getBase58Decoder().decode(sig) })
    expect(text.split('\n')).toHaveLength(5)

    const ok = await checkSignedShare(`Look at this:\n${text}\n`)
    expect(ok.status).toBe('valid')
    expect(ok.status === 'valid' && ok.signed.canonical).toBe(canonical)

    const tampered = text.replace('ya.43t', 'ya.43u')
    expect((await checkSignedShare(tampered)).status).toBe('invalid')

    const other = await getAddressFromPublicKey((await generateKeyPair()).publicKey)
    expect((await checkSignedShare(text.replace(signer, other))).status).toBe('invalid')

    expect((await checkSignedShare('hello')).status).toBe('unreadable')
    expect((await checkSignedShare(text.replace(/Signature: .*/, 'Signature: 111'))).status).toBe('unreadable')
  })

  it('has a README example memo that replays against a bundled round', () => {
    const readme = readFileSync(path.resolve(__dirname, '../../../README.md'), 'utf8')
    const example = /^flinch:1:\S+$/m.exec(readme)?.[0]
    const decoded = decodeResult(example)
    expect(decoded).not.toBeNull()
    const round = (bundle.rounds as unknown as Round[]).find((r) => r.pool.startsWith(decoded!.poolPrefix))
    expect(round).toBeDefined()
    expect(replayCash(round!, decoded!)).not.toBeNull()
  })
})
