import { parseTournament } from './parse.js'
import type { Tournament } from './types.js'

export const DEFAULT_TOURNAMENT_ID = 'cmxewq6uz0000jv083t7kyyql'
const SOURCE_BASE = process.env.SOURCE_BASE_URL ?? 'https://badminton-bice.vercel.app'

export async function fetchTournament(id = process.env.TOURNAMENT_ID ?? DEFAULT_TOURNAMENT_ID): Promise<Tournament> {
  if (!/^[a-z0-9]+$/i.test(id)) throw new Error('Invalid tournament id')
  const url = `${SOURCE_BASE}/t/${id}`
  const res = await fetch(url, { headers: { 'user-agent': 'spacebar-tv/1.0' }, cache: 'no-store', signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`Source returned ${res.status}`)
  return parseTournament(await res.text(), id, url)
}
