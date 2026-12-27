// Finds Chrome and starts it headless with graphics that work on this machine. Shared by cdp.js, record.js and balance.js.
// CHROME sets the browser's path. ANGLE sets the graphics backend, for example gl-egl, vulkan or swiftshader.
const { spawn } = require('child_process'); const fs = require('fs'); const os = require('os'); const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const list = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  for (const d of (process.env.PATH || '').split(path.delimiter)) for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) list.push(path.join(d, n));
  const pw = path.join(os.homedir(), '.cache/ms-playwright');
  if (fs.existsSync(pw)) for (const d of fs.readdirSync(pw).sort().reverse()) list.push(path.join(pw, d, 'chrome-linux64/chrome'), path.join(pw, d, 'chrome-headless-shell-linux64/chrome-headless-shell'));
  return list.find(f => fs.existsSync(f));
}

function hasGPU() {
  try { return fs.readdirSync('/dev/dri').some(f => { if (!f.startsWith('renderD')) return false; try { fs.accessSync('/dev/dri/' + f, fs.constants.R_OK | fs.constants.W_OK); return true; } catch (e) { return false; } }); } catch (e) { return false; }
}
function graphics() {
  const angle = process.env.ANGLE || (process.platform === 'darwin' ? 'metal' : hasGPU() ? 'gl-egl' : 'swiftshader');
  if (angle === 'swiftshader') return ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  return ['--use-angle=' + angle, '--enable-gpu', '--ignore-gpu-blocklist'].concat(angle === 'vulkan' ? ['--enable-features=Vulkan'] : []);
}

// Every tool ends through quit(), also when it fails or is interrupted, so no browser or profile is left behind.
const open = new Set();
async function quit(code = 0) { await Promise.all([...open].map(close => close())); process.exit(code); }
function fail(e) { console.error(e.message); return quit(1); }
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => quit(130));

// Starts Chrome with its own profile. Returns { port, close }; close() also deletes the profile.
async function launch(flags = []) {
  const bin = findChrome(); if (!bin) throw new Error('Chrome not found. Set CHROME to its path.');
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'cinderwatch-chrome-')), pf = path.join(prof, 'DevToolsActivePort');
  const proc = spawn(bin, ['--headless=new', ...graphics(), ...flags, '--remote-debugging-port=0', '--user-data-dir=' + prof, '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let dead = null; proc.on('error', e => { dead = e; }); proc.on('exit', c => { dead = dead || new Error('Chrome exited with code ' + c); });
  const close = async () => { open.delete(close); proc.kill(); for (let i = 0; i < 30 && !dead; i++) await sleep(100); try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { } };
  open.add(close);
  let port = 0;
  for (let i = 0; i < 150 && !port && !dead; i++) { await sleep(100); if (fs.existsSync(pf)) port = +fs.readFileSync(pf, 'utf8').split('\n')[0]; }
  if (!port) { const why = dead; await close(); throw why || new Error('Chrome did not open its debugging port'); }
  return { port, close };
}

// Opens a debugging connection to the browser's first page.
async function connect(port) {
  for (let i = 0; i < 50; i++) {
    const pg = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).find(t => t.type === 'page');
    if (pg) { const ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('cannot reach the page')); }); return ws; }
    await sleep(100);
  }
  throw new Error('Chrome opened no page');
}

module.exports = { launch, connect, sleep, quit, fail };
