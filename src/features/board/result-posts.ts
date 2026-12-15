import type { RoundResult } from '@/features/game/engine/types'

/** One board post of a result. `cluster` is missing only on old results that did not record it. */
export interface ResultPost {
  tx: string
  cluster?: string
  clusterUrl?: string
}

/**
 * Every post of a result: one per network in `posts`, plus the older single `postTx` if it is not already there.
 */
export function postsOf(
  result: Pick<RoundResult, 'posts' | 'postTx' | 'postCluster' | 'postClusterUrl'>,
): ResultPost[] {
  const out: ResultPost[] = Object.entries(result.posts ?? {}).map(([cluster, p]) => ({
    tx: p.tx,
    cluster,
    clusterUrl: p.clusterUrl,
  }))
  if (result.postTx && !out.some((p) => p.tx === result.postTx)) {
    out.push({ tx: result.postTx, cluster: result.postCluster, clusterUrl: result.postClusterUrl })
  }
  return out
}

/** The post on one network. An old post with no recorded network does not count for any network. */
export function postOn(
  result: Pick<RoundResult, 'posts' | 'postTx' | 'postCluster' | 'postClusterUrl'>,
  clusterId: string,
): ResultPost | undefined {
  return postsOf(result).find((p) => p.cluster === clusterId)
}

/** The `posts` field after adding a confirmed post on one network. */
export function withPost(
  posts: RoundResult['posts'],
  clusterId: string,
  post: { tx: string; clusterUrl?: string },
): NonNullable<RoundResult['posts']> {
  return { ...(posts ?? {}), [clusterId]: post }
}
