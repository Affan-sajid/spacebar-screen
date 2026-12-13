import { parseCategory, type CategoryDetail } from './category.js'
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

export async function fetchCategories(home: Tournament): Promise<CategoryDetail[]> {
  return Promise.all(home.categories.map(async (c) => parseCategory(await getHtml(`${SOURCE_BASE}/t/${home.id}/c/${c.id}`), c.id)))
}

/** Everything the TV display needs, in the TvData contract. */
export async function fetchTvData(id?: string): Promise<TvData> {
  const home = await fetchTournament(id)
  return buildTvData(home, await fetchCategories(home))
}
