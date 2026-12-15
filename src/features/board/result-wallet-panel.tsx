import type { Account } from '@wallet-ui/react-native-kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Linking, Share, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { encodeResult } from '@/features/game/engine/replay'
import { shortDate } from '@/features/game/engine/share'
import type { RoundResult } from '@/features/game/engine/types'
import { fonts, usePalette } from '@/features/game/ui/palette'
import { Body, Button, Row } from '@/features/game/ui/ui'
import { useToday } from '@/features/game/use-game-state'
import { useConnectWallet } from '@/features/wallet/data-access/use-connect-wallet'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useRefetchOnForeground } from '@/features/wallet/data-access/use-refetch-on-foreground'
import { NetworkSwitch } from '@/features/wallet/ui/network-switch'
import { ProblemLines } from '@/features/wallet/ui/problem-lines'
import { SignedBy } from '@/features/wallet/ui/signed-by'
import { InsufficientSolError } from '@/features/wallet/util/assert-can-pay-transaction-fee'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatLamports } from '@/features/wallet/util/format-lamports'
import { PlainError, walletProblem, type WalletProblem } from '@/features/wallet/util/wallet-errors'
import { explorerTxUrl, signedShareText } from './board-chain'
import { postReadiness } from './post-readiness'
import { postOn, postsOf, type ResultPost } from './result-posts'
import { postResult, signResult, type PostSent } from './result-wallet-actions'

const FAUCET_URL = 'https://faucet.solana.com'

/** Sign and post, below the result block on the reveal screen. Every wallet prompt starts from a button press. */
export function ResultWalletPanel({ result }: { result: RoundResult }) {
  const wallet = useMobileWallet()
  const { account } = wallet
  const { cluster } = useAppCluster()
  const conn = useConnectWallet()
  const router = useRouter()
  const [signing, setSigning] = useState(false)
  const [signError, setSignError] = useState<WalletProblem | null>(null)
  // State changes land only after a re-render, so a quick second tap is stopped here instead.
  const busy = useRef(false)
  const canonical = encodeResult(result)
  const isToday = result.dateUtc === useToday().date
  const boardLabel = isToday ? "See today's board" : `See the board for ${shortDate(result.dateUtc)}`
  const signed = canonical !== null && result.signature && result.signer ? result : null
  const posts = result.mode === 'daily' ? postsOf(result) : []
  const canPost = canonical !== null && result.mode === 'daily' && !postOn(result, cluster.id)

  const sign = async () => {
    if (busy.current || !account || signing) return
    busy.current = true
    setSigning(true)
    setSignError(null)
    try {
      await signResult(result, account, wallet)
    } catch (e) {
      setSignError(walletProblem(e, cluster.label))
    } finally {
      busy.current = false
      setSigning(false)
    }
  }

  const share = () => {
    if (!signed || canonical === null) return
    const message = signedShareText({ canonical, signer: signed.signer!, signature: signed.signature! })
    void Share.share({ message }).catch(() => undefined)
  }

  return (
    <View style={{ gap: 12 }}>
      {canonical === null ? (
        <Body muted>
          This round has too many buys and sells to fit in a signed result, so it cannot be signed or posted.
        </Body>
      ) : signed ? (
        <>
          <SignedBy signer={signed.signer!} />
          <Button label="Share signed result" kind="outline" onPress={share} />
        </>
      ) : !account ? (
        <>
          <Body muted>Optional. Your wallet signs a short text listing your buys and sells. Free, moves nothing.</Body>
          <Button
            label={conn.busy ? 'Opening wallet…' : 'Connect wallet to sign this result'}
            kind="outline"
            disabled={conn.busy}
            onPress={() => void conn.connect()}
          />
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
          <ProblemLines problem={signError} />
        </>
      )}

      {posts.map((post) => (
        <PostedLine key={post.tx} post={post} />
      ))}
      {canPost && account ? <PostSection result={result} account={account} isToday={isToday} /> : null}
      {canPost && !account && signed ? (
        <Button
          label={conn.busy ? 'Opening wallet…' : 'Connect wallet to post'}
          kind="outline"
          disabled={conn.busy}
          onPress={() => void conn.connect()}
        />
      ) : null}
      <ProblemLines problem={conn.error} />
      {result.mode !== 'daily' ? <Body muted>Only the daily token goes on the board.</Body> : null}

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

function PostedLine({ post }: { post: ResultPost }) {
  return (
    <View style={{ gap: 8 }}>
      <Body>Posted to the board{post.cluster ? ` on ${clusterName(post.cluster)}` : ''}.</Body>
      <ExplorerButton tx={post.tx} cluster={post.cluster} clusterUrl={post.clusterUrl} />
    </View>
  )
}

function ExplorerButton({ tx, cluster, clusterUrl }: { tx: string; cluster?: string; clusterUrl?: string }) {
  const url = explorerTxUrl(tx, cluster ?? 'solana:devnet', clusterUrl)
  return (
    <Button
      label="Open the transaction in Solana Explorer"
      kind="outline"
      onPress={() => void Linking.openURL(url).catch(() => undefined)}
    />
  )
}

function clusterName(id: string): string {
  const name = id.replace(/^solana:/, '')
  return name.charAt(0).toUpperCase() + name.slice(1)
}

type Step = 'idle' | 'confirm' | 'sending' | 'waiting'

function PostSection({ result, account, isToday }: { result: RoundResult; account: Account; isToday: boolean }) {
  const wallet = useMobileWallet()
  const { client, cluster } = useAppCluster()
  const balance = useGetBalance(account.address)
  const p = usePalette()
  const [step, setStep] = useState<Step>('idle')
  const [problem, setProblem] = useState<WalletProblem | null>(null)
  // Sent but not confirmed in time: kept so the player can look it up.
  const [unconfirmed, setUnconfirmed] = useState<PostSent | null>(null)
  const busy = useRef(false)
  const value = balance.data?.value
  const readiness = postReadiness(cluster.id, value)
  const label = isToday ? "Post to today's board" : `Post to the board for ${shortDate(result.dateUtc)}`
  // Back from the faucet or another wallet app: read the balance again.
  useRefetchOnForeground(balance.refetch, step === 'confirm')

  const send = async () => {
    if (busy.current) return
    busy.current = true
    setStep('sending')
    setProblem(null)
    try {
      const outcome = await postResult(result, account, wallet, client, { id: cluster.id, url: cluster.url }, () =>
        setStep('waiting'),
      )
      if (outcome.status === 'pending') {
        setUnconfirmed(outcome)
        setStep('confirm')
      } else {
        setUnconfirmed(null)
        setStep('idle')
      }
    } catch (e) {
      setStep('confirm')
      setProblem(
        walletProblem(
          e instanceof InsufficientSolError
            ? new PlainError(
                `Your wallet does not have enough SOL on ${cluster.label}. Posting needs about 0.0009 SOL in the wallet.`,
              )
            : e,
          cluster.label,
        ),
      )
    } finally {
      busy.current = false
      void balance.refetch()
    }
  }

  if (step === 'idle') {
    return (
      <Button
        label={label}
        onPress={() => {
          setProblem(null)
          setStep('confirm')
          void balance.refetch()
        }}
      />
    )
  }

  const balanceText =
    value !== undefined ? formatLamports(value) : balance.isError ? 'could not be checked' : 'checking…'
  const sending = step === 'sending' || step === 'waiting'

  return (
    <View style={{ gap: 10, borderWidth: 2, borderColor: p.fg, padding: 14 }}>
      <Body>
        This sends one transaction on {cluster.label} that writes your buys and sells to the board. The network fee is
        5,000 lamports, about 0.000005 SOL, paid from your wallet. No tokens move.
      </Body>
      {cluster.id === 'solana:devnet' ? (
        <Body muted>Devnet uses free test SOL. A post there shows only on the Devnet board.</Body>
      ) : null}
      <Row>
        <Body muted>Network</Body>
        <Body>{cluster.label}</Body>
      </Row>
      <Row>
        <Body muted>Wallet</Body>
        <Body>{ellipsify(account.address, 4)}</Body>
      </Row>
      <Row>
        <Body muted>Balance</Body>
        <Body>{balanceText}</Body>
      </Row>
      <NetworkSwitch disabled={sending} />

      {step === 'waiting' ? (
        <Body>Sent. Waiting for the network to confirm it.</Body>
      ) : readiness === 'low-mainnet' ? (
        <Body>
          Your wallet needs about 0.0009 SOL on Mainnet to post. The fee is only 0.000005 SOL, but the network makes a
          wallet keep a small minimum after paying it.
        </Body>
      ) : readiness === 'low-devnet' ? (
        <>
          <Body>
            Your wallet needs about 0.0009 test SOL on Devnet to post. Test SOL is free: open faucet.solana.com, choose
            Devnet, paste the address below, then come back here.
          </Body>
          <Text selectable style={{ color: p.fg, fontFamily: fonts.body, fontSize: 13 }}>
            {account.address}
          </Text>
          <Button
            label="Open faucet.solana.com"
            kind="outline"
            onPress={() => void Linking.openURL(FAUCET_URL).catch(() => undefined)}
          />
          <Button
            label={balance.isFetching ? 'Checking…' : 'Check the balance again'}
            kind="outline"
            disabled={balance.isFetching}
            onPress={() => void balance.refetch()}
          />
        </>
      ) : (
        <Button
          label={sending ? 'Waiting for the wallet…' : unconfirmed ? 'Send to the board again' : 'Send to the board'}
          disabled={sending}
          onPress={() => void send()}
        />
      )}
      <ProblemLines problem={problem} />
      {unconfirmed && step !== 'waiting' ? (
        <View style={{ gap: 8 }}>
          <Body>
            The last post was sent but has not confirmed yet. It may still land. Check it in Solana Explorer first.
          </Body>
          <ExplorerButton
            tx={unconfirmed.signature}
            cluster={unconfirmed.clusterId}
            clusterUrl={unconfirmed.clusterUrl}
          />
          <Body muted>Posting again may pay the tiny fee twice.</Body>
        </View>
      ) : null}
      <Button label="Cancel" kind="outline" disabled={sending} onPress={() => setStep('idle')} />
    </View>
  )
}
