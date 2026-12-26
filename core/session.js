// Everything the player has done, across modes and sets, and what can honestly be said about it. No DOM.
// state: { v, seed, mode, set, introSeen, seq, modes, know: {car: {part: bool}}, log, mix, won, name }
(root => {
  const Shift = root.Shift;
  // Rank, and how many facts it takes: every part of every car's page is one (library.progress). The numbers are fixed,
  // so new cars never push anybody down. Do not change them once players have them.
  const LADDER = [['Rookie', 0], ['Spotter', 40], ['Scout', 160], ['Tracker', 280], ['Specialist', 410], ['Connoisseur', 600], ['Expert', 820],
    ['Veteran', 1100], ['Master', 1400], ['Grandmaster', 1800], ['Champion', 2250], ['Virtuoso', 2850], ['Legend', 3500]];
  // Above those, one more for every STEP facts, by itself, as far as REACH of the whole game goes: more cars, more ranks.
  const ABOVE = ['Icon', 'Titan', 'Immortal'], STEP = 400, REACH = .75;
  Shift.ranks = total => {
    const out = [...LADDER], last = LADDER.at(-1)[1];
    for (let n = 1; last + n * STEP <= total * REACH; n++) out.push([ABOVE[n - 1] || `${ABOVE.at(-1)} ${n - ABOVE.length + 1}`, last + n * STEP]);
    return out;
  };
  // Saves from before kept the place on this list instead of the name.
  const FORMER = ['Rookie', 'Spotter', 'Scout', 'Specialist', 'Expert', 'Master', 'Champion', 'Legend'];
  const fresh = seed => ({ v: 2, seed, mode: Shift.modes[0].id, set: 'all', introSeen: false, seq: 0, modes: {}, know: {}, log: [], mix: {}, won: 0, name: '' });

  Shift.createSession = (state, seed = Math.floor(Math.random() * 2 ** 31)) => {
    const session = {};
    const s = session.state = state?.v === 2 ? state : fresh(seed);
    if (!Shift.byId(s.mode)) s.mode = Shift.modes[0].id;
    let games = new Map();

    // Kept beside the older parts of a save: when each car joined, cars only shown, the unfinished round of each mode.
    s.joined ||= {}; s.shown ||= {}; s.waiting ||= {}; s.played ||= {}; s.lately ||= []; s.combo ||= 0; s.bestCombo ||= 0;
    // Named from its photo at least once, in any mode that adds cars.
    const owned = id => Shift.modes.some(m => m.adds && s.modes[m.id]?.items[id]?.right > 0);
    session.library = () => Shift.library(s);
    // The active set, or all cars when this mode has too few of it. The choice itself is kept. A small group is
    // still played where it can fill the library (a goal on the menu).
    session.setFor = (modeId = s.mode) => {
      const mode = Shift.byId(modeId);
      const set = Shift.sets().find(x => x.id === s.set);
      return set && (Shift.offered(mode).includes(set) || set.small && mode.adds && Shift.pool(mode, set.id).length >= 3) ? s.set : 'all';
    };
    // The set of this mode's unfinished round, or null.
    session.waiting = modeId => {
      const setId = s.waiting[modeId];
      const current = setId && s.modes[modeId]?.by[setId]?.current;
      const mode = Shift.byId(modeId);
      return current && !current.done && current.slots.every(x => mode.item(x.id)) ? setId : null;
    };
    // The unfinished round of one mode on one set, or null. Every pair keeps its own, side by side.
    session.openRound = (modeId, setId) => {
      const current = s.modes[modeId]?.by[setId]?.current;
      const mode = Shift.byId(modeId);
      return current && !current.done && Shift.sets().some(x => x.id === setId) && current.slots.every(x => mode.item(x.id)) ? current : null;
    };
    // All of them with at least one answer given, the latest played first.
    session.unfinished = () => Shift.modes.flatMap(mode => Object.keys(s.modes[mode.id]?.by || {}).map(setId => ({ mode, setId, current: session.openRound(mode.id, setId) })))
      .filter(r => r.current?.answers.some(Boolean))
      .sort((a, b) => (s.played[b.mode.id + '|' + b.setId] || 0) - (s.played[a.mode.id + '|' + a.setId] || 0));
    session.opened = g => {
      s.waiting[g.mode.id] = g.setId;
      s.played[g.mode.id + '|' + g.setId] = Math.max(0, ...Object.values(s.played)) + 1;
    };
    session.game = (id = s.mode, setId = session.setFor(id)) => {
      const key = id + '|' + setId;
      if (!games.has(key)) {
        const mode = Shift.byId(id);
        const g = Shift.createRounds({ mode, setId, state: s.modes[id], seed: s.seed + Shift.modes.indexOf(mode) * 7919, have: owned, lately: s.lately, known: () => Object.keys(s.joined).length });
        s.modes[id] = g.state;
        games.set(key, g);
      }
      return games.get(key);
    };

    // For one collection: what the latest answer about each item says. Unmet items are simply absent.
    session.statuses = collectionId => {
      const out = new Map();
      for (const mode of Shift.modes) {
        if (mode.collection.id !== collectionId) continue;
        for (const [id, rec] of Object.entries(s.modes[mode.id]?.items || {})) {
          if (!mode.item(id)) continue;
          const had = out.get(id);
          out.set(id, { at: Math.max(rec.at || 0, had?.at || 0), close: rec.close || !!had?.close,
            missed: !had || (rec.at || 0) > had.at ? rec.missed : had.missed });
        }
      }
      const words = new Map();
      // A car once named stays named: the library never gives one back.
      const kept = Shift.modes.some(m => m.adds && m.collection.id === collectionId);
      for (const [id, v] of out) words.set(id, v.missed && !(kept && owned(id)) ? 'missed' : v.close ? 'close' : 'named');
      return words;
    };
    session.named = (collectionId, ids) => [...session.statuses(collectionId)].filter(([id, v]) => v !== 'missed' && (!ids || ids.has(id))).length;

    session.start = () => {
      const g = session.game();
      const collection = g.mode.collection.id;
      const statuses = session.statuses(collection);
      const ids = new Set(Shift.pool(g.mode, g.setId).map(i => i.id));
      g.start();
      s.waiting[g.mode.id] = g.setId;
      g.current.namedBefore = session.named(collection, ids);
      g.current.partsBefore = Object.fromEntries(session.partCounts().map(p => [p.id, p.n]));
      g.current.before = Object.fromEntries(g.current.slots.filter(x => statuses.has(x.id)).map(x => [x.id, statuses.get(x.id)]));
      return g;
    };
    // The active round, started if there is none. A finished round is left for the payoff.
    session.open = () => {
      const g = session.game();
      if (g.stale()) session.start();
      return g;
    };

    session.answer = answer => {
      const g = session.game();
      if (g.answered()) return g.answered();
      const q = g.question();
      const c = g.current;
      const collection = g.mode.collection.id;
      const known = session.statuses(collection).get(q.id);
      if (known && !(q.id in c.before) && !c.answers.some(a => a?.id === q.id)) c.before[q.id] = known;
      const item = g.mode.item(q.id);
      const before = session.library();
      const ids = g.mode.adds ? [q.id] : item.carId ? [item.carId] : before.idsFor(item.car.key);
      const carId = ids.find(id => before.car(id)) || null;
      const had = carId && { state: before.state(carId), complete: before.complete(carId), filled: before.parts(carId).filter(p => p.filled).map(p => p.id) };
      const result = g.answer(answer);
      g.state.items[q.id].at = ++s.seq;
      if (g.mode.answerType === 'photo') for (const id of q.options) if (before.car(id)) s.shown[id] = 1;
      // What this answer did to the library. Kept with the answer, so a round read again still says it.
      if (carId) {
        result.car = carId;
        result.had = had.state;
        const after = session.library();
        if (g.mode.adds && had.state !== 'in' && result.correct) { result.joined = true; s.joined[carId] = s.seq; }
        if (!g.mode.adds && result.correct) {
          const part = g.mode.fills(item);
          if (!had.filled.includes(part)) result.filled = part;
          if (!had.complete && after.complete(carId)) result.completed = true;
        }
      }
      // Right answers in a row, over rounds and games. A run of three or more is worth a word when it ends.
      if (result.correct) {
        result.combo = s.combo += 1;
        if (s.combo > s.bestCombo) { result.record = s.bestCombo >= 3; s.bestCombo = s.combo; }
      } else {
        if (s.combo >= 3) result.ended = s.combo;
        s.combo = 0;
      }
      if (result.rematchWon) s.won += 1;
      if (Object.keys(result.credit).length) s.know[item.car.key] = { ...s.know[item.car.key], ...result.credit };
      if (result.correct) {
        for (const pair of Object.values(s.mix)) if (pair.collection === collection && pair.id === q.id) pair.solved = true;
      } else if (result.picked !== null && g.mode.compare !== false) {
        const key = [collection, q.id, result.picked].join('|');
        const pair = s.mix[key] || (s.mix[key] = { collection, id: q.id, picked: result.picked, n: 0 });
        Object.assign(pair, { n: pair.n + 1, at: s.seq, solved: false, mode: g.mode.id, answer: result.answer });
      }
      return result;
    };

    session.advance = () => {
      const g = session.game();
      const c = g.current;
      const wasDone = c.done;
      const next = g.advance();
      if (!next && !wasDone) {
        const answers = c.answers;
        s.log.push({
          mode: g.mode.id, set: g.setId, score: answers.filter(a => a.correct).length, total: answers.length,
          named: Object.fromEntries(Shift.collections().map(x => [x.id, session.named(x.id)])),
          maker: session.partCounts().find(p => p.id === 'maker').n
        });
        s.log = s.log.slice(-200);
        c.unlocked = session.unlocks();
      }
      return next;
    };

    // What the finished round changed, one entry per item, in the order they were asked.
    session.changes = () => {
      const g = session.game();
      const c = g.current;
      const now = session.statuses(g.mode.collection.id);
      return [...new Set(c.answers.map(a => a.id))].map(id => {
        const from = c.before[id] || 'unmet';
        const to = now.get(id) || 'unmet';
        const won = to !== 'missed' && (from === 'missed' || c.answers.some(a => a.id === id && !a.correct));
        const partial = to === 'missed' && c.answers.some(a => a.id === id && a.partial);
        const kind = won ? 'won' : partial ? 'partial' : from === to ? null : to === 'missed' ? (from === 'unmet' ? 'met' : 'slipped') : to === 'close' ? 'twins' : 'new';
        return kind && { id, from: won ? 'missed' : from, to, kind };
      }).filter(Boolean);
    };

    session.mixups = () => Object.values(s.mix).filter(p => Shift.byId(p.mode)?.item(p.id))
      .sort((a, b) => a.solved - b.solved || (b.n > 1) - (a.n > 1) || weight(b) - weight(a) || b.at - a.at);
    // How often, fading with how long ago.
    const weight = p => p.n * .5 ** ((s.seq - p.at) / 80);

    // Told apart up close, or typed.
    session.hard = () => Shift.collections().reduce((sum, c) => sum + [...session.statuses(c.id).values()].filter(v => v === 'close').length, 0);
    const toldRank = () => typeof s.told?.rank === 'number' ? FORMER[s.told.rank] : s.told?.rank;
    session.rank = (lib = session.library()) => {
      const { done, total } = lib.progress(), ranks = Shift.ranks(total);
      // A rank once told is kept.
      const i = Math.max(ranks.findIndex(r => r[0] === toldRank()), ranks.reduce((best, r, n) => done >= r[1] ? n : best, 0));
      return { done, total, index: i, name: ranks[i][0], ranks, next: ranks[i + 1] || null };
    };

    session.modeStats = mode => {
      const rec = Object.entries(s.modes[mode.id]?.items || {}).filter(([id]) => mode.item(id)).map(([, r]) => r);
      const rounds = s.log.filter(r => r.mode === mode.id);
      const best = rounds.reduce((b, r) => !b || r.score / r.total > b.score / b.total ? r : b, null);
      return { total: mode.items().length, met: rec.length, named: rec.filter(r => mode.adds ? r.right : !r.missed).length, rounds, best,
        answered: rec.reduce((n, r) => n + r.seen, 0), right: rec.reduce((n, r) => n + r.right, 0) };
    };

    session.partCounts = () => Shift.parts.map(p => ({ ...p, n: Object.values(s.know).filter(k => k[p.id]).length }));

    // What is new since it was last told: a higher rank, achievements. Told once, at the end of a round.
    session.unlocks = () => {
      const rank = session.rank(), got = session.achievements().filter(a => a.got), told = s.told;
      const before = Math.max(0, rank.ranks.findIndex(r => r[0] === toldRank()));
      s.told = { rank: rank.name, got: [...new Set([...(told?.got || []), ...got.map(a => a.name)])] };
      if (!told) return null;
      const out = { rank: rank.index > before ? { from: before, to: rank.index } : null,
        got: got.filter(a => !told.got.includes(a.name)).map(({ name, text }) => ({ name, text })) };
      return out.rank || out.got.length ? out : null;
    };

    // All for what the player can do. Nothing for showing up. One line each: group, name, what it takes, have, need.
    session.achievements = () => {
      const lib = session.library();
      const mine = lib.cars.filter(c => lib.state(c.id) === 'in');
      const n = mine.length;
      const types = lib.groups('type'), makes = lib.groups('make');
      const old = mine.filter(c => c.classic);
      const decades = new Set(lib.cars.map(c => Math.floor(c.start / 10) * 10).filter(d => d >= 1950));
      const seen = new Set(mine.map(c => Math.floor(c.start / 10) * 10));
      const full = list => Math.max(0, ...list.filter(g => g.total >= 5).map(g => g.in / g.total)) >= 1 ? 1 : 0;
      const know = Object.values(s.know);
      const hard = session.hard();
      const complete = mine.filter(c => lib.complete(c.id)).length;
      const typed = Shift.modes.filter(m => m.answerType === 'typed').reduce((sum, m) => sum + session.modeStats(m).right, 0);
      const trivia = Object.values(s.modes.trivia?.items || {}).filter(r => r.right).length;
      const solved = Object.values(s.mix).filter(p => p.solved).length;
      const clean = s.log.filter(r => r.total >= 8 && r.score === r.total).length;
      const played = Shift.modes.filter(m => m.items().length);
      const list = [
        ['Your library', 'First one', 'Get your first answer right.', Math.min(1, know.length), 1],
        ['Your library', 'Ten cars', 'Ten cars in your library.', n, 10],
        ['Your library', 'Full driveway', 'Fifty cars in your library.', n, 50],
        ['Your library', 'Hundred cars', 'A hundred cars in your library.', n, 100],
        ['Your library', 'Multi-storey', 'Two hundred and fifty cars in your library.', n, 250],
        ['Your library', 'Half a thousand', 'Five hundred cars in your library.', n, 500],
        ['Your library', 'A thousand cars', 'A thousand cars in your library.', n, 1000],
        ['Collecting', 'Every kind', 'At least one of every body type.', types.filter(g => g.in).length, types.length],
        ['Collecting', 'Well travelled', 'Cars from twenty-five makers.', makes.filter(g => g.in).length, 25],
        ['Collecting', 'Name any badge', 'Cars from sixty makers.', makes.filter(g => g.in).length, 60],
        ['Collecting', 'Plugged in', 'Twenty-five electric cars.', mine.filter(c => c.car.fuel === 'Electric').length, 25],
        ['Collecting', 'Family portrait', 'Every car of one maker, of five or more.', full(makes), 1],
        ['Collecting', 'Whole class', 'Every car of one body type.', full(types), 1],
        ['Classics', 'First classic', 'One car from before 2000.', old.length, 1],
        ['Classics', 'Old garage', 'Twenty-five classics in your library.', old.length, 25],
        ['Classics', 'Concours', 'A hundred classics in your library.', old.length, 100],
        ['Classics', 'Through the years', 'A car from every decade since the 1950s.', [...decades].filter(d => seen.has(d)).length, decades.size],
        ['In a row', 'Five in a row', 'Five right in a row, across rounds and games.', s.bestCombo, 5],
        ['In a row', 'Ten in a row', 'Ten right in a row, across rounds and games.', s.bestCombo, 10],
        ['In a row', 'Unbroken', 'Twenty-five right in a row, across rounds and games.', s.bestCombo, 25],
        ['In a row', 'Untouchable', 'Fifty right in a row, across rounds and games.', s.bestCombo, 50],
        ['In a row', 'Clean round', 'Every answer right in a round of eight or more.', clean, 1],
        ['In a row', 'Spotless', 'Ten clean rounds.', clean, 10],
        ['Up close', 'Near twins', 'Tell one apart from near twins, or type it.', hard, 1],
        ['Up close', 'Sharp eye', 'A hundred told apart up close or typed.', hard, 100],
        ['Up close', 'No more mix-up', 'Sort out fifteen pairs you had confused.', solved, 15],
        ['Up close', 'Comeback', 'Get twenty-five right that you had missed.', s.won, 25],
        ['Up close', 'From memory', 'Type ten names right.', typed, 10],
        ['Up close', 'Walking catalogue', 'Type a hundred names right.', typed, 100],
        ['Knowing more', 'All of it', 'Fill in every part of one car’s page.', complete, 1],
        ['Knowing more', 'Inside and out', 'Twenty-five complete cars.', complete, 25],
        ['Knowing more', 'The full story', 'Two hundred complete cars.', complete, 200],
        ['Knowing more', 'Under the bonnet', 'Know the engine side of fifty cars.', know.filter(k => k.engine).length, 50],
        ['Trivia', 'Did you know', 'Ten trivia questions right.', trivia, 10],
        ['Trivia', 'Storyteller', 'A hundred trivia questions right.', trivia, 100],
        ['Trivia', 'Quizmaster', 'Five hundred trivia questions right.', trivia, 500],
        ['Knowing more', 'All-rounder', 'A right answer in every game.', played.filter(m => Object.values(s.modes[m.id]?.items || {}).some(r => r.right)).length, played.length]
      ].filter(a => a[4] > 0 && (a[0] !== 'Classics' || lib.cars.some(c => c.classic)));
      return list.map(([group, name, text, have, need]) => ({ group, name, text, have: Math.min(have, need), need, got: need > 0 && have >= need }));
    };
    if (!s.told) session.unlocks();
    return session;
  };

  // Believable saves for "Jump to", made by playing the real thing with a simulated player.
  Shift.preset = (name, seed = 20261225) => {
    const session = Shift.createSession(null, seed);
    const modes = Shift.modes;
    const plan = [];
    if (name === 'day2') plan.push(modes[0], modes[0], modes[2] || modes[0]);
    if (name === 'week3') {
      for (let i = 0; i < 9; i++) {
        plan.push(modes[0]);
        if (i >= 2 && modes.length > 1) plan.push(modes[1 + (i - 2) % (modes.length - 1)]);
      }
    }
    let x = 7;
    const chance = () => (x = (x * 16807) % 2147483647) / 2147483647;
    for (const mode of plan) {
      session.state.mode = mode.id;
      session.start();
      const g = session.game();
      const skill = name === 'day2' ? .62 : .8;
      let q = g.question();
      while (q) {
        const item = mode.item(q.id);
        const had = g.state.items[q.id];
        // What was missed once tends to be missed again, the same way: that is what makes a mix-up.
        const right = !(had?.missed && chance() < .5) && chance() < Math.min(.96, skill + (had?.seen || 0) * .06 - q.level * .07);
        if (mode.answerType === 'typed') {
          const other = mode.item(had?.lastPick) || mode.items().find(i => i.family === item.family && i.id !== item.id) || item;
          session.answer(right ? item.name : other.name);
        } else session.answer(right ? q.answer : (q.options.includes(had?.lastPick) && had.lastPick !== q.answer ? had.lastPick : q.options.find(k => k !== q.answer)) ?? null);
        q = session.advance();
      }
      g.current = null;
    }
    session.state.mode = modes[0].id;
    session.state.introSeen = plan.length > 0;
    if (['round1', 'lib50', 'lib500', 'unfinished'].includes(name)) flowSave(session, name, chance);
    return session.state;
  };

  // The states the library flow is looked at in: a first round played, then as much more as the name says.
  function flowSave(session, name, chance) {
    const s = session.state;
    Object.assign(s, { name: 'Sam', introSeen: true, mode: Shift.modes[0].id, set: 'everyday' });
    const play = (limit = Infinity) => {
      session.start();
      const g = session.game();
      for (let q = g.question(), i = 0; q && i < limit; i++) {
        session.answer(chance() < .7 ? q.answer : q.options.find(k => k !== q.answer));
        q = session.advance();
      }
      return g;
    };
    s.last = (g => ({ mode: g.mode.id, set: g.setId, answers: g.current.answers }))(play());
    const target = { lib50: 50, lib500: 500 }[name];
    if (target) {
      const lib = session.library();
      // A car is named in the game that asks for it: Challenge, or Classics.
      const items = car => {
        const mode = Shift.modes.find(m => m.adds && m.item(car.id));
        return (s.modes[mode.id] ||= { seed: s.seed, round: 0, items: {}, recent: [], by: {} }).items;
      };
      const rec = right => ({ seen: 1, right, level: right, due: 3, missed: !right, lastPick: null, close: false, at: ++s.seq });
      const order = [...lib.cars].sort((a, b) => (a.tier || 0) - (b.tier || 0) || Shift.hash(a.id) - Shift.hash(b.id));
      let owned = lib.count().in, met = Math.round(target / 5);
      for (const car of order) {
        if (lib.state(car.id) === 'in') continue;
        if (owned < target) { items(car)[car.id] = rec(1); s.joined[car.id] = s.seq; owned++; }
        else if (met > 0 && lib.state(car.id) === 'unseen') { items(car)[car.id] = rec(0); met--; }
      }
      // Some pages filled in all the way, by the other modes.
      const now = session.library();
      const full = new Set(order.filter(c => now.state(c.id) === 'in').filter((c, i) => i % 6 === 0).map(c => c.id));
      for (const mode of Shift.modes) {
        if (mode.adds) continue;
        for (const item of mode.items()) {
          const id = item.carId || now.idsFor(item.car.key)[0];
          if (!full.has(id)) continue;
          (s.modes[mode.id] ||= { seed: s.seed, round: 0, items: {}, recent: [], by: {} }).items[item.id] = rec(1);
        }
      }
      for (let i = 1; i < 8; i++) s.log.push({ mode: Shift.modes[0].id, set: 'all', score: 7 + i % 4, total: 12, named: { cars: Math.round(target * (i + 1) / 8) }, maker: Math.round(target * (i + 1) / 7) });
      s.set = 'all';
    }
    if (name === 'unfinished') play(4);
    s.seenMenu = s.seenLibrary = s.seq;
  }
})(typeof window === 'undefined' ? globalThis : window);
