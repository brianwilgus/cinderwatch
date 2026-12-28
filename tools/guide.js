// Builds docs/field-guide.md: tables and pictures of every tower, monster and boss, read from the game itself.
// Usage: node tools/guide.js [--text] [--only=name,...]
//   --text   rewrites the tables and keeps the pictures (enough after a change of values)
//   --only   retakes only these pictures, for example --only=rat,archer-3,archer-volley
const fs = require('fs');
const path = require('path');
const { launch, connect, sleep, quit, fail } = require('./chrome');
const ROOT = path.dirname(__dirname);
const PAGE = path.join(ROOT, 'index.html');
const DOC = path.join(ROOT, 'docs/field-guide.md');
const PICS = path.join(ROOT, 'docs/field-guide');
const BATTLEFIELDS = 8;
const WORKERS = 4;

// ---------------------------------------------------------------- inside the page

// The game's own data, as plain values.
function readData() {
  const { MON, TOWER, PATHS, ROSTER, BIOMES, TUNE, ROAD_HALF } = window.__cw;
  const lands = BIOMES.map(({ key, name, mobs, early, boss }) => ({ key, name, mobs, early, boss }));
  return { MON, TOWER, PATHS, ROSTER, TUNE, lands, road: ROAD_HALF };
}

// What the page's battlefield does to gold and to monsters, at normal strength and at the limit for clean play.
function readLevel() {
  const { G, buildWave, pressCap } = window.__cw;
  const health = (k, boss, press = 1) => {
    G.press = press;
    G.edge = 1;
    return buildWave(k, G.level).find(e => !!window.__cw.MON[e.type].boss === boss).hpMul;
  };
  return {
    gold: G.gold,
    bounty: G.bountyMul,
    damage: G.dmgMul,
    first: health(1, false),
    last: health(5, false),
    boss: health(5, true),
    lastMax: health(5, false, pressCap(G.level)),
    bossMax: health(5, true, pressCap(G.level)),
  };
}

// Sets up one monster or tower, points the camera at it, and returns a JPEG as a data address.
function shoot(o) {
  const { G, UI, CAM, R, MON, spawnMonster, build, tick } = window.__cw;
  const calm = () => {
    for (const m of G.mons) {
      m.hp = 0;
      m.dead = true;
    }
    G.queue = [];
    G.nextIn = 99;
    G.lives = G.maxLives;
  };
  const run = n => {
    for (let i = 0; i < n; i++) {
      G.nextIn = 99;
      tick(1 / 30, false);
    }
  };
  UI.setManual(true);
  calm();
  run(150);
  G.mons.length = 0;

  // The camera looks from one corner. `toward` is the direction from the ground to the camera.
  const toward = [Math.sin(CAM.yaw), Math.cos(CAM.yaw)];
  // Much of the battlefield is dark, so a torch's light shines on the subject from just outside the picture.
  // It belongs to a wisp too small to see, and moves along with the subject.
  const light = (on, far, strength) => {
    const torch = spawnMonster('wisp'),
      follow = (key, from, by) => Object.defineProperty(torch, key, { get: () => on[from] + by * far, set() {} });
    Object.assign(torch, { scale: 0.001, lI: 9.5 * far * far * strength, lCol: 0xffb074 });
    follow('lx', 'x', toward[0] * 0.75 + toward[1] * 0.6);
    follow('ly', 'y', 0.9);
    follow('lz', 'z', toward[1] * 0.75 - toward[0] * 0.6);
  };
  let x, y, z, tall;
  if (o.monster) {
    const def = MON[o.monster];
    // Walk one along the road in thought, and use the lit stretch where it would face the camera best.
    let best = null;
    const at = s => {
      const m = spawnMonster(o.monster === 'slimelet' ? 'slimelet' : 'rat', { s, lat: 0 });
      G.mons.pop();
      return m;
    };
    const end = G.B.pads.reduce((a, p) => Math.max(a, p.s), 0);
    for (let s = end * 0.45; s < end; s += 0.5) {
      const a = at(s),
        b = at(s + 0.4),
        l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
        face = ((b.x - a.x) * toward[0] + (b.z - a.z) * toward[1]) / l;
      if (!best || face > best.face) best = { face, s };
    }
    const m = spawnMonster(o.monster, { s: best.s, lat: 0 });
    m.vis = true;
    tall = Math.max(def.top, def.rad * 2.6);
    if (def.fly) {
      const g = at(best.s);
      Object.assign(m, { x: g.x, z: g.z, y: g.y + def.alt[0] });
    }
    light(m, Math.max(1.3, tall * 1.1), o.light || 1);
    run(o.wait || 14);
    // Wraiths fade in and out. Wait for a solid moment.
    for (let i = 0; i < 90 && m.eth; i++) run(1);
    if (def.ghost) run(8);
    [x, y, z] = [m.x, m.y + (def.fly ? 0 : def.top * 0.47), m.z];
  } else {
    const pad = G.B.pads[o.pad];
    build(o.pad, o.tower, o.level, o.path);
    calm();
    run(240);
    G.mons.length = 0;
    const t = pad.tower;
    [x, y, z] = [pad.x, t.y + o.mid, pad.z];
    tall = o.frame;
    // Show the footmen as well as their house.
    if (t.men.length) {
      const mean = key => t.men.reduce((a, f) => a + f[key], 0) / t.men.length;
      x = (x + mean('x')) / 2;
      z = (z + mean('z')) / 2;
    }
    if (o.light) light({ x, y: t.y, z }, 4, o.light);
    // Point a cannon toward the camera, so that its barrels show.
    for (let i = 0; i < 12; i++) {
      if (o.tower === 'bombard') t.gunYaw = CAM.yaw + o.turn;
      run(1);
    }
  }

  // Aim at the middle of the subject and zoom until it fills the picture.
  const w = 440,
    h = 360,
    frame = o.monster ? Math.max(0.85, tall * 1.45) : tall;
  const gl = document.getElementById('gl');
  const zoom = (CAM.base * h) / gl.height / frame;
  const aim = render => {
    window.__cw.lock = [x, z, zoom];
    CAM.y = y;
    tick(1 / 600, render);
  };
  aim(false);
  // Shadows are refreshed over several frames.
  for (let i = 0; i < 6; i++) aim(true);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(gl, (gl.width - w) / 2, (gl.height - h) / 2, w, h, 0, 0, w, h);
  return c.toDataURL('image/jpeg', 0.88);
}
// ---------------------------------------------------------------- browser

// Opens one browser and returns a function that loads the game with some flags and runs a function in it.
async function browser() {
  const chrome = await launch(['--window-size=1280,960', '--force-device-scale-factor=1']);
  const ws = await connect(chrome.port);
  const pending = new Map();
  let id = 0;
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (pending.has(m.id)) pending.get(m.id)(m);
    pending.delete(m.id);
  };
  const send = (method, params = {}) =>
    new Promise(ok => {
      pending.set(++id, ok);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const run = async expression => {
    const { result, error } = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (error) throw new Error(error.message);
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception.description);
    return result.result.value;
  };
  const visit = async (flags, fn, arg) => {
    // Changing only the part after # would not load the page again.
    await send('Page.navigate', { url: 'about:blank' });
    await send('Page.navigate', { url: 'file://' + PAGE + '#manual=1&noscale=1&nodof=1&' + flags });
    let ready = false;
    for (let i = 0; i < 300 && !ready; i++) {
      await sleep(50);
      ready = await run('!!(window.__cw && __cw.G.B)');
    }
    if (!ready) throw new Error('the game did not start with ' + flags);
    return run('(' + fn + ')(' + JSON.stringify(arg || {}) + ')');
  };
  return { visit, close: chrome.close };
}

// ---------------------------------------------------------------- pictures

// How to photograph each kind of tower: the pad to use, the height of the picture and of its middle, in game units.
const VIEWS = {
  archer: { pad: 7, frame: 7.2, mid: 2.3, light: 0.7 },
  bombard: { pad: 7, frame: 4.9, mid: 1.15, light: 0.7, turn: 0.7 },
  spire: { pad: 7, frame: 6.4, mid: 2.1, light: 0.7 },
  guard: { pad: 3, frame: 6.2, mid: 0.9, light: 0.7 },
};
// Bats are dark and show up best over snow.
const PLACES = { bat: { land: 'frost', light: 2.5 } };

// The land a monster is most at home in, or null if it is equally common everywhere.
function homeOf(type, lands) {
  const boss = lands.find(l => l.boss.includes(type));
  if (boss) return boss;
  const best = lands.reduce((a, l) => ((l.mobs[type] || 1) > (a.mobs[type] || 1) ? l : a));
  return (best.mobs[type] || 1) > 1 ? best : null;
}

// Every picture as [name, page flags, what to shoot].
function pictures({ MON, PATHS, TOWER, lands }) {
  const list = [];
  for (const tower in TOWER) {
    const add = (name, level, path) => list.push([name, 'seed=4&biome=ashen', { tower, level, path, ...VIEWS[tower] }]);
    TOWER[tower].cost.forEach((_, i) => add(tower + '-' + (i + 1), i));
    for (const p in PATHS[tower]) add(tower + '-' + p, TOWER[tower].cost.length - 1, p);
  }
  for (const monster in MON) {
    const place = PLACES[monster] || {};
    const land = place.land || (homeOf(monster, lands) || lands[0]).key;
    list.push([monster, 'seed=4&biome=' + land, { monster, light: place.light }]);
  }
  return list;
}

// ---------------------------------------------------------------- text

const num = (v, digits = 2) => String(+v.toFixed(digits));
const pct = v => Math.round(v * 100) + '%';
const times = v => '×' + v.toFixed(2);
const pic = (name, alt) => '<img src="field-guide/' + name + '.jpg" width="180" alt="' + alt + '">';
const table = (head, rows) =>
  [head, head.map(() => '---'), ...rows].map(r => '| ' + r.join(' | ') + ' |').join('\n') + '\n';
const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

const TOWER_TEXT = {
  archer: 'Fast flaming arrows that hit ground monsters and flyers. Armored monsters shrug many of them off.',
  bombard: 'Slow shells that burst and hurt everything close by. Ground targets only.',
  spire: 'Lightning that jumps from monster to monster and slows each one. Hits flyers too, and ignores armor.',
  guard: 'Footmen who stand on the road, block monsters and fight them. They cannot reach flyers.',
};

function towerSection(kind, { TOWER, PATHS }) {
  const base = TOWER[kind];
  const top = base.cost.length - 1;
  const steps = base.cost.map((cost, i) => ({ name: 'Level ' + (i + 1), pic: kind + '-' + (i + 1), cost, i, set: {} }));
  for (const p in PATHS[kind]) {
    const { name, cost, set } = PATHS[kind][p];
    steps.push({ name: '**' + name + '**', pic: kind + '-' + p, cost, i: top, set });
  }
  const spent = base.cost.reduce((a, b) => a + b, 0);
  const total = s =>
    s.i === top && Object.keys(s.set).length ? spent + s.cost : base.cost.slice(0, s.i + 1).reduce((a, b) => a + b, 0);
  const val = (s, key, other) => s.set[key] ?? (base[key] ? base[key][s.i] : other);

  const cols = [
    ['', s => pic(s.pic, base.name + ', ' + s.name.replace(/\*/g, ''))],
    ['Upgrade', s => s.name],
    ['Price', s => s.cost],
    ['Total spent', total],
    ['Range', s => num(val(s, 'range'))],
  ];
  if (kind === 'archer') {
    cols.push(['Archers', s => val(s, 'n')], ['Arrows per shot', s => val(s, 'shots', 1)]);
    cols.push(['Damage per arrow', s => val(s, 'dmg')], ['Seconds per shot', s => num(val(s, 'rate'))]);
    cols.push([
      'Damage per second',
      s => Math.round((val(s, 'n') * val(s, 'shots', 1) * val(s, 'dmg')) / val(s, 'rate')),
    ]);
  } else if (kind === 'bombard') {
    cols.push(['Damage', s => val(s, 'dmg')], ['Blast radius', s => num(val(s, 'splash'))]);
    cols.push(['Seconds per shot', s => num(val(s, 'rate'))]);
    cols.push(['Damage per second, each monster hit', s => Math.round(val(s, 'dmg') / val(s, 'rate'))]);
  } else if (kind === 'spire') {
    cols.push(['Damage to the first', s => val(s, 'dmg')], ['Monsters per bolt', s => val(s, 'jumps')]);
    cols.push(['Seconds per bolt', s => num(val(s, 'rate'))]);
    cols.push(['Slows by', s => pct(val(s, 'slow'))], ['Slows for', s => num(val(s, 'slowT')) + ' s']);
  } else {
    cols.push(
      ['Footmen', s => val(s, 'n')],
      ['Health each', s => val(s, 'hp')],
      ['Damage per hit', s => val(s, 'dmg')],
    );
    cols.push(
      ['Damage blocked', s => pct(1 - val(s, 'armor', 1))],
      ['Replaced after', s => num(val(s, 'rate')) + ' s'],
    );
  }
  const notes = {
    bombard: '\nIt cannot hit anything closer than ' + base.minRange + '.\n',
    spire: '\nEach jump does a little less damage than the one before.\n',
  };
  return (
    '### ' +
    base.name +
    '\n\n' +
    TOWER_TEXT[kind] +
    '\n\n' +
    table(
      cols.map(c => c[0]),
      steps.map(s => cols.map(c => c[1](s))),
    ) +
    (notes[kind] || '')
  );
}

// What makes a monster special, from its data.
function tricks(d, MON) {
  const out = [];
  const many = (n, type) => n + ' ' + MON[type].name.toLowerCase() + (n > 1 ? 's' : '');
  if (d.fly) out.push('Flies: only archers and spires reach it');
  if (d.slip) out.push('Slips past footmen');
  if (d.hop) out.push('Moves in hops');
  if (d.armor) out.push('Takes ' + pct(d.armor) + ' of arrow damage');
  if (d.slowRes) out.push('Slowed ' + pct(d.slowRes) + ' less');
  if (d.frenzy) out.push('Up to ' + pct(d.frenzy) + ' faster as it is hurt');
  if (d.regen) out.push('Heals ' + num(d.regen * 100, 1) + '% of its health a second when left alone');
  if (d.ghost)
    out.push(
      'Fades for ' +
        num(d.ghost[0]) +
        ' s, then is solid for ' +
        num(d.ghost[1]) +
        ' s. While faded, arrows and swords miss and the rest does half damage',
    );
  if (d.aura) out.push('Monsters near it walk ' + pct(d.aura[1]) + ' faster');
  if (d.explode)
    out.push(
      'Its keg blows up when it dies: ' + d.explode.dmg + ' damage to monsters nearby, and it hurts footmen too',
    );
  if (d.split) out.push('Bursts into ' + many(d.split[1], d.split[0]));
  if (d.summon)
    out.push(
      'Calls ' +
        many(d.summon.n, d.summon.type) +
        ' every ' +
        num(d.summon.every) +
        ' s' +
        (d.summon.max < 50 ? ', up to ' + d.summon.max + ' times' : ''),
    );
  if (d.stomp)
    out.push(
      'Stomps every ' +
        d.stomp.every +
        ' s and freezes towers within ' +
        num(d.stomp.r) +
        ' for ' +
        num(d.stomp.stun) +
        ' s',
    );
  if (d.enrage) out.push(pct(d.enrage[1] - 1) + ' faster below ' + pct(d.enrage[0]) + ' health');
  return out.length ? out.join('. ') + '.' : '–';
}

function monsterRows(data, levels, boss) {
  const { MON, ROSTER, lands } = data;
  const first = type => {
    if (!ROSTER[type]) return 'From a slime';
    const early = lands
      .filter(l => l.early[type] && l.early[type] < ROSTER[type][4])
      .map(l => l.early[type] + ' in ' + l.name);
    return ROSTER[type][4] + (early.length ? ' (' + early.join(', ') + ')' : '');
  };
  const where = type => {
    if (!ROSTER[type]) return 'With slimes';
    const [rare, common, never] = [m => m < 1 && m > 0, m => m > 1, m => m === 0].map(f =>
      lands.filter(l => l.mobs[type] !== undefined && f(l.mobs[type])).map(l => l.name),
    );
    if (!ROSTER[type][5]) return 'Only ' + list(common);
    const out = [];
    if (common.length) out.push('More in ' + list(common));
    if (rare.length) out.push('fewer in ' + list(rare));
    if (never.length) out.push('none in ' + list(never));
    const text = out.join('; ');
    return text ? text[0].toUpperCase() + text.slice(1) : 'Everywhere';
  };
  const hit = d => (d.dmg ? Math.round(d.dmg * levels[0].damage) : '–');
  const types = Object.keys(MON).filter(t => !!MON[t].boss === boss);
  if (!boss) {
    const order = t => (ROSTER[t] ? ROSTER[t][4] : ROSTER.slime[4] + 0.5);
    types.sort((a, b) => order(a) - order(b));
  }
  return types.map(t => {
    const d = MON[t];
    const row = [pic(t, d.name), '**' + d.name + '**', d.hp, num(d.spd), hit(d), d.dmg ? num(d.atkT) : '–'];
    if (!boss) return [...row, d.bounty, d.lives, first(t), where(t), tricks(d, MON)];
    const land = lands.find(l => l.boss.includes(t));
    return [
      ...row,
      land.name + (land.boss.indexOf(t) ? ', every second visit' : land.boss.length > 1 ? ', first visit' : ''),
      tricks(d, MON),
    ];
  });
}

function guide(data, levels) {
  const { MON, TOWER, TUNE } = data;
  const bosses = Object.values(MON).filter(d => d.boss);
  const levelRows = levels.map((l, i) => [
    i + 1,
    i * 5 + 1 + '–' + (i * 5 + 5),
    l.gold,
    times(l.bounty),
    times(l.damage / levels[0].damage),
    times(l.first),
    times(l.last) + ' to ' + times(l.lastMax),
    times(l.boss) + ' to ' + times(l.bossMax),
  ]);
  return `# Cinderwatch field guide

Every tower, monster and boss, with its numbers and a picture from the game.

<!-- Made by tools/guide.js from the game's own data. Do not edit by hand: run "node tools/guide.js" again. -->

[Towers](#towers) · [Monsters](#monsters) · [Bosses](#bosses) · [Battlefields](#battlefields) · [Back to the README](../README.md)

Distances are in game units; the road is about ${num(data.road * 2, 1)} wide. Speeds are units per second. The pictures were taken in the game with an extra torch nearby, because much of the battlefield is dark.

## Towers

A tower has three levels. After the third you choose one of two final upgrades, shown in bold, and the choice is permanent. Selling returns 60% of what you spent.

${Object.keys(TOWER)
  .map(k => towerSection(k, data))
  .join('\n')}
## Monsters

Health, damage and gold are for the first wave of battlefield 1; [Battlefields](#battlefields) shows how they grow. Damage is what one blow does to a footman. Lives are what you lose if the monster reaches the beacon. First wave counts from the start of a run, with five waves to a battlefield.

${table(['', 'Monster', 'Health', 'Speed', 'Damage', 'Seconds per blow', 'Gold', 'Lives', 'First wave', 'Where', 'Special'], monsterRows(data, levels, false))}
## Bosses

The fifth wave of every battlefield brings the boss of that land. Every boss pays ${bosses[0].bounty} gold on battlefield 1 and costs ${bosses[0].lives} lives if it gets through. Slowing works less than half as well on bosses.

${table(['', 'Boss', 'Health', 'Speed', 'Damage', 'Seconds per blow', 'Land', 'Special'], monsterRows(data, levels, true))}
## Battlefields

Each battlefield has five waves. The next one is in the next land, in this order: ${data.lands.map(l => l.name).join(', ')}, then around again. A run starts in a random land.

Multiply the figures above by these. Start gold is an amount, not a multiplier.

${table(['Battlefield', 'Waves', 'Start gold', 'Gold per kill', 'Monster damage', 'Monster health, first wave', 'Monster health, fifth wave', 'Boss health'], levelRows)}
The game also follows how well you play. Each wave without a leak makes the next ones stronger, and letting three or more monsters through eases them. Where the table gives two figures, the first is for normal strength and the second is the upper limit for a player who keeps every wave clean. Up to battlefield 3, playing well mostly adds more monsters; later it also makes them tougher.

Final upgrades raise that limit further: with one on every pad, the game can raise its strength up to ${num(1 + TUNE.topCap, 1)} times higher. This extra starts over on each battlefield.
`;
}

// ---------------------------------------------------------------- main

(async () => {
  const args = process.argv.slice(2);
  const only = (args.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
  const bad = args.find(a => a !== '--text' && !a.startsWith('--only='));
  if (bad) throw new Error('unknown option ' + bad);
  const main = await browser();
  const data = await main.visit('seed=1', readData);
  const levels = [];
  for (let i = 0; i < BATTLEFIELDS; i++) levels.push(await main.visit('seed=1&level=' + i, readLevel));
  await main.close();
  fs.mkdirSync(PICS, { recursive: true });

  const all = pictures(data);
  const unknown = only.filter(n => !all.some(p => p[0] === n));
  if (unknown.length) throw new Error('no picture called ' + unknown.join(', '));
  const jobs = args.includes('--text') ? [] : all.filter(p => !only.length || only.includes(p[0]));
  const count = jobs.length;
  const work = async () => {
    const b = await browser();
    for (let job; (job = jobs.shift());) {
      const url = await b.visit(job[1], shoot, job[2]);
      fs.writeFileSync(path.join(PICS, job[0] + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
    }
    await b.close();
  };
  await Promise.all(Array.from({ length: Math.min(WORKERS, count) }, work));
  const missing = all.filter(p => !fs.existsSync(path.join(PICS, p[0] + '.jpg')));
  if (missing.length) throw new Error('missing pictures: ' + missing.map(p => p[0]).join(', '));
  fs.writeFileSync(DOC, guide(data, levels));
  console.log('wrote ' + path.relative(ROOT, DOC) + ' and ' + count + ' of ' + all.length + ' pictures');
  await quit();
})().catch(fail);
