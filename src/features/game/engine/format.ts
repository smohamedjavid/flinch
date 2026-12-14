/** ×3.4 style multiple; more digits for small values. */
export function multiple(x: number): string {
  const d = x >= 10 ? 0 : x >= 1 ? 1 : 2
  return `×${x.toFixed(d)}`
}

export function dollars(x: number): string {
  return `$${Math.round(x).toLocaleString('en-US')}`
}

export function signedPct(x: number): string {
  const r = Math.round(x * 10) / 10
  return `${r >= 0 ? '+' : '−'}${Math.abs(r).toFixed(1)}%`
}

/** "14 Dec 2026, 05:15 UTC" */
export function launchStamp(iso: string): string {
  const d = new Date(iso)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${hh}:${mm} UTC`
}
