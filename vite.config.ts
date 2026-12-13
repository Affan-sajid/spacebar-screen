import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Serves /api/* during `npm run dev`, using the same code as the Vercel functions. */
function devApi(): Plugin {
  const routes: Record<string, string> = { '/api/tv': 'fetchTvData', '/api/tournament': 'fetchTournament' }
  return {
    name: 'dev-api',
    configureServer(server) {
      for (const [path, fn] of Object.entries(routes)) {
        server.middlewares.use(path, async (req, res) => {
          res.setHeader('Content-Type', 'application/json')
          try {
            const mod = await server.ssrLoadModule('/server/fetchTournament.ts')
            const id = new URL(req.url ?? '', 'http://x').searchParams.get('id') ?? undefined
            res.end(JSON.stringify(await mod[fn](id)))
          } catch (err) {
            res.statusCode = 502
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Upstream error' }))
          }
        })
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), devApi()],
  // Venue TVs run old built-in browsers (often Chromium 70–90): lower JS syntax and CSS
  // (e.g. `??`, `?.`, `inset`, flex `gap` fallbacks where possible) for them.
  build: {
    target: ['es2019', 'chrome70', 'safari12', 'firefox68'],
    cssTarget: ['chrome70', 'safari12', 'firefox68'],
  },
})
