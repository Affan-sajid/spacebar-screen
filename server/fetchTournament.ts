import { parseCategory, type CategoryDetail } from './category.js'
import { fetchFund } from './fund.js'
import { parseTournament } from './parse.js'
import type { TvData } from './tv-types.js'
import { buildTvData } from './tvData.js'
import type { Tournament } from './types.js'

export const DEFAULT_TOURNAMENT_ID = 'cmxewq6uz0000jv083t7kyyql'
const SOURCE_BASE = process.env.SOURCE_BASE_URL ?? 'https://badminton-bice.vercel.app'

async function getHtml(url: string): Promise<string> {
  const res = await fetch(url, { headers: { 'user-agent': 'spacebar-tv/1.0' }, cache: 'no-store', signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`Source returned ${res.status} for ${url}`)
  return res.text()
}

function resolveId(id?: string) {
  const v = id ?? process.env.TOURNAMENT_ID ?? DEFAULT_TOURNAMENT_ID
  if (!/^[a-z0-9]+$/i.test(v)) throw new Error('Invalid tournament id')
  return v
}

export async function fetchTournament(id?: string): Promise<Tournament> {
  const tid = resolveId(id)
  const url = `${SOURCE_BASE}/t/${tid}`
  return parseTournament(await getHtml(url), tid, url)
}

// Last good results, kept per warm function instance (Fluid Compute reuses instances), so a
// source hiccup or a markup surprise serves the previous snapshot instead of an error.
const lastCategory = new Map<string, CategoryDetail>()
const lastTv = new Map<string, TvData>()
let lastFund: TvData['fund'] = null

export async function fetchCategories(home: Tournament): Promise<CategoryDetail[]> {
  const settled = await Promise.allSettled(home.categories.map(async (c) => parseCategory(await getHtml(`${SOURCE_BASE}/t/${home.id}/c/${c.id}`), c.id)))
  return settled.flatMap((r, i) => {
    const id = home.categories[i].id
    if (r.status === 'fulfilled' && r.value.name) {
      lastCategory.set(id, r.value)
      return [r.value]
    }
    console.warn(`[tv] category ${id} failed:`, r.status === 'rejected' ? String(r.reason) : 'empty page')
    const prev = lastCategory.get(id)
    return prev ? [prev] : []
  })
}

/** Everything the TV display needs, in the TvData contract. */
export async function fetchTvData(id?: string): Promise<TvData> {
  const tid = resolveId(id)
  try {
    // The fund is independent of the scores: fetch in parallel, and never let it fail the response.
    const fundP = fetchFund().then(
      (f) => (lastFund = f),
      (err) => {
        console.warn('[tv] fund failed:', err instanceof Error ? err.message : err)
        return lastFund
      },
    )
    const home = await fetchTournament(tid)
    const data = { ...buildTvData(home, await fetchCategories(home)), fund: await fundP }
    lastTv.set(tid, data)
    return data
  } catch (err) {
    const prev = lastTv.get(tid)
    if (!prev) throw err
    console.warn('[tv] serving last good data:', err instanceof Error ? err.message : err)
    return prev
  }
}
