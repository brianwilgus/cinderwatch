// Checks a build: index.html must match src/, and the game must play and draw in every land without errors.
// Usage: node tools/check.js [page.html]    (with a page, checks that file and skips the comparison with src/)
const { spawnSync } = require('child_process');
const os = require('os');
const path = require('path');
const { launch, connect, sleep, quit, fail } = require('./chrome');
const ROOT = path.dirname(__dirname);
const PAGE = path.resolve(process.argv[2] || path.join(ROOT, 'index.html'));
const LANDS = ['ashen', 'frost', 'fen', 'ember', 'dunes'];
const LIMIT = 10 * 60 * 1000;

// Runs inside the page. Plays one battlefield with the AI commander, then lets it crumble and the next one rise.
// Most steps are not drawn, because drawing without a graphics card is slow.
function play(ending) {
  const { G, MON, tick, setPhase, spawnMonster } = window.__cw;
  const gl = document.getElementById('gl');
  const small = document.createElement('canvas');
  small.width = 64;
  small.height = 36;
  const ctx = small.getContext('2d', { willReadFrequently: true });
  const board = G.B;
  let frames = 0;
  let steps = 0;
  const paths = new Set();

  // Draws a frame. During play it must be a picture, not one flat colour. Between battlefields the screen may go dark.
  const draw = () => {
    tick(1 / 30, true);
    steps++;
    frames++;
    ctx.drawImage(gl, 0, 0, 64, 36);
    const px = ctx.getImageData(0, 0, 64, 36).data;
    let lo = 255;
    let hi = 0;
    for (let i = 0; i < px.length; i += 4) {
      const v = (px[i] + px[i + 1] + px[i + 2]) / 3;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    if (G.phase === 'play' && hi - lo < 20) throw new Error('the picture is blank during ' + G.phase + ', wave ' + G.k);
  };
  const run = seconds => {
    for (let i = 0; i < seconds * 30; i++) {
      tick(1 / 30, false);
      steps++;
      for (const t of G.towers) if (t.path) paths.add(t.path);
    }
    for (const m of G.mons)
      if (!Number.isFinite(m.x + m.y + m.z + m.hp))
        throw new Error(m.type + ' has a position or health that is not a number');
    if (!Number.isFinite(G.gold + G.lives + G.press + G.edge)) throw new Error('gold, lives or difficulty is not a number');
  };

  // Sound can only start after an input event.
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
  draw();

  // Enough gold for the AI commander to buy every kind of upgrade.
  G.gold = 30000;
  // Every kind of monster at once, so that each model, animation and death is used.
  // The extra lives keep them from ending the battle.
  G.lives = 1000;
  Object.keys(MON).forEach((type, i) => spawnMonster(type, { s: 4 + i }));
  for (let i = 0; i < 4; i++) {
    run(2);
    draw();
  }

  // Three more minutes of waves, or less if the battlefield ends first.
  for (let i = 0; i < 12 && G.phase === 'play'; i++) {
    run(15);
    draw();
  }

  if (!paths.size) throw new Error('the AI commander bought no final upgrade');
  if (G.phase === 'play') setPhase(ending);
  const seen = new Set([G.phase]);
  for (let i = 0; i < 60 && !(G.phase === 'play' && G.B !== board); i++) {
    run(1);
    if (i % 3 === 0) draw();
    seen.add(G.phase);
  }
  if (G.phase !== 'play' || G.B === board) throw new Error('no new battlefield after ' + [...seen].join(', '));
  run(5);
  draw();
  return frames + ' frames drawn, ' + Math.round(steps / 30) + ' s of play, final upgrades: ' + [...paths].join(' ');
}

// Opens the game, runs `test`, and throws if that fails or if the page reports any problem.
async function visit(flags, test) {
  const chrome = await launch(['--window-size=640,360', '--autoplay-policy=no-user-gesture-required']);
  try {
    const ws = await connect(chrome.port);
    const pending = new Map();
    const problems = new Set();
    let id = 0;
    ws.onmessage = ev => {
      const { id: reply, method, params, result, error } = JSON.parse(ev.data);
      if (pending.has(reply)) {
        const { ok, no } = pending.get(reply);
        pending.delete(reply);
        if (error) no(new Error(error.message));
        else ok(result);
      } else if (method === 'Runtime.exceptionThrown') {
        const d = params.exceptionDetails;
        problems.add((d.exception && d.exception.description) || d.text);
      } else if (method === 'Runtime.consoleAPICalled' && /^(error|warning|assert)$/.test(params.type)) {
        problems.add('console ' + params.type + ': ' + params.args.map(a => a.value ?? a.description).join(' '));
      } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
        problems.add(params.entry.text);
      } else if (method === 'Network.requestWillBeSent' && !/^(file|data|blob):/.test(params.request.url)) {
        problems.add('the game asked the network for ' + params.request.url);
      }
    };
    ws.onclose = () => {
      for (const { no } of pending.values()) no(new Error('the page crashed or closed'));
    };
    const send = (method, params = {}) =>
      new Promise((ok, no) => {
        pending.set(++id, { ok, no });
        ws.send(JSON.stringify({ id, method, params }));
      });
    const run = async expression => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description || r.exceptionDetails.text);
      return r.result.value;
    };
    for (const domain of ['Runtime', 'Log', 'Network', 'Page']) await send(domain + '.enable');
    await send('Page.navigate', { url: 'file://' + PAGE + '#' + flags });

    let done = '';
    try {
      let ready = false;
      for (let i = 0; i < 600 && !ready && !problems.size; i++) {
        await sleep(100);
        ready = await run('!!window.__cw');
      }
      if (!ready) throw new Error('the game did not start');
      done = await test(run);
    } catch (e) {
      problems.add(e.message);
    }
    // Messages from the last frame can arrive a little later.
    await sleep(200);
    if (problems.size) throw new Error([...problems].map(p => p.slice(0, 1500)).join('\n'));
    return done;
  } finally {
    await chrome.close();
  }
}

// The normal game loop, which the other checks replace with their own steps.
async function live(run) {
  const from = await run('__cw.G.t');
  for (let i = 0; i < 600; i++) {
    await sleep(100);
    if ((await run('__cw.G.t')) - from > 0.5) return 'the clock runs';
  }
  throw new Error('the game loop is not running');
}

(async () => {
  setTimeout(() => fail(new Error('gave up after ' + LIMIT / 60000 + ' minutes')), LIMIT).unref();
  let failed = 0;
  if (!process.argv[2]) {
    const r = spawnSync('python3', [path.join(__dirname, 'build.py'), '--check'], { encoding: 'utf8' });
    const why = r.error ? r.error.message : r.stderr.trim();
    if (r.status === 0) console.log('ok    build: ' + r.stdout.trim());
    else {
      failed++;
      console.log('FAIL  build: ' + why);
    }
  }

  const jobs = LANDS.map((land, i) => {
    const ending = i % 2 ? 'defeat' : 'clear';
    const flags = 'seed=' + (i + 1) + '&biome=' + land + '&manual=1&noscale=1';
    return { name: land, flags, test: run => run('(' + play + ')("' + ending + '")') };
  });
  jobs.push({ name: 'game loop', flags: 'seed=1', test: live });
  const worker = async () => {
    for (let job; (job = jobs.shift()); ) {
      const t0 = Date.now();
      try {
        const done = await visit(job.flags, job.test);
        console.log('ok    ' + job.name + ': ' + done + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
      } catch (e) {
        failed++;
        console.log('FAIL  ' + job.name + ': ' + e.message.replace(/\n/g, '\n      '));
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(6, os.availableParallelism() >> 1)) }, worker));
  console.log(failed ? failed + ' failed' : 'All checks passed');
  await quit(failed ? 1 : 0);
})().catch(fail);
