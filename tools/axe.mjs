// Accessibility check: runs axe-core (WCAG 2.2 A/AA + best practice) on each URL at 375 and 1440 over CDP.
// usage: node tools/axe.mjs <url> [url…]   (needs: npm i --no-save axe-core). Exit code 1 if any violation.
import { spawn } from 'node:child_process'; import { readFileSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)); const root = join(here, '..');
const AXE = readFileSync(join(root, 'node_modules/axe-core/axe.min.js'), 'utf8');
const CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9800 + Math.floor(Math.random()*100);
const ch = spawn(CH, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'axe-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms)); let target;
for (let i = 0; i < 200; i++) { try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); if (target) break; } catch {} await sleep(150); }
const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = {}; const waiters = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) { pend[m.id](m.result); delete pend[m.id]; } else if (m.method) waiters.filter(w => w.m === m.method).forEach(w => w.r(m.params)); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const once = m => new Promise(r => waiters.push({ m, r }));
await send('Page.enable');
let total = 0;
for (const url of process.argv.slice(2)) for (const w of [375, 1440]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 768 });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const l = once('Page.loadEventFired'); await send('Page.navigate', { url }); await l; await sleep(300);
  await send('Runtime.evaluate', { expression: AXE });
  const { result } = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression:
    `axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice'] } }).then(r => r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0,4).map(n => n.target.join(' ') + ' :: ' + (n.failureSummary||'').split('\\n')[1]) })))` });
  const v = result.value || [{ id: 'ERROR', nodes: [JSON.stringify(result)] }];
  total += v.length;
  console.log(`${url} @${w}: ${v.length ? v.length + ' violation(s)' : 'clean'}`);
  for (const x of v) { console.log(`  [${x.impact}] ${x.id}: ${x.help}`); x.nodes.forEach(n => console.log('     - ' + n)); }
}
console.log(total ? `${total} violation group(s)` : 'axe: no violations'); ws.close(); ch.kill(); process.exit(total ? 1 : 0);
