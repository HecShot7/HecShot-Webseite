// Serves the production build and runs every end-to-end flow against it.
// Usage: npm run build && npm run test:e2e:all
import { spawn, spawnSync } from 'node:child_process'

const PORT = 4173
const flows = ['e2e-demo', 'e2e-shop', 'e2e-board', 'e2e-settings', 'e2e-achievements', 'e2e-story']
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
const stop = () => server.kill('SIGTERM')
process.on('exit', stop)

for (let i = 0; ; i++) {
  try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break } catch { /* not up yet */ }
  if (i > 120) { console.error('preview server did not start'); process.exit(1) }
  await new Promise((r) => setTimeout(r, 500))
}

let failed = 0
for (const f of flows) {
  console.log(`\n=== ${f}`)
  const r = spawnSync('node', [`scripts/${f}.mjs`, `http://localhost:${PORT}/`], { stdio: 'inherit' })
  if (r.status !== 0) failed++
}
stop()
if (failed) { console.error(`\n✗ ${failed} flow(s) failed`); process.exit(1) }
console.log('\n✓ all e2e flows passed')
