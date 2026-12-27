// Plays the game with the AI commander at full speed, without drawing, and reports how hard each battlefield was.
// Usage: node tools/balance.js [--seeds=12] [--first=1] [--levels=8] [--jobs=8] [--page=index.html] [--set=name:value,...] [--json=out.json]
const { spawn } = require('child_process'); const fs = require('fs'); const os = require('os'); const path = require('path');
const ROOT = path.dirname(__dirname);
const USAGE = 'usage: node tools/balance.js [--seeds=12] [--first=1] [--levels=8] [--jobs=8] [--page=index.html] [--set=name:value,...] [--json=out.json]';
const opt = { seeds: 12, first: 1, levels: 8, jobs: Math.max(1, Math.min(8, os.cpus().length >> 1)), page: path.join(ROOT, 'index.html'), set: '', json: '' };
for (const a of process.argv.slice(2)) {
  const m = /^--(\w+)=(.*)$/.exec(a);
  if (!m || !(m[1] in opt)) { console.error(USAGE); process.exit(2); }
  opt[m[1]] = typeof opt[m[1]] === 'number' ? +m[2] : m[2];
}
for (const k of ['seeds', 'first', 'levels', 'jobs']) if (!Number.isInteger(opt[k]) || opt[k] < 1) { console.error('--' + k + ' must be a whole number of at least 1\n' + USAGE); process.exit(2); }
const tune = {};
for (const p of opt.set.split(',').filter(Boolean)) { const [k, v] = p.split(':'); if (!k || v === undefined || !isFinite(+v)) { console.error('bad --set entry: ' + p); process.exit(2); } tune[k] = +v; }

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const list = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  for (const d of (process.env.PATH || '').split(path.delimiter)) for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) list.push(path.join(d, n));
  const pw = path.join(os.homedir(), '.cache/ms-playwright');
  if (fs.existsSync(pw)) for (const d of fs.readdirSync(pw).sort().reverse()) list.push(path.join(pw, d, 'chrome-headless-shell-linux64/chrome-headless-shell'), path.join(pw, d, 'chrome-linux64/chrome'));
  return list.find(f => fs.existsSync(f));
}
const CHROME = findChrome();
if (!CHROME) { console.error('Chrome not found. Set CHROME to its path.'); process.exit(2); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Runs inside the page: one run from battlefield 1 until a defeat or until `levels` battlefields are held.
function play(levels, tune) {
  const cw = window.__cw, G = cw.G, out = [];
  for (const k in tune) { if (!cw.TUNE || !(k in cw.TUNE)) throw new Error('this build has no tunable named ' + k); cw.TUNE[k] = tune[k]; }
  let phase = G.phase, k = G.k, b = null, steps = 0;
  const open = () => { b = { level: G.level + 1, land: G.B.bio.name, press: [], peak: 0, steps: 0, full: 0, fullGold: 0 }; };
  open();
  while (out.length < levels && steps < 30 * 60 * 12 * levels) {
    cw.step(1 / 30); steps++;
    if (phase !== 'play' && G.phase === 'play') { open(); k = 0; }
    if (G.phase === 'play') {
      b.steps++; b.peak = Math.max(b.peak, G.mons.length);
      if (G.k !== k) { k = G.k; b.press.push(+G.press.toFixed(3)); }
      if (G.B.pads.every(p => p.tower && p.tower.lvl >= 2)) { if (!b.full) b.fullWave = G.k; b.full++; }
    }
    if (phase === 'play' && G.phase !== 'play') {
      b.held = G.phase === 'clear'; b.wave = G.k; b.lives = Math.max(0, G.lives); b.leaks = G.leaks; b.gold = Math.round(G.gold);
      b.minutes = +(b.steps / 1800).toFixed(2); out.push(b);
      if (!b.held) break;
    }
    phase = G.phase;
  }
  return out;
}

async function worker(seeds, results) {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'cinderwatch-balance-'));
  const mac = process.platform === 'darwin';
  const chrome = spawn(CHROME, ['--headless=new', '--use-angle=' + (mac ? 'metal' : 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let dead = null; chrome.on('error', e => { dead = e; }); chrome.on('exit', c => { dead = dead || new Error('Chrome exited with code ' + c); });
  try {
    let port = 0; const pf = path.join(prof, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !port; i++) { if (dead) throw dead; await sleep(100); if (fs.existsSync(pf)) port = +fs.readFileSync(pf, 'utf8').split('\n')[0]; }
    if (!port) throw new Error('Chrome did not open its debugging port');
    while (seeds.length) {
      const seed = seeds.shift();
      const tab = await (await fetch('http://127.0.0.1:' + port + '/json/new?about:blank', { method: 'PUT' })).json();
      const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('cannot reach the page')); });
      let id = 0; const pend = new Map();
      ws.onmessage = ev => { const m = JSON.parse(ev.data); if (pend.has(m.id)) { pend.get(m.id).ok(m); pend.delete(m.id); } };
      ws.onclose = () => { for (const p of pend.values()) p.no(new Error('the page closed during seed ' + seed)); };
      const send = (method, params = {}) => new Promise((ok, no) => { const i = ++id; pend.set(i, { ok, no }); ws.send(JSON.stringify({ id: i, method, params })); });
      const run = async expression => { const r = (await send('Runtime.evaluate', { expression, returnByValue: true })).result; if (r.exceptionDetails) throw new Error('seed ' + seed + ': ' + (r.exceptionDetails.exception.description || r.exceptionDetails.text)); return r.result.value; };
      await send('Page.navigate', { url: 'file://' + path.resolve(opt.page) + '#seed=' + seed + '&manual=1&noscale=1' });
      let ready = false; for (let i = 0; i < 300 && !ready; i++) { await sleep(100); ready = await run('!!window.__cw'); }
      if (!ready) throw new Error('the game did not start for seed ' + seed);
      const battles = await run('(' + play + ')(' + opt.levels + ',' + JSON.stringify(tune) + ')');
      results.push({ seed, battles }); const l = battles[battles.length - 1];
      console.error('seed ' + seed + ': ' + (l.held ? 'held all ' + battles.length : 'fell on battlefield ' + l.level + ', wave ' + l.wave));
      await fetch('http://127.0.0.1:' + port + '/json/close/' + tab.id); ws.close();
    }
  } finally { chrome.kill(); await sleep(300); fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

(async () => {
  const seeds = Array.from({ length: opt.seeds }, (_, i) => opt.first + i), results = [], t0 = Date.now();
  await Promise.all(Array.from({ length: Math.min(opt.jobs, opt.seeds) }, () => worker(seeds, results)));
  results.sort((a, b) => a.seed - b.seed);
  const avg = (l, f) => l.reduce((a, b) => a + f(b), 0) / l.length, rows = [];
  for (let n = 1; n <= opt.levels; n++) {
    const l = results.map(r => r.battles[n - 1]).filter(Boolean); if (!l.length) break;
    const held = l.filter(b => b.held);
    rows.push({ battlefield: n, runs: l.length, fell: l.length - held.length, 'leaks': +avg(l, b => b.leaks).toFixed(1), 'lives left': +avg(l, b => b.lives).toFixed(1), clean: l.filter(b => b.leaks === 0).length, 'press last wave': +avg(l, b => b.press[b.press.length - 1]).toFixed(2), 'press max': Math.max(...l.flatMap(b => b.press)), 'gold unspent': held.length ? Math.round(avg(held, b => b.gold)) : '-', 'all pads maxed': l.filter(b => b.full).length, 'peak monsters': Math.max(...l.map(b => b.peak)), minutes: +avg(l, b => b.minutes).toFixed(1) });
  }
  console.table(rows);
  const falls = results.map(r => r.battles[r.battles.length - 1]).filter(b => !b.held).length;
  console.log(falls + ' of ' + results.length + ' runs fell within ' + opt.levels + ' battlefields (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify({ page: path.resolve(opt.page), tune, levels: opt.levels, results }, null, 1));
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
