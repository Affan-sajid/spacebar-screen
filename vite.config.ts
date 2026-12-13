import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Serves /api/tournament during `npm run dev`, using the same code as the Vercel function. */
function devApi(): Plugin {
  return {
    name: 'dev-api',
    configureServer(server) {
      server.middlewares.use('/api/tournament', async (req, res) => {
        try {
          const { fetchTournament } = await server.ssrLoadModule('/server/fetchTournament.ts')
          const id = new URL(req.url ?? '', 'http://x').searchParams.get('id') ?? undefined
          const data = await fetchTournament(id)
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(data))
        } catch (err) {
          res.statusCode = 502
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Upstream error' }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), devApi()],
})
