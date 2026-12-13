import type { VercelRequest, VercelResponse } from '@vercel/node'
import { fetchTournament } from '../server/fetchTournament.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const id = typeof req.query.id === 'string' ? req.query.id : undefined
  try {
    const data = await fetchTournament(id)
    // Edge-cache briefly so many TVs share one upstream fetch.
    res.setHeader('Cache-Control', 's-maxage=3, stale-while-revalidate=10')
    res.status(200).json(data)
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Upstream error' })
  }
}
