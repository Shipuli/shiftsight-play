// Round logic for any mode and set. No DOM, no storage. Each item has a level that sets how close its wrong options
// are: a right answer moves it up and spaces it out, a wrong one moves it down and brings it back a few rounds on.
// Missed again and again it waits longer each time, so a few hard cars never take over. A car is asked about once in a
// round, and cars seen lately, as a question or as a wrong answer, wait their turn while there are others.
(root => {
  const Shift = root.Shift;
  const roundSize = 12;
  const gaps = [5, 12, 30];
  const again = { missed: 2, known: 2 }; // the most repeats of each kind in one round
  const missGaps = [2, 4, 8]; // rounds until a missed car returns, by how many times in a row it was missed
  const FULL = 600; // right answers in one game after which every question is as hard as it gets (60% of a small game)
  // Rare cars are earned by playing. From how many cars named on, how many new rare and mythical ones a round holds:
  // 0.1 is one in ten rounds. Between them, never more than SPARE a round because the ordinary ones ran out.
  const RARITY = [[0, 0, 0], [40, .33, 0], [150, .75, .1], [400, 1.5, .25], [800, 3, .6], [1200, 3, 2]], SPARE = 3, MANY = 400;
  // Raise it when the way rounds are put together changes: one planned the old way, kept in a save, is then planned again.
  const RULES = 3;
  const memory = 120; // names shown lately, so wrong options take turns

  // state is the mode's knowledge (shared by all sets); state.by[setId] holds that set's plan and current round.
  // lately: the cars asked most recently in any mode (kept by the session). known(): how many cars the player has named.
  // have(id): the car is already the player's. A round on a chosen part asks for the others first.
  Shift.createRounds = ({ mode, state, setId = 'all', seed = 1, have = null, lately = [], known: got = () => 0 }) => {
    const all = mode.items();
    const pool = Shift.pool(mode, setId);
    const inPool = new Set(pool.map(i => i.id));
    const top = mode.levels.length - 1;
    const typed = mode.answerType === 'typed';
    const size = Math.min(roundSize, pool.length);
    const s = state || { seed, round: 0, items: {}, recent: [], by: {} };
    const slotState = s.by[setId] || (s.by[setId] = { plan: null, current: null });
    const game = { mode, setId, size, state: s };
    Object.defineProperty(game, 'current', { get: () => slotState.current, set: v => { slotState.current = v; } });

    function random() {
      s.seed = (s.seed + 0x6D2B79F5) | 0;
      let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
    }
    function shuffled(list) {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    }
    const record = id => s.items[id];
    const rareness = item => ({ Rare: 1, Mythical: 2 })[item.rarity || item.photo?.rarity] || 0;
    const chances = () => RARITY.findLast(([named]) => got() >= named).slice(1);
    // Too rare for how much has been played. One met before that was so does not come back until then either.
    // In a part with little else there is nothing to wait for.
    const plenty = pool.filter(i => !rareness(i)).length >= roundSize;
    const early = item => { const n = rareness(item); return plenty && n > 0 && !chances()[n - 1]; };
    // Of the cars that come back, one rare one a round, until there are many of them.
    const oneRare = (had = 0) => id => !plenty || got() >= MANY || !rareness(mode.item(id)) || had++ < 1;
    const seenIds = () => Object.keys(s.items).filter(id => inPool.has(id));
    const askedIds = () => seenIds().filter(id => !early(mode.item(id)));
    // A missed car whose wait is over by the next round, longest waiting first.
    const waiting = id => record(id)?.missed && record(id).due > s.round + 1;
    const carOf = id => { const item = mode.item(id); return item.carId || item.car.key || id; };
    const onePerCar = ids => { const had = new Set(); return ids.filter(id => !had.has(carOf(id)) && had.add(carOf(id))); };
    const dueMisses = ids => onePerCar(ids.filter(id => record(id)?.missed && !waiting(id)).sort((a, b) => record(a).due - record(b).due))
      .filter(oneRare()).slice(0, Math.min(again.missed, size));

    // How hard the player should have it, 0 to 2, growing with what they know: quickly at first, then slowly. What was
    // got right in this game counts most; cars named elsewhere give a head start of at most halfway. A good run asks
    // for more at once, and a bad one eases off.
    const rate = n => s.recent.length >= n ? s.recent.slice(-n).filter(Boolean).length / n : null;
    function skill() {
      const full = Math.min(FULL, all.length * .6);
      const know = Math.max(Object.values(s.items).filter(r => r.right).length, Math.min(got() / 3, full / 4));
      const grown = Math.min(2, 2 * Math.sqrt(know / full));
      const run = rate(24) >= .9 ? 2 : rate(12) >= .75 ? 1 : 0;
      return rate(12) !== null && rate(12) < .5 ? Math.max(0, grown - .75) : Math.max(grown, run);
    }
    // In between two levels, some questions are of the one and some of the other.
    const levelFor = rec => {
      const base = Math.floor(skill() + random());
      return Math.min(top, !rec ? base : Math.max(rec.level, rec.missed ? base - 1 : base));
    };

    // How far apart two cars are in time. A wrong option from another era would give the answer away.
    const apart = (a, b) => a.car.start && b.car.start ? Math.abs(a.car.start - b.car.start) : 0;
    const fair = (item, other) => other.id !== item.id && !(Shift.sharesPhoto && Shift.sharesPhoto(item, other));
    const near = item => other => fair(item, other) && apart(item, other) <= Shift.ERA_SPAN;

    // Familiar cars first: the pool widens as more are answered right. Items without a tier are always open.
    const tier = item => item.tier || 0;
    // Cars never sold here wait until there is nothing else new to ask.
    const LAST = 3;
    const reach = () => { const n = Math.max(got(), Object.values(s.items).filter(r => r.right).length); return n >= 60 ? 2 : n >= 12 ? 1 : 0; };

    const allowance = () => chances().map(n => Math.floor(n + random()));

    function optionsFor(item, level, mustInclude) {
      const want = mode.optionCount - 1;
      let candidates = pool.filter(near(item));
      const distinct = list => new Set(list.map(mode.answerKey)).size;
      // Wrong answers should be names the player could have heard, while there are enough of those.
      const open = Math.max(tier(item), level >= 2 ? 2 : reach());
      const familiar = candidates.filter(o => tier(o) <= open || o.id === mustInclude || mode.answerKey(o) === mustInclude);
      if (distinct(familiar) > want * 2) candidates = familiar;
      // A small set borrows the nearest cars outside it, never ones from another era.
      if (distinct(candidates) < want + 1) {
        const outside = all.filter(near(item)).filter(o => !inPool.has(o.id)).sort((a, b) => apart(item, a) - apart(item, b));
        candidates = candidates.concat(outside.slice(0, 40));
      }
      if (mode.build) {
        // The other car on screen is never rarer than the one asked about, or it would be seen before its time.
        const plain = candidates.filter(o => rareness(o) <= rareness(item));
        if (plain.length > want * 2) candidates = plain;
        // Two cars side by side are both asked about: neither comes back in another pair of the round.
        let busy = new Set();
        if (mode.answerType === 'photo' && slotState.current) {
          const c = slotState.current;
          busy = new Set([...c.slots.filter(x => x.id !== item.id).map(x => carOf(x.id)), ...c.answers.flatMap(a => a?.options || [])]);
          const free = candidates.filter(o => !busy.has(carOf(o.id)));
          if (free.length > want * 2) candidates = free;
        }
        const built = mode.build(item, level, { candidates, busy, shuffled, mustInclude, skill: skill() });
        return { answer: built.answer, options: shuffled(built.options) };
      }
      const correct = mode.answerKey(item);
      const labels = new Set([mode.option(correct).label]);
      const picks = [];
      const allowed = new Set(candidates.map(mode.answerKey));
      const add = key => {
        if (picks.length >= want || key === correct || !allowed.has(key)) return;
        const option = mode.option(key);
        if (option && !labels.has(option.label)) { labels.add(option.label); picks.push(key); }
      };
      // What was picked for it last time comes back as an option: that is the difference to learn.
      if (mustInclude) add(mustInclude);
      // Names not shown lately come first, wherever the mode has no preference of its own.
      const uses = new Map();
      for (const key of s.shown || []) uses.set(key, (uses.get(key) || 0) + 1);
      const count = x => uses.get(typeof x === 'object' ? mode.answerKey(x) : x) || 0;
      const inTurn = list => shuffled(list).sort((a, b) => count(a) - count(b));
      mode.distractors(item, level, { items: candidates, shuffled: inTurn, skill: skill() }).some(key => (add(key), picks.length >= want));
      if (picks.length < want) shuffled(candidates.map(mode.answerKey)).forEach(add);
      // Nothing from its own time at all: the nearest there is, so there is still a choice.
      if (!picks.length) {
        const nearest = all.filter(o => fair(item, o)).sort((a, b) => apart(item, a) - apart(item, b)).map(mode.answerKey);
        nearest.slice(0, 40).forEach(k => allowed.add(k));
        nearest.some(k => (add(k), picks.length >= 1));
      }
      return { answer: correct, options: shuffled([correct, ...picks]) };
    }

    const fill = !!have && mode.adds && setId !== 'all';
    function planRound() {
      if (fill) return planFill();
      const missed = dueMisses(askedIds());
      const used = new Set(missed);
      const cars = new Set(missed.map(carOf));
      // One question about a car in a round. Only a part too small for that asks a second one about some.
      const take = (ids, count, again = false) => {
        const got = [];
        for (const id of ids) {
          if (got.length >= count) break;
          if (used.has(id) || !again && cars.has(carOf(id))) continue;
          used.add(id); cars.add(carOf(id)); got.push(id);
        }
        return got;
      };
      const known = () => shuffled(askedIds().filter(id => !record(id).missed).filter(id => !rareness(mode.item(id)) || oneRare([...used].filter(x => rareness(mode.item(x))).length)(id))).sort((a, b) => record(a).due - record(b).due);
      const due = take(known().filter(id => record(id).due <= s.round + 1), Math.min(again.known - 1, size - used.size));
      const last = take(known().filter(id => record(id).level > 0 && record(id).due <= s.round + 1), Math.min(1, size - used.size));
      let unseen = shuffled(pool.filter(item => !record(item.id)));
      const fresh = [];
      if (s.round === 0) {
        const families = new Set();
        fresh.push(...take(unseen.filter(i => i.starter && !rareness(i) && tier(i) < 2 && !families.has(i.family) && families.add(i.family)).map(i => i.id), Math.min(4, size)));
      }
      const wanted = size - missed.length - due.length - last.length;
      // Only the familiar ones while they last.
      let open = reach();
      // Cars left up to a tier, without the rare ones. The last tier opens only when there are no questions left at all.
      const leftAt = t => { const left = unseen.filter(i => tier(i) <= t && !used.has(i.id) && !cars.has(carOf(i.id)));
        return t < LAST - 1 ? onePerCar(left.filter(i => !rareness(i)).map(i => i.id)).length : left.length; };
      while (open < LAST && leftAt(open) < wanted - fresh.length) open++;
      unseen = unseen.filter(i => tier(i) <= open);
      // A car asked lately in another game, or a second photo of a car already dealt, waits.
      const recent = new Set(lately), models = new Set([...used].map(id => mode.item(id).car.key));
      const others = unseen.filter(i => !used.has(i.id) && !recent.has(i.car.key) && !models.has(i.car.key) && models.add(i.car.key));
      if (others.filter(i => !rareness(i)).length >= wanted - fresh.length) unseen = others;
      // Two from one group at a time, so a round is mixed.
      const deal = (rare, count) => {
        const groups = new Map(), most = Math.min(wanted, fresh.length + count), had = fresh.length;
        for (const item of unseen) {
          if (rareness(item) !== rare) continue;
          const key = item.group ?? item.family;
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(item.id);
        }
        const order = shuffled([...groups.values()]);
        for (let pass = 0; pass < size && fresh.length < most; pass++) {
          for (const ids of order) {
            if (fresh.length >= most) break;
            fresh.push(...take(ids, Math.min(2, most - fresh.length)));
          }
        }
        return fresh.length - had;
      };
      const first = fresh.length, [rare, mythical] = allowance();
      let special = deal(2, mythical) + deal(1, rare);
      deal(0, wanted);
      // The ordinary ones have run out: a few rare ones, and mythical ones only when those are gone too.
      if (fresh.length < wanted) special += deal(1, SPARE - special);
      if (fresh.length < wanted && !unseen.some(i => rareness(i) === 1 && !used.has(i.id))) deal(2, SPARE - special);
      // A rare one may come at any point of the round.
      fresh.push(...shuffled(fresh.splice(first)));
      // Nothing new left: what was seen longest ago, and only then a missed car before its time.
      const rest = take([...known(), ...askedIds().filter(waiting)], wanted - fresh.length);
      const short = () => wanted - fresh.length - rest.length;
      if (short() > 0) fresh.push(...take(shuffled(pool.filter(i => !record(i.id)).map(i => i.id)), short(), true));
      if (short() > 0) rest.push(...take([...known(), ...seenIds()], short(), true));
      // Cars met before are spread over the round, after a new one where there is one.
      const news = fresh.map(id => ({ id, kind: 'new' }));
      const seen = shuffled([...missed.map(id => ({ id, kind: 'missed' })), ...due.map(id => ({ id, kind: 'known' })), ...rest.map(id => ({ id, kind: 'known' }))]);
      const slots = news.splice(0, 1);
      while (news.length || seen.length) slots.push((random() * (news.length + seen.length) < news.length ? news : seen).shift());
      slots.push(...last.map(id => ({ id, kind: 'step-up' })));
      slotState.plan = { rules: RULES, slots, missed: missed.length, known: due.length + last.length + rest.length, fresh: fresh.length };
    }
    // Every car in this part that is not yours yet comes before any that is, one body type after another.
    function planFill() {
      const open = pool.filter(item => !have(item.id)), plain = open.filter(i => !rareness(i));
      // Rare ones wait here too, unless the part has too little else.
      const wanted = plain.length >= size ? plain : open;
      const missed = dueMisses(shuffled(wanted.filter(i => !early(i))).map(i => i.id)).map(id => mode.item(id));
      const used = new Set(missed.map(i => i.id));
      const groups = new Map();
      for (const item of shuffled(wanted.filter(i => !used.has(i.id))).sort((a, b) => !!waiting(a.id) - !!waiting(b.id) || tier(a) - tier(b))) {
        if (!groups.has(item.family)) groups.set(item.family, []);
        groups.get(item.family).push(item);
      }
      const fresh = [];
      for (let pass = 0; pass < size && used.size < size; pass++) {
        for (const list of groups.values()) if (list[pass] && used.size < size) { used.add(list[pass].id); fresh.push(list[pass]); }
      }
      const rest = shuffled(pool.filter(i => !used.has(i.id))).sort((a, b) => (record(a.id)?.due || 0) - (record(b.id)?.due || 0)).slice(0, size - used.size);
      const slots = [...missed.map(i => ({ id: i.id, kind: 'missed' })), ...fresh.map(i => ({ id: i.id, kind: record(i.id) ? 'known' : 'new' })),
        ...rest.map(i => ({ id: i.id, kind: record(i.id) ? 'known' : 'new' }))];
      slotState.plan = { rules: RULES, slots, missed: missed.length, known: rest.length, fresh: fresh.length };
    }

    function ask() {
      const c = slotState.current;
      const slot = c.slots[c.position];
      const item = mode.item(slot.id);
      const rec = record(slot.id);
      const level = levelFor(rec);
      const built = typed ? { options: [], answer: null } : optionsFor(item, level, rec?.missed ? rec.lastPick : null);
      s.shown = [...(s.shown || []), ...built.options].slice(-memory);
      c.question = { id: slot.id, kind: slot.kind, level, number: c.position + 1, ...built };
    }

    game.next = () => {
      const p = slotState.plan;
      // Planned before something was missed elsewhere: plan again so the miss is in.
      const stale = p && (p.rules !== RULES || p.slots.some(x => !inPool.has(x.id)) || dueMisses(askedIds().filter(id => !(fill && have(id)))).some(id => !p.slots.some(x => x.id === id))
        || fill && p.slots.some(x => x.kind === 'new' && have(x.id)));
      if (!p || stale) planRound();
      return slotState.plan;
    };
    game.stale = () => !slotState.current || slotState.current.slots.some(x => !mode.item(x.id));
    game.start = () => {
      game.next();
      s.round += 1;
      slotState.current = { slots: slotState.plan.slots.map(slot => ({ ...slot })), position: 0, answers: [], done: false };
      slotState.plan = null;
      ask();
      return slotState.current.question;
    };
    game.question = () => slotState.current && !slotState.current.done ? slotState.current.question : null;
    game.answered = () => slotState.current?.answers[slotState.current.position] || null;

    // answer: an option key, typed text for typed modes, or null for "I don't know".
    game.answer = answer => {
      const c = slotState.current;
      const q = c.question;
      if (game.answered()) return game.answered();
      const item = mode.item(q.id);
      const correct = answer !== null && mode.check(item, answer, q);
      const before = record(q.id);
      const rec = s.items[q.id] = before || { seen: 0, right: 0, level: q.level, due: 0, missed: false, lastPick: null, close: false };
      const wasMissed = rec.missed;
      const hardest = typed || (top >= 2 && q.level >= top);
      const picked = correct || answer === null ? null : typed ? mode.pick(item, answer) : answer;
      rec.seen += 1;
      lately.push(item.car.key);
      if (lately.length > 60) lately.splice(0, lately.length - 60);
      s.recent = [...s.recent, correct].slice(-24);
      const result = { id: q.id, correct, picked: typed ? picked : answer, typed: typed ? answer : null, answer: q.answer, options: q.options,
        level: q.level, hardest, rematchWon: correct && wasMissed, partial: null };
      if (!correct && answer !== null) result.partial = mode.partial(item, answer);
      result.credit = mode.credit(item, result, q);

      if (correct) {
        rec.right += 1;
        rec.missed = false;
        rec.misses = 0;
        rec.lastPick = null;
        if (hardest) rec.close = true;
        rec.level = Math.min(top, q.level + 1);
        rec.due = s.round + gaps[Math.min(q.level, gaps.length - 1)];
      } else {
        rec.missed = true;
        rec.lastPick = picked;
        if (hardest) rec.close = false;
        rec.level = Math.max(0, q.level - 1);
        rec.misses = (rec.misses || 0) + 1;
        rec.due = s.round + missGaps[Math.min(rec.misses, missGaps.length) - 1];
      }
      c.answers[c.position] = result;
      return result;
    };

    // Moves on. Returns the next question, or null when the round is over.
    game.advance = () => {
      const c = slotState.current;
      if (!game.answered()) return c.question;
      if (c.position + 1 < c.slots.length) {
        c.position += 1;
        ask();
        return c.question;
      }
      c.done = true;
      return null;
    };
    game.pips = () => slotState.current.slots.map((slot, i) => {
      const a = slotState.current.answers[i];
      return a ? (a.correct ? 'right' : 'wrong') : i === slotState.current.position ? 'now' : 'ahead';
    });
    return game;
  };
  Shift.roundSize = roundSize;
})(typeof window === 'undefined' ? globalThis : window);
