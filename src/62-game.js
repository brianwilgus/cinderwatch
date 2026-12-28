// Rules of the game: waves, difficulty, buying towers, the AI commander, and moving from one
// battlefield to the next.

// k is the wave on this battlefield (1 to 5), level the battlefield number from 0,
// and press the difficulty, which follows how well the defence is doing.
Object.assign(G, {
  press: 1,
  edge: 1,
  bountyMul: 1,
  dmgMul: 1,
  waveKills: 0,
  waveLeaks: 0,
  leaks: 0,
  leakTypes: {},
  slowmo: 0,
  bossDown: false,
  queue: [],
  waveT: 0,
  nextIn: 0,
  spawning: false,
  bossWave: false,
  bossAlive: false,
  k: 0,
  phaseT: 0,
  banner: null,
  started: false,
  timeScale: 1,
  trickle: 0,
  clearT: 0,
  paused: false,
  speed: 1,
  best: 0,
  seen: {},
});

// Difficulty. G.press rises after clean waves. Up to crowdMax it adds monsters; above that it makes them tougher.
// The limit is crowdMax through battlefield 3 and then grows by pressRise per battlefield.
const TUNE = { crowdMax: 2.2, pressRise: 0.8, tough: 1, topCap: 1.6, topRise: 1.6 };
function pressCap(level) {
  return TUNE.crowdMax + TUNE.pressRise * Math.max(0, level - 2);
}

// Final upgrades would outgrow that limit, so they have a multiplier of their own, G.edge. It starts at 1 on
// every battlefield and rises after a clean wave while at least nine tenths of the lives are left: by topRise,
// up to 1 + topCap, when every pad has a final upgrade. Losing three lives in a wave halves the extra.
function topPower() {
  // From 0 to 1. The share of pads is squared, so the first few final upgrades hardly matter.
  const share = G.towers.filter(t => t.path).length / Math.max(1, G.B.pads.length);
  return share * share;
}
function updateEdge(leaks) {
  const top = topPower();
  if (leaks === 0 && G.lives >= G.maxLives * 0.9) G.edge *= 1 + TUNE.topRise * top;
  else if (leaks >= 3) G.edge = lerp(G.edge, 1, 0.5);
  G.edge = clamp(G.edge, 1, 1 + TUNE.topCap * top);
}
function strength() {
  return G.press * G.edge;
}

// Extra health for monsters once press is above crowdMax.
function pressTough() {
  return Math.pow(Math.max(1, strength() / TUNE.crowdMax), TUNE.tough);
}
function waveNumber() {
  return G.level * 5 + (G.phase === 'rise' ? 1 : Math.max(1, G.k));
}

// Columns: cost from the wave's budget, smallest and largest group, seconds between monsters,
// first wave, weight. Weight 0 means it appears only in lands that list it under `mobs`.
const ROSTER = {
  skel: [4, 3, 6, 0.5, 1, 5],
  rat: [1.7, 5, 9, 0.2, 2, 3],
  bat: [4.2, 3, 5, 0.35, 2, 1.3],
  ghoul: [5.5, 2, 4, 0.4, 2, 2],
  slime: [9.5, 1, 3, 0.9, 3, 2],
  spider: [3, 3, 6, 0.25, 3, 2],
  scarab: [1.9, 5, 8, 0.18, 2, 0],
  knight: [12.5, 1, 3, 0.5, 4, 2],
  wolf: [5.5, 2, 4, 0.35, 4, 1.6],
  bomber: [6, 1, 2, 0.8, 4, 1.2],
  wraith: [9, 1, 3, 0.7, 5, 1.4],
  toad: [8, 1, 3, 0.7, 5, 0.7],
  wisp: [2.6, 4, 7, 0.22, 5, 0.8],
  drummer: [13, 1, 1, 1, 6, 0.9],
  gargoyle: [11, 1, 3, 0.6, 6, 0.9],
  necro: [18, 1, 1, 1.2, 7, 0.9],
  mummy: [15, 1, 2, 0.9, 7, 0.9],
  brute: [32, 1, 1, 2, 8, 0.7],
  golem: [40, 1, 1, 2, 8, 0.7],
  brood: [30, 1, 1, 2, 9, 0.6],
};

// Monsters allowed in this wave, with weights. A new one is more likely on its first wave.
function waveMenu(k, level) {
  const w = level * 5 + k,
    bio = G.B.bio,
    menu = [];
  for (const ty in ROSTER) {
    const r = ROSTER[ty],
      mul = bio.mobs[ty] === undefined ? 1 : bio.mobs[ty],
      un = Math.min(r[4], bio.early[ty] || 99),
      wt = r[5] ? r[5] * mul : bio.mobs[ty] || 0;
    if (w >= un && wt > 0) menu.push([ty, wt * (w === un && w > 1 ? 2.2 : 1)]);
  }
  return menu;
}
function bossType() {
  const b = G.B.bio.boss;
  return b[Math.floor(G.level / BIOMES.length) % b.length];
}

// Spend a budget on random groups until it runs out. Returns a list of spawn times.
function buildWave(k, level) {
  const q = [],
    boss = k === 5,
    lv = 1 + 0.25 * level,
    crowd = Math.min(strength(), TUNE.crowdMax);
  // `air` limits the share spent on flyers, and `heavy` counts the big monsters.
  let budget = (34 + 25 * (k - 1)) * lv * crowd * (boss ? 0.7 : 1),
    heavy = 0,
    air = budget * 0.42;
  const hpMul = (1 + 0.13 * (k - 1)) * (1 + 0.27 * level) * (0.85 + 0.15 * crowd) * pressTough();
  const menu = waveMenu(k, level),
    tot = menu.reduce((a, b) => a + b[1], 0);
  let t = 0.6;
  if (boss) q.push({ t: 2.2, type: bossType(), hpMul: (1 + 0.4 * level) * Math.pow(strength(), 0.4) });
  while (budget > 0) {
    let r = rnd() * tot,
      type = 'skel';
    for (const [ty, w] of menu) {
      r -= w;
      if (r <= 0) {
        type = ty;
        break;
      }
    }
    let R = ROSTER[type];
    // Too expensive, too many big ones, or enough flyers: send skeletons instead.
    if (R[0] > budget + 5 || (R[0] >= 30 && heavy >= 1 + (level >> 1)) || (MON[type].fly && air <= 0)) {
      type = 'skel';
      R = ROSTER.skel;
    }
    if (R[0] >= 30) heavy++;
    const n = Math.floor(rr(R[1], R[2] + 0.999)),
      gap = R[3];
    for (let i = 0; i < n && budget > 0; i++) {
      q.push({ t, type, hpMul });
      t += gap * rr(0.8, 1.25);
      budget -= R[0];
      if (MON[type].fly) air -= R[0];
    }
    t += rr(1.1, 2.3) * (boss ? 1.5 : 1);
  }
  q.sort((a, b) => a.t - b.t);
  return q;
}
function startWave() {
  G.k = (G.k % 5) + 1;
  G.queue = buildWave(G.k, G.level);
  if (waveNumber() > G.best) {
    G.best = waveNumber();
    try {
      localStorage.setItem('cinderwatch.best', '' + G.best);
    } catch (e) {}
  }
  G.waveT = 0;
  G.spawning = true;
  G.bossWave = G.k === 5;
  G.waveKills = 0;
  G.waveLeaks = 0;
  G.bossDown = false;
  G.trickle = 6;
  G.trickleN = 0;
  sfx(G.bossWave ? 'hornBoss' : 'horn', G.B.cave.x, G.B.cave.z, 1.1);
  UI.banner(
    G.bossWave ? 'Wave ' + waveNumber() + ' · ' + MON[bossType()].name : 'Wave ' + waveNumber(),
    G.bossWave ? 3.6 : 2.2,
    G.bossWave,
  );
}

// Runs when the last monster has been sent out, not when it has died. Adjusts the difficulty
// to the lives lost, then pays the wave bonus.
function endWave() {
  const l = G.waveLeaks;
  if (l === 0) G.press *= 1.17;
  else if (l >= 6) G.press *= 0.8;
  else if (l >= 3) G.press *= 0.9;
  if (G.lives <= 6) G.press *= 0.9;
  G.press = clamp(G.press, 0.6, pressCap(G.level));
  updateEdge(l);
  G.gold += 24 + 9 * G.k + 10 * G.level;
}

// Send out monsters on time, then count down to the next wave.
function updateWaves(dt) {
  if (G.phase !== 'play') return;
  const B = G.B;
  if (G.spawning) {
    G.waveT += dt;
    while (G.queue.length && G.queue[0].t <= G.waveT) {
      if (G.mons.length > 84) break;
      const e = G.queue.shift();
      spawnMonster(e.type, { hpMul: e.hpMul });
    }
    if (!G.queue.length) {
      G.bossAlive = G.mons.some(m => m.def.boss && !m.dead);
      // While a boss lives, small groups keep coming so that it does not walk alone.
      if (G.bossWave && G.bossAlive) {
        G.trickle -= dt;
        if (G.trickle <= 0 && G.trickleN < 9) {
          G.trickleN++;
          G.trickle = rr(3.2, 4.6);
          const tm = waveMenu(5, G.level).filter(e => ROSTER[e[0]][0] < 13),
            ty = tm[Math.floor(rnd() * tm.length)][0],
            n = Math.max(1, Math.min(5, Math.round(8 / ROSTER[ty][0]))),
            hpMul = (1 + 0.5) * (1 + 0.22 * G.level) * pressTough();
          for (let i = 0; i < n; i++) G.queue.push({ t: G.waveT + i * 0.4, type: ty, hpMul });
        }
      } else {
        G.spawning = false;
        endWave();
        G.nextIn = G.bossWave ? -1 : 6.5;
        G.clearT = 0;
      }
    }
    // The battlefield is won when everything is dead, or after 40 seconds.
  } else if (G.bossWave) {
    G.clearT += dt;
    if (!G.mons.some(m => !m.dead) || G.clearT > 40) {
      setPhase('clear');
    }
  } else {
    G.nextIn -= dt;
    if (G.nextIn <= 0) startWave();
  }
  if (G.lives <= 0 && G.phase === 'play') setPhase('defeat');
}

// Starting the next wave early pays 3 gold per second saved.
function callWaveEarly() {
  if (G.phase === 'play' && !G.spawning && !G.bossWave && G.nextIn > 0.4) {
    G.gold += Math.round(G.nextIn * 3);
    G.nextIn = 0.05;
    return true;
  }
  return false;
}

// Length of road within range of a pad.
function padCoverage(pad, range, air) {
  const B = G.B;
  let c = 0;
  const r2 = range * range;
  for (let i = 0; i < B.n; i += 2) if (dist2(pad.x, pad.z, B.px[i], B.pz[i]) < r2) c += PATH_STEP * 2;
  return c;
}
function buildTower(pad, kind, byPlayer) {
  const def = TOWER[kind];
  if (pad.tower || G.gold < def.cost[0] || G.phase !== 'play') return null;
  G.gold -= def.cost[0];
  UI.goldShown = Math.min(UI.goldShown, G.gold);
  const t = new Tower(pad, kind, G.B.pads.indexOf(pad));
  G.towers.push(t);
  UI.ping(pad.x, pad.y, pad.z, byPlayer);
  return t;
}
function upgradeTower(t, byPlayer) {
  if (!t || t.lvl >= 2 || t.state !== 'active' || G.phase !== 'play') return false;
  const c = t.def.cost[t.lvl + 1];
  if (G.gold < c) return false;
  G.gold -= c;
  UI.goldShown = Math.min(UI.goldShown, G.gold);
  t.upgrade();
  UI.ping(t.x, t.y, t.z, byPlayer);
  return true;
}

// Buy the final upgrade `path` for a tower at the top level.
function specialiseTower(t, path, byPlayer) {
  if (!t || !t.choosing || t.state !== 'active' || G.phase !== 'play' || !PATHS[t.kind][path]) return false;
  const c = PATHS[t.kind][path].cost;
  if (G.gold < c) return false;
  G.gold -= c;
  UI.goldShown = Math.min(UI.goldShown, G.gold);
  t.specialise(path);
  UI.ping(t.x, t.y, t.z, byPlayer);
  return true;
}

// Selling returns 60 percent of everything spent on the tower.
function sellTower(t) {
  if (!t || !t.alive || G.phase !== 'play') return false;
  const refund = Math.round(t.spent * 0.6);
  G.gold += refund;
  t.sell();
  const i = G.towers.indexOf(t);
  if (i >= 0) G.towers.splice(i, 1);
  return true;
}

// The AI commander. `think` is the time until its next decision, and `wait` how long it has
// been saving up for something.
const AI = { think: 0.15, wait: 0, last: '' };
// Score every possible purchase, building or upgrading, and buy the best one.
// It does nothing while the player is in command.
function aiThink(dt) {
  if (G.phase !== 'play' || UI.playerActive()) return;
  AI.think -= dt;
  if (AI.think > 0) return;
  AI.think = 0.5;
  const B = G.B,
    towers = G.towers.filter(t => t.alive),
    empty = B.pads.filter(p => !p.tower),
    N = towers.length;
  // The mix of towers it aims for, and how many of each it has.
  const cnt = { archer: 0, bombard: 0, spire: 0, guard: 0 };
  for (const t of towers) cnt[t.kind]++;
  const ideal = { archer: 0.36, bombard: 0.22, spire: 0.2, guard: 0.22 };
  // What has been getting through on this battlefield, by group.
  const lt = G.leakTypes;
  let air = 0,
    armor = 0,
    swarm = 0;
  for (const ty in lt) {
    const c = MON[ty].cat;
    if (c === 'air') air += lt[ty];
    else if (c === 'armor') armor += lt[ty];
    else if (c === 'swarm') swarm += lt[ty];
  }
  // 0 to 1: how badly the defence is leaking. High values favour pads near the gate.
  const gatePress = sat(G.leaks / 8);
  const opts = [];
  // Building. `need` is how far this kind is below its share, raised if it answers the leaks.
  for (const kind of TOWER_KINDS) {
    const def = TOWER[kind];
    let need = ideal[kind] * (N + 1.6) - cnt[kind] + 0.35;
    if (kind === 'archer') need += air * 0.2 + (N === 0 ? 1 : 0);
    if (kind === 'spire') need += air * 0.12 + armor * 0.1;
    if (kind === 'bombard') need += armor * 0.08 + swarm * 0.06 + (N >= 2 && cnt.bombard === 0 ? 0.5 : 0);
    if (kind === 'guard') need += swarm * 0.04 + (N >= 1 && cnt.guard === 0 ? 0.9 : 0);
    if (need <= 0) continue;
    for (const pad of empty) {
      // Road in range, where 1 is what a straight road through the middle would give.
      const cov = padCoverage(pad, def.range[0]) / (def.range[0] * 2);
      let sc = need * (0.55 + cov * 0.5);
      // Place along the road, 0 at the cave and 1 at the gate. The first two towers go
      // just before the middle.
      const rel = pad.s / B.L;
      if (N < 2) sc *= 1 - Math.abs(rel - 0.42) * 0.9;
      sc *= 1 + gatePress * (rel - 0.5) * 0.8;
      // Teamwork: guards beside shooting towers are worth more, crowding one kind is worth less.
      let syn = 0;
      for (const t of towers) {
        const d = Math.hypot(t.x - pad.x, t.z - pad.z);
        if (kind === 'guard' && t.kind !== 'guard' && d < t.range + 1.5) syn += 0.16;
        if (kind !== 'guard' && t.kind === 'guard' && d < def.range[0] + 1) syn += 0.2;
        if (t.kind === kind && d < 6) syn -= 0.12;
      }
      // Guard posts work better near the gate, and not close to each other.
      if (kind === 'guard') {
        sc *= 0.8 + 0.5 * rel;
        for (const t of towers) if (t.kind === 'guard' && Math.abs(t.pad.s - pad.s) < 9) syn -= 0.5;
      }
      sc *= 1 + syn;
      opts.push({ sc, cost: def.cost[0], act: 'build', kind, pad });
    }
  }
  // Upgrading. Better for towers that have dealt damage lately, for cheap upgrades, and once
  // there are 4 towers or no free pads.
  for (const t of towers) {
    if (t.state !== 'active' || t.path) continue;
    const use = sat(t.recent / 60);
    // The final upgrade. Both paths are scored: by what leaks, by how much more road a longbow
    // would cover, and by what the other towers already chose. They cost a lot, so they wait
    // until every pad is built on and every tower is at the top level.
    if (t.choosing) {
      if (empty.length || towers.some(o => o.lvl < 2)) continue;
      for (const path in PATHS[t.kind]) {
        const c = PATHS[t.kind][path].cost;
        let fit = 1;
        if (path === 'volley' || path === 'great' || path === 'chain') fit += (swarm + air) * 0.04;
        if (path === 'twin' || path === 'chill' || path === 'knights') fit += armor * 0.04;
        if (path === 'longbow') {
          const far = PATHS.archer.longbow.set.range;
          fit = 0.55 + (0.35 * padCoverage(t.pad, far)) / Math.max(1, padCoverage(t.pad, t.range));
        }
        for (const o of towers) if (o.path === path) fit -= 0.12;
        opts.push({ sc: (0.5 + use * 0.9) * fit * (110 / c) * 1.25, cost: c, act: 'path', t, path });
      }
      continue;
    }
    const c = t.def.cost[t.lvl + 1];
    let sc =
      (0.5 + use * 0.9 + (t.lvl === 0 ? 0.12 : 0)) * (N >= 4 ? 1.25 : 0.7) * (empty.length === 0 ? 1.6 : 1) * (110 / c);
    if (t.kind === 'archer') sc *= 1 + air * 0.06;
    if (t.kind === 'spire') sc *= 1 + armor * 0.05;
    opts.push({ sc, cost: c, act: 'up', t });
  }
  if (!opts.length) return;
  opts.sort((a, b) => b.sc - a.sc);
  // If the best choice is too expensive, save for it, unless something affordable is nearly as
  // good. After about 9 seconds of saving it accepts a much weaker choice.
  let pick = opts[0];
  if (pick.cost > G.gold) {
    AI.wait += 0.5;
    const aff = opts.find(o => o.cost <= G.gold && o.sc > pick.sc * (AI.wait > 9 ? 0.45 : 0.8));
    if (!aff) return;
    pick = aff;
  }
  AI.wait = 0;
  if (pick.act === 'build') buildTower(pick.pad, pick.kind, false);
  else if (pick.act === 'path') specialiseTower(pick.t, pick.path, false);
  else upgradeTower(pick.t, false);
  // Build the first towers quickly, then pause between purchases.
  AI.think = N < 3 ? 0.12 : 0.8;
}

// The phases of a battlefield:
//   play > clear > crumble > rise > play     after beating the boss, on to the next battlefield
//   play > defeat > crumble > rise > play    after losing, starting again from the first
function setPhase(p) {
  G.phase = p;
  G.phaseT = 0;
  if (p === 'clear') {
    G.advance = true;
    UI.banner('The pass holds', 3.2, false);
    UI.closeMenu();
  }
  if (p === 'defeat') {
    UI.banner('The beacon is out', 4.2, true);
    UI.closeMenu();
    sfx('beaconOut', G.B.beacon.x, G.B.beacon.z, 1.2);
    fxEmbers(G.B.beacon.x, G.B.beacon.y, G.B.beacon.z, 60, 0.8);
    for (let i = 0; i < 14; i++)
      fxSmoke(
        G.B.beacon.x + rr(-0.4, 0.4),
        G.B.beacon.y + rr(0, 1),
        G.B.beacon.z + rr(-0.4, 0.4),
        rr(-0.3, 0.3),
        rr(0.8, 2),
        rr(-0.3, 0.3),
        rr(2, 4),
        1,
        2,
        0.2,
        0.2,
        0.22,
        0.6,
        { drag: 0.5, rise: 0.2 },
      );
  }
  if (p === 'crumble') startCrumble();
  if (p === 'rise') startRise();
}

// Break up the old battlefield. Units shatter, and towers fall with the chunk they stand on.
function startCrumble() {
  const B = G.B;
  for (const m of G.mons)
    if (!m.dead) {
      shatter(e => rigMonster(e), m, [0, 1, 0], { spread: 1.2, life: 1 });
      removeMonster(m);
    }
  for (const f of G.men)
    if (!f.dead) {
      f.weapon = KIT.item.blade;
      shatter(e => rigHuman(KIT.foot, SPEC.foot, e), f, [0, 1, 0], { spread: 1, life: 1 });
      f.dead = f.gone = true;
      f.alive = false;
      if (f.flame) removeFlame(f.flame);
    }
  G.mons.length = 0;
  G.men.length = 0;
  G.arrows.length = 0;
  G.shells.length = 0;
  G.stuck.length = 0;
  for (const t of G.towers) {
    t.em.alive = false;
    LT.emitters[t.idx] = null;
    removeFlame(t.flame);
    removeFlame(t.flame2);
    t.flame = t.flame2 = null;
    t.archers.length = 0;
    t.alive = false;
    t.state = 'gone';
    let best = null,
      bd = 1e9;
    for (const p of B.pieces)
      if (p.kind === 'chunk') {
        const d = dist2(p.cx, p.cz, t.x, t.z);
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
    if (best) best.mesh.attach(t.group);
  }
  for (const f of B.flames) removeFlame(f);
  B.flames.length = 0;
  for (const p of B.pieces) {
    p.t = 0;
    p.delay = 0.25 + rnd() * 0.9 + sat((36 - (p.cx + p.cz)) / 72) * 1.3 + (p.kind !== 'chunk' ? 0.2 : 0);
    p.vy = 0;
  }
  FX.groundAt = () => -500;
  clearFX();
  setBoardCasting(B, true);
  sfx('crumble', 0, 0, 1.3);
  FX.shake = 1.2;
}

// Remove the old board, build the next one, and raise it piece by piece.
function startRise() {
  if (G.B) {
    for (const t of G.towers) {
      t.clearModel(false);
    }
    G.towers.length = 0;
    clearDebris();
    disposeBoard(G.B);
  }
  for (let i = 0; i < LT.emitters.length; i++) LT.emitters[i] = null;
  const B = (G.B = buildBoard(G.boardSeed++, G.boardIndex++));
  R.scene.add(B.group);
  activateBoard(B, false);
  setBoardCasting(B, true);
  for (const p of B.pieces) {
    p.t = 0;
    p.delay = sat((p.cx + p.cz + 36) / 72) * 1.7 + rnd() * 0.25 + (p.kind === 'chunk' ? 0 : 2.0 + rnd() * 0.3);
    p.mesh.visible = false;
  }
  sfx('rise', 0, 0, 1.2);
  UI.banner(B.bio.name, 3.6, false);
}

// Attach flames, lights and colours to a new board. `lit` is false while it is still rising.
function activateBoard(B, lit) {
  B.flames = [];
  const b = B.beacon;
  B.beaconFlame = addFlame({
    x: b.x,
    y: b.y - 0.12,
    z: b.z,
    size: 2.3,
    layers: 3,
    embers: 2.6,
    glow: 1.1,
    smoke: 5,
    on: lit ? 1 : 0,
  });
  B.flames.push(B.beaconFlame);
  for (const f of B.fires)
    B.flames.push(
      addFlame(Object.assign({ x: f.x, y: f.y, z: f.z, size: f.size, embers: 0.5, glow: 0.8, on: lit ? 1 : 0 }, f.fx)),
    );
  LT.beaconPos = b;
  LT.beaconOn = lit ? 1 : 0;
  LT.beaconLevel = 1;
  LT.envSrc = B.env.slice(0, LT.env.length);
  LT.envK = lit ? 1 : 0;
  setBiomeLook(B, lit);
  FX.groundAt = B.heightAt;
  G.padCov = null;
}

// Reset lives, gold and counters, and place a few monsters already on the road.
function beginBattle(first) {
  const B = G.B;
  G.lives = G.maxLives;
  G.gold = 300 + 80 * G.level;
  G.bountyMul = 1 + 0.18 * G.level;
  G.dmgMul = 1.55 + 0.2 * G.level;
  G.press = lerp(G.press, 1, 0.5);
  G.edge = 1;
  UI.goldShown = G.gold;
  G.k = 0;
  G.leaks = 0;
  G.leakTypes = {};
  G.spawning = false;
  G.bossWave = false;
  G.nextIn = first ? 0.9 : 1.6;
  G.queue = [];
  AI.think = 0.15;
  AI.wait = 0;
  const n = 4 + Math.min(3, G.level);
  for (let i = 0; i < n; i++)
    spawnMonster(i === n - 1 && G.level > 0 ? 'knight' : 'skel', {
      s: B.cave.s + 2.2 + i * 1.15,
      lat: rr(-0.7, 0.7),
      hpMul: 1 + 0.22 * G.level,
    });
  G.phase = 'play';
  G.phaseT = 0;
}

// Fade lights with the phase and run the crumble and rise animations.
function updatePhase(dt) {
  G.phaseT += dt;
  const B = G.B,
    t = G.phaseT;
  updateBiomeLook(dt);
  LT.envK = damp(LT.envK, G.phase === 'crumble' ? 0 : G.phase === 'rise' && t < 2.4 ? 0 : 1, 2, dt);
  LT.beaconMul = damp(LT.beaconMul, B.bio.beacon || 1, 2, dt);
  const want = G.phase === 'defeat' ? 0 : G.phase === 'rise' ? (t > B.igniteAt ? 1 : 0) : 1;
  LT.beaconOn = damp(LT.beaconOn, want, want ? 3 : 1.6, dt);
  LT.beaconLevel = damp(LT.beaconLevel, G.lives / G.maxLives, 3, dt);
  if (B.beaconFlame) {
    const f = B.beaconFlame,
      lv = LT.beaconLevel;
    f.on = LT.beaconOn;
    f.size = 2.35 * (0.42 + 0.58 * lv) * (1 - 0.32 * LT.beaconGutter);
    f.embers = 1 + 2 * lv + 6 * LT.beaconGutter;
  }
  for (let i = 1; i < B.flames.length; i++) B.flames[i].on = LT.beaconOn;
  // Hold the victory message for a moment.
  if (G.phase === 'clear') {
    if (t > 2.6) setPhase('crumble');
  } else if (G.phase === 'defeat') {
    for (const tw of G.towers) {
      tw.em.on = damp(tw.em.on, 0, 1.5 + tw.idx * 0.15, dt);
      if (tw.flame) tw.flame.on = tw.em.on;
      if (tw.flame2) tw.flame2.on = tw.em.on;
    }
    // A defeat restarts at the first battlefield, a little easier.
    if (t > 4.4) {
      G.level = 0;
      G.press = Math.max(0.8, Math.min(G.press, TUNE.crowdMax) * 0.85);
      G.run++;
      setPhase('crumble');
    }
    // Each piece shakes until its delay is over, then falls and tumbles.
  } else if (G.phase === 'crumble') {
    let done = true;
    for (const p of B.pieces) {
      const u = t - p.delay;
      if (u < 0) {
        p.mesh.position.set(p.cx + rr(-0.03, 0.03) * sat(t * 2), p.cy, p.cz + rr(-0.03, 0.03) * sat(t * 2));
        done = false;
        continue;
      }
      const y = p.cy - 9 * u * u - u * 1.2;
      p.mesh.position.set(p.cx, y, p.cz);
      p.mesh.rotation.set(p.spin.x * u * 0.5, p.spin.y * u * 0.25, p.spin.z * u * 0.5);
      if (!p.dusted) {
        p.dusted = true;
        fxDust(p.cx, 0, p.cz, 5, 2.2, { speed: 2.5, life: 1.4 });
        FX.shake = Math.min(1, FX.shake + 0.12);
      }
      if (y > -60) done = false;
      else p.mesh.visible = false;
    }
    if (done || t > 5.2) {
      if (G.advance) {
        G.level++;
        G.advance = false;
      }
      setPhase('rise');
    }
    // Chunks come up from below. Buildings then drop in from above.
  } else if (G.phase === 'rise') {
    let done = true;
    for (const p of B.pieces) {
      const u = (t - p.delay) / (p.kind === 'chunk' ? 1.15 : 0.8);
      if (u < 0) {
        done = false;
        continue;
      }
      p.mesh.visible = true;
      if (u >= 1) {
        p.mesh.position.set(p.cx, p.cy, p.cz);
        p.mesh.rotation.set(0, 0, 0);
        if (!p.set) {
          p.set = true;
          if (p.kind !== 'chunk') {
            fxDust(p.cx, p.cy + 0.2, p.cz, 12, 2.2, { speed: 3 });
            FX.shake = Math.min(1, FX.shake + 0.3);
            sfx('hammer', p.cx, p.cz, 1, 0.1);
          }
        }
        continue;
      }
      done = false;
      const e = easeOut(u),
        k = 1 - e;
      if (p.kind === 'chunk') {
        p.mesh.position.set(p.cx, p.cy - 30 * k, p.cz);
        p.mesh.rotation.set(p.spin.x * k * 0.7, p.spin.y * k * 0.5, p.spin.z * k * 0.7);
      } else {
        const d = 1 - u * u;
        p.mesh.position.set(p.cx, p.cy + 16 * d, p.cz);
        p.mesh.rotation.set(0, 0, 0);
      }
    }
    // Light the beacon once everything is in place, then start the battle.
    if (done && !B.igniteAt) {
      B.igniteAt = t + 0.25;
    }
    if (B.igniteAt && t > B.igniteAt && !B.lit) {
      B.lit = true;
      sfx('ignite', B.beacon.x, B.beacon.z, 1.3, 1);
      lightFlash(B.beacon.x, B.beacon.y + 1, B.beacon.z, 0xffa050, 2600, 0.7, 60);
      fxEmbers(B.beacon.x, B.beacon.y, B.beacon.z, 50, 0.6);
      FX.shake = 0.5;
    }
    if (B.lit && t > B.igniteAt + 0.7) {
      setBoardCasting(B, false);
      beginBattle(false);
    }
  }
}
