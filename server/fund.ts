// Live data for the fund slide's intro, from the Tourney fund page's public API.
import type { Fund } from './tv-types.js'

const FUND_PAGE = process.env.FUND_URL ?? 'https://tourney.samadmj4.workers.dev/t/spacebar-cup/fund'

interface FundingApi {
  enabled: boolean
  goal_rupees: number
  breakdown: { label: string; amount_rupees: number; covered_by: string | null }[]
  sponsored_paise: number
  upi_id: string
  payee_name: string
  whatsapp_display: string
  raised_paise: number
  donors: number
  proofs: { name: string; amount_paise: number; verified_at: string | null }[]
}

const ids = new Map<string, string>() // slug → tournament id, per warm instance

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'spacebar-tv/1.0' }, signal: AbortSignal.timeout(6000) })
  if (!res.ok) throw new Error(`Fund API ${res.status} for ${url}`)
  return (await res.json()) as T
}

/** "~fasila" → "fasila", "Suraj (." → "Suraj"; keeps initials like "Achuth P.". */
function tidyName(n: string) {
  return n.replace(/^[~\s]+/, '').replace(/\s*[(\[{][\s.,]*$/, '').replace(/[\s,\-_~]+$/, '').trim()
}

/** "+918921236124" → "+91 89212 36124" */
function prettyPhone(p: string) {
  const m = p.replace(/\s+/g, '').match(/^\+91(\d{5})(\d{5})$/)
  return m ? `+91 ${m[1]} ${m[2]}` : p
}

export async function fetchFund(): Promise<Fund | null> {
  const page = new URL(FUND_PAGE)
  const slug = page.pathname.match(/^\/t\/([^/]+)/)?.[1]
  if (!slug) return null
  let id = ids.get(slug)
  if (!id) {
    const t = await getJson<{ tournament: { id: string } }>(`${page.origin}/api/tournament?slug=${encodeURIComponent(slug)}`)
    id = t.tournament.id
    ids.set(slug, id)
  }
  const f = await getJson<FundingApi>(`${page.origin}/api/tournaments/${encodeURIComponent(id)}/funding`)
  if (!f.enabled) return null

  const raised = Math.round(f.raised_paise / 100)
  const sponsored = Math.round(f.sponsored_paise / 100)
  const total = raised + sponsored
  const covered = new Map<string, string[]>()
  for (const b of f.breakdown) if (b.covered_by) covered.set(b.covered_by, [...(covered.get(b.covered_by) ?? []), b.label])
  // Same UPI link as the printed poster's QR.
  const upiUri = `upi://pay?pa=${encodeURIComponent(f.upi_id)}&cu=INR&tn=${encodeURIComponent('SpaceBar Cup fund')}&pn=${encodeURIComponent(f.payee_name)}`

  return {
    goal: f.goal_rupees,
    raised,
    sponsored,
    total,
    needed: Math.max(0, f.goal_rupees - total),
    donors: f.donors,
    coveredBy: [...covered].map(([by, items]) => ({ by, items })),
    upiId: f.upi_id,
    payeeName: f.payee_name,
    upiUri,
    whatsapp: prettyPhone(f.whatsapp_display),
    pageUrl: FUND_PAGE,
    pageLabel: `${page.host}${page.pathname}`,
    recent: [...f.proofs]
      .filter((p) => p.verified_at)
      .sort((a, b) => (b.verified_at ?? '').localeCompare(a.verified_at ?? ''))
      .map((p) => ({ name: tidyName(p.name), amount: Math.round(p.amount_paise / 100) }))
      .filter((p, i, all) => p.name && all.findIndex((q) => q.name === p.name) === i) // each supporter once
      .slice(0, 10),
  }
}
