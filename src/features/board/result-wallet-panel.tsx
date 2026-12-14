import type { Account } from '@wallet-ui/react-native-kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { encodeResult } from '@/features/game/engine/replay'
import { shortDate } from '@/features/game/engine/share'
import type { RoundResult } from '@/features/game/engine/types'
import { fonts, usePalette } from '@/features/game/ui/palette'
import { Body, Button, Row } from '@/features/game/ui/ui'
import { useToday } from '@/features/game/use-game-state'
import { useConnectWallet, walletErrorSentence } from '@/features/wallet/data-access/use-connect-wallet'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { SignedBy } from '@/features/wallet/ui/signed-by'
import { InsufficientSolError } from '@/features/wallet/util/assert-can-pay-transaction-fee'
import { formatLamports } from '@/features/wallet/util/format-lamports'
import { explorerTxUrl } from './board-chain'
import { BASE_FEE_LAMPORTS, postResult, requestTestSol, signResult } from './result-wallet-actions'

const FAUCET_URL = 'https://faucet.solana.com'

/** Sign and post, below the result block on the reveal screen. Every wallet prompt starts from a button press. */
export function ResultWalletPanel({ result }: { result: RoundResult }) {
  const wallet = useMobileWallet()
  const { account, signMessages } = wallet
  const conn = useConnectWallet()
  const router = useRouter()
  const [signing, setSigning] = useState(false)
  const [signError, setSignError] = useState<string | null>(null)
  const canonical = encodeResult(result)
  const isToday = result.dateUtc === useToday().date
  const boardLabel = isToday ? "See today's board" : `See the board for ${shortDate(result.dateUtc)}`

  const sign = async () => {
    if (!account || signing) return
    setSigning(true)
    setSignError(null)
    try {
      await signResult(result, account, signMessages)
    } catch (e) {
      setSignError(walletErrorSentence(e))
    } finally {
      setSigning(false)
    }
  }

  return (
    <View style={{ gap: 12 }}>
      {canonical === null ? (
        <Body muted>
          This round has too many buys and sells to fit in a signed result, so it cannot be signed or posted.
        </Body>
      ) : result.signature && result.signer ? (
        <SignedBy signer={result.signer} />
      ) : !account ? (
        <>
          <Body muted>Optional. Your wallet signs a short text listing your buys and sells. Free, moves nothing.</Body>
          <Button
            label={conn.busy ? 'Opening wallet…' : 'Connect wallet to sign this result'}
            kind="outline"
            disabled={conn.busy}
            onPress={() => void conn.connect()}
          />
          {conn.error ? <Body muted>{conn.error}</Body> : null}
        </>
      ) : (
        <>
          <Body muted>Your wallet signs a short text listing your buys and sells. Free, moves nothing.</Body>
          <Button
            label={signing ? 'Waiting for the wallet…' : 'Sign this result'}
            kind="outline"
            disabled={signing}
            onPress={() => void sign()}
          />
          {signError ? <Body muted>{signError}</Body> : null}
        </>
      )}

      {canonical !== null && result.mode === 'daily' ? (
        result.postTx ? (
          <PostedLine result={result} />
        ) : account ? (
          <PostSection result={result} account={account} isToday={isToday} />
        ) : null
      ) : null}
      {result.mode === 'practice' ? <Body muted>Only the daily token goes on the board.</Body> : null}

      {result.mode === 'daily' ? (
        <Button
          label={boardLabel}
          kind="outline"
          onPress={() => router.push({ pathname: '/board', params: { date: result.dateUtc } })}
        />
      ) : null}
    </View>
  )
}

function PostedLine({ result }: { result: RoundResult }) {
  const url = explorerTxUrl(result.postTx!, result.postCluster ?? 'solana:devnet', result.postClusterUrl)
  return (
    <View style={{ gap: 8 }}>
      <Body>Posted to the board{result.postCluster ? ` on ${clusterName(result.postCluster)}` : ''}.</Body>
      <Button
        label="Open the transaction in Solana Explorer"
        kind="outline"
        onPress={() => void Linking.openURL(url).catch(() => undefined)}
      />
    </View>
  )
}

function clusterName(id: string): string {
  const name = id.replace(/^solana:/, '')
  return name.charAt(0).toUpperCase() + name.slice(1)
}

type Step = 'idle' | 'confirm' | 'sending' | 'low' | 'error'

function PostSection({ result, account, isToday }: { result: RoundResult; account: Account; isToday: boolean }) {
  const wallet = useMobileWallet()
  const { client, cluster } = useAppCluster()
  const balance = useGetBalance(account.address)
  const p = usePalette()
  const [step, setStep] = useState<Step>('idle')
  const [message, setMessage] = useState<string | null>(null)
  const [faucet, setFaucet] = useState<'idle' | 'asking' | 'refused' | 'sent'>('idle')
  const isMainnet = cluster.id === 'solana:mainnet'
  const value = balance.data?.value
  const label = isToday ? "Post to today's board" : `Post to the board for ${shortDate(result.dateUtc)}`

  const send = async () => {
    setStep('sending')
    setMessage(null)
    try {
      await postResult(result, account, wallet, client, { id: cluster.id, url: cluster.url })
      setStep('idle')
    } catch (e) {
      if (e instanceof InsufficientSolError) {
        setStep('low')
      } else {
        setStep('error')
        setMessage(walletErrorSentence(e))
      }
    } finally {
      void balance.refetch()
    }
  }

  const askFaucet = async () => {
    setFaucet('asking')
    try {
      await requestTestSol(cluster.url, account)
      setFaucet('sent')
      setStep('confirm')
      void balance.refetch()
    } catch {
      setFaucet('refused')
    }
  }

  if (step === 'idle' || step === 'error') {
    return (
      <View style={{ gap: 8 }}>
        <Button
          label={label}
          onPress={() => setStep(value !== undefined && value < BASE_FEE_LAMPORTS ? 'low' : 'confirm')}
        />
        {message ? <Body muted>{message}</Body> : null}
      </View>
    )
  }

  const balanceText =
    value !== undefined ? formatLamports(value) : balance.isError ? 'could not be checked' : 'checking…'

  return (
    <View style={{ gap: 10, borderWidth: 2, borderColor: p.fg, padding: 14 }}>
      <Body>
        This sends one transaction on {cluster.label} that writes your buys and sells to the board. Your wallet pays a
        network fee of about 0.000005 SOL. No tokens move.
      </Body>
      <Row>
        <Body muted>Network</Body>
        <Body>{cluster.label}</Body>
      </Row>
      <Row>
        <Body muted>Balance</Body>
        <Body>{balanceText}</Body>
      </Row>

      {step === 'low' ? (
        isMainnet ? (
          <Body>Your wallet needs a little SOL on Mainnet to pay the fee.</Body>
        ) : (
          <>
            <Body>Your wallet has no test SOL on {cluster.label} for the fee. Test SOL is free.</Body>
            {faucet === 'refused' ? (
              <>
                <Body muted>
                  The faucet on this network did not send any. Open faucet.solana.com, choose {cluster.label}, paste the
                  address below, then come back and send.
                </Body>
                <Text selectable style={{ color: p.fg, fontFamily: fonts.mono, fontSize: 12 }}>
                  {account.address}
                </Text>
                <Button
                  label="Open faucet.solana.com"
                  kind="outline"
                  onPress={() => void Linking.openURL(FAUCET_URL).catch(() => undefined)}
                />
              </>
            ) : null}
            <Button
              label={faucet === 'asking' ? 'Asking the faucet…' : 'Get test SOL'}
              kind="outline"
              disabled={faucet === 'asking'}
              onPress={() => void askFaucet()}
            />
          </>
        )
      ) : null}
      {faucet === 'sent' ? <Body muted>Test SOL requested. It can take a few seconds to arrive.</Body> : null}

      <Button
        label={step === 'sending' ? 'Waiting for the wallet…' : 'Send to the board'}
        disabled={step === 'sending'}
        onPress={() => void send()}
      />
      <Button label="Cancel" kind="outline" disabled={step === 'sending'} onPress={() => setStep('idle')} />
    </View>
  )
}
