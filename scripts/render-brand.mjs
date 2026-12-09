// Renders the PNG icons and the social preview from their SVG/HTML sources, using a local
// Chrome over the DevTools protocol (no dependencies). Run after changing anything in brand/:
//
//   pnpm brand                       # uses Google Chrome in its usual place
//   CHROME=/path/to/chrome pnpm brand
//
// Writes public/icons/{apple-touch-icon,icon-192,icon-512}.png and public/og.png.
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const chrome =
  process.env.CHROME ??
  {
    darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    win32: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  }[process.platform] ??
  'google-chrome'

const port = 9400 + Math.floor(Math.random() * 500)
const profile = mkdtempSync(path.join(tmpdir(), 'rummage-brand-'))
const proc = spawn(chrome, ['--headless=new', '--mute-audio', '--allow-file-access-from-files', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

try {
  let target
  for (let i = 0; i < 50 && !target; i++) {
    try {
      target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
    } catch {
      await sleep(200)
    }
  }
  if (!target) throw new Error(`Could not start Chrome at ${chrome}. Set CHROME to its path.`)
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.id) pending.get(m.id)?.(m.result)
  }
  const send = (method, params = {}) => new Promise((r) => (pending.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))

  async function render(url, width, height, out) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await send('Page.navigate', { url })
    await sleep(1200) // fonts and the waveform script
    const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 1 } })
    writeFileSync(path.join(root, out), Buffer.from(data, 'base64'))
    console.log('wrote', out)
  }

  const icon = readFileSync(path.join(root, 'public/icons/icon.svg'), 'utf8')
  for (const [size, out] of [
    [180, 'public/icons/apple-touch-icon.png'],
    [192, 'public/icons/icon-192.png'],
    [512, 'public/icons/icon-512.png'],
  ]) {
    const html = `<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${icon}`
    await render('data:text/html,' + encodeURIComponent(html), size, size, out)
  }

  // og.html pulls in the mark and the Geist font at render time, so it never goes stale.
  const mark = readFileSync(path.join(root, 'brand/mark.svg'), 'utf8').replace(/^<svg[^>]*>|<\/svg>\s*$/g, '')
  const font = path.join(root, 'node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2')
  const og = readFileSync(path.join(root, 'brand/og.html'), 'utf8').replaceAll('{{MARK}}', mark).replaceAll('{{FONT}}', 'file://' + font)
  const tmp = path.join(profile, 'og.html')
  writeFileSync(tmp, og)
  await render('file://' + tmp, 1200, 630, 'public/og.png')
  ws.close()
} finally {
  proc.kill()
  await sleep(300)
  rmSync(profile, { recursive: true, force: true })
}
