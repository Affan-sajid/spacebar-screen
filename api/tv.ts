import type { VercelRequest, VercelResponse } from '@vercel/node'
import { fetchTvData } from '../server/fetchTournament.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const id = typeof req.query.id === 'string' ? req.query.id : undefined
  try {
    const data = await fetchTvData(id)
    // Short CDN cache so several screens share one upstream scrape.
    res.setHeader('Cache-Control', 's-maxage=5, stale-while-revalidate=20')
    res.status(200).json(data)
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Upstream error' })
  }
}
