import summarize from '../../../tools/report.cjs'
import { execFileSync } from 'node:child_process'
import { setTimeout as pause } from 'node:timers/promises'

const [mode, arg] = process.argv.slice(2)
const container = 'iwy004-dispatch'
async function request(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(2000) })
  return { status: response.status, body: await response.json() }
}
function inside(path) {
  const script = `const r = await fetch("http://127.0.0.1:8080${path}", {signal: AbortSignal.timeout(2000)})
    console.log(JSON.stringify({status: r.status, body: await r.json()}))`
  return JSON.parse(execFileSync('docker', ['exec', container, 'node', '--input-type=module', '-e', script],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 6000 }))
}
async function ready(probe) {
  for (let i = 0; i < 20; i++) {
    try { return await probe() } catch (err) {
      if (i === 19) throw err
      await pause(250)
    }
  }
}
if (mode === 'learn') {
  const visit = () => request('http://127.0.0.1:18414/')
  const first = await ready(visit)
  const next = await visit()
  if (first.status !== 200 || first.body.team !== arg || !first.body.note ||
      next.body.count !== first.body.count + 1) throw Error('Check the notice and visit counter')
  console.log('[PASS] Two visits return a notice and advance the count', next.body)
  process.exit(0)
}

const selected = arg || 'all'
if (!['all', 'access', 'site', 'schedule'].includes(selected)) throw Error('Use TEST=access, site or schedule')
const health = await ready(() => inside('/health'))
if (health.status !== 200 || health.body.status !== 'ok') throw Error('Check dispatch startup with make logs')
console.log('[PASS] Dispatch is running inside the container')
const checks = [], failures = []
function check(name, title, pass, knownSymptom) {
  if (mode === 'ci') {
    if (pass || !knownSymptom) throw Error('Unexpected starting state for ' + name)
    console.log('[EXPECTED FAILURE]', title)
  } else {
    console.log(pass ? '[PASS]' : '[FAIL]', title)
    checks.push(name)
    if (!pass) failures.push(name)
  }
}
if (['all', 'access'].includes(selected)) {
  let result, unavailable = false
  try { result = await request('http://127.0.0.1:18404/health') }
  catch (error) {
    unavailable = ['ECONNREFUSED', 'ECONNRESET', 'UND_ERR_SOCKET', 'EPIPE'].includes(error.cause?.code)
    if (!unavailable) throw error
  }
  check('access', 'The host can reach dispatch', result?.status === 200 && result.body.status === 'ok', unavailable)
}
if (['all', 'site'].includes(selected)) {
  const { status, body } = inside('/site')
  check('site', 'The board identifies Riverside', status === 200 && body.depot === 'Riverside',
    status === 200 && typeof body.depot === 'string' && body.depot !== 'Riverside')
}
if (['all', 'schedule'].includes(selected)) {
  const { status, body } = inside('/departures')
  const routes = Array.isArray(body) && body.map(row => row.route + '@' + row.time).join(',')
  check('schedule', 'Both morning departures are listed', status === 200 && routes === 'R7@08:30,R9@09:15',
    status === 500 && body.error === 'schedule unavailable')
}
if (mode !== 'ci') summarize(checks, failures, ['access', 'site', 'schedule'])
