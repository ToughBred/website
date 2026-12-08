// Dependency-free screenshots via Chrome DevTools Protocol.
// usage: node shot.mjs <url> <width> <out.png> [js-to-run-before-capture] [viewport]
// e.g. node tools/shot.mjs http://localhost:1313/ 375 menu.png "document.querySelector('.nav__toggle').click()" viewport
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path';
const [url, width, out, js, mode] = process.argv.slice(2);
const CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9300 + Math.floor(Math.random()*500);
const prof = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'cdp-'));
const ch = spawn(CH, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let target;
for (let i = 0; i < 200; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); target = l.find(t => t.type === 'page'); if (target) break; } catch {} await sleep(150); }
const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = {}; const waiters = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) { pend[m.id](m.result); delete pend[m.id]; } else if (m.method) waiters.filter(w => w.m === m.method).forEach(w => w.r(m.params)); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const once = m => new Promise(r => waiters.push({ m, r }));
const w = +width;
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 768 });
const loaded = once('Page.loadEventFired'); await send('Page.navigate', { url }); await loaded; await sleep(700);
// scroll through so scroll-driven reveals settle
const { result: { value: H } } = await send('Runtime.evaluate', { expression: 'document.documentElement.scrollHeight', returnByValue: true });
for (let y = 0; y <= H; y += 600) { await send('Runtime.evaluate', { expression: `scrollTo(0,${y})` }); await sleep(40); }
await send('Runtime.evaluate', { expression: 'scrollTo(0,0)' }); await sleep(200);
const { result: { value: sw } } = await send('Runtime.evaluate', { expression: 'document.documentElement.scrollWidth', returnByValue: true });
if (js && js.startsWith('TAB:')) { // press Tab n times, then scroll focused element into view
  for (let i = 0; i < +js.slice(4); i++) { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await sleep(30); }
  await send('Runtime.evaluate', { expression: "document.activeElement.scrollIntoView({block:'center'})" }); await sleep(400);
} else if (js) { await send('Runtime.evaluate', { expression: js, awaitPromise: true }); await sleep(400); }
if (mode !== 'viewport') { await send('Emulation.setDeviceMetricsOverride', { width: w, height: H, deviceScaleFactor: 1, mobile: w < 768 }); await sleep(300); }
const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: mode !== 'viewport' });
writeFileSync(out, Buffer.from(data, 'base64'));
console.log(out, `h=${H}`, sw > w ? `OVERFLOW scrollWidth=${sw}` : 'no-overflow');
ws.close(); ch.kill();
