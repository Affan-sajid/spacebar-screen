import { useTournament } from './lib/useTournament'

// TODO(design): replace this placeholder with the TV layout once the design lands.
// All data is available from `useTournament()` — see src/lib/types.ts for the shape.
export default function App() {
  const tournamentId = new URLSearchParams(location.search).get('t') ?? undefined
  const { data, error, loading, lastUpdated } = useTournament(tournamentId)

  if (loading && !data) return <p>Loading…</p>
  if (!data) return <p>Could not load tournament: {error}</p>

  return (
    <main>
      <h1>{data.name}</h1>
      <p>
        {data.venue} · {data.dates}
      </p>
      <p>
        {error ? `Connection issue (${error}) — showing last data` : 'Live'} · updated {lastUpdated?.toLocaleTimeString()}
      </p>
      <ul>
        <li>On court: {data.onCourt.length}</li>
        <li>Scheduled slots: {data.schedule.length}</li>
        <li>Results: {data.results.length}</li>
        <li>
          Played: {data.stats.played} / {data.stats.totalToFinal}
        </li>
      </ul>
      <details>
        <summary>Raw data</summary>
        <pre>{JSON.stringify(data, null, 2)}</pre>
      </details>
    </main>
  )
}
