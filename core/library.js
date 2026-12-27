// Your library: every car a photo question may ask about, and what the player has of it. No DOM.
// A car is 'in' once it has been named from its photo (a mode with adds: true), for good. It is 'met' once the
// player has been shown it, and 'unseen' until then. Its page has parts; other modes fill those (mode.fills) and
// never add a car. Every count on screen comes from here, so they add up.
(root => {
  const Shift = root.Shift;
  // FNV-1a. The order of unseen cars, so their place says nothing about their name (images.py packs greys the same way).
  Shift.hash = text => { let h = 2166136261; for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };
  // How rare a car is (content/rarity.txt), the rarest first.
  Shift.rarities = ['Mythical', 'Rare', 'Uncommon', 'Common'];
  Shift.plural = name => name + 's';
  const PARTS = { name: 'Name', maker: 'Maker', engine: 'Engine', facts: 'Other facts' };

  let catalogue = null;
  // The cars, and which parts each one's page has: worked out once from the registered modes.
  function book() {
    if (catalogue) return catalogue;
    const adding = Shift.widest(Shift.modes.filter(m => m.adds));
    const cars = adding.items();
    const byId = new Map(cars.map(c => [c.id, c]));
    const byKey = new Map();
    for (const c of cars) byKey.set(c.car.key, [...(byKey.get(c.car.key) || []), c.id]);
    const carsOf = (mode, item) => mode.adds ? [item.id] : item.carId ? (byId.has(item.carId) ? [item.carId] : []) : byKey.get(item.car.key) || [];
    const has = new Map(cars.map(c => [c.id, new Set(['name', 'maker'])]));
    const fillable = new Map();
    for (const mode of Shift.modes) {
      if (mode.adds) continue;
      const mine = new Set();
      fillable.set(mode.id, mine);
      for (const item of mode.items()) for (const id of carsOf(mode, item)) { has.get(id).add(mode.fills(item)); mine.add(id); }
    }
    return catalogue = { cars, byId, byKey, carsOf, has, fillable };
  }

  Shift.library = state => {
    const { cars, byId, byKey, carsOf, has, fillable } = book();
    const info = new Map();
    const of = id => info.get(id) || (info.set(id, { named: 0, at: Infinity, met: false, filled: new Set(), engine: new Set(), facts: new Set(), by: new Set() }), info.get(id));
    for (const mode of Shift.modes) {
      for (const [itemId, rec] of Object.entries(state.modes[mode.id]?.items || {})) {
        const item = mode.item(itemId);
        if (!item) continue;
        for (const id of carsOf(mode, item)) {
          const x = of(id);
          x.met = true;
          if (!rec.right) continue;
          if (mode.adds) {
            x.named += rec.right;
            if (mode.answerType === 'typed') x.typed = true;
            x.at = Math.min(x.at, rec.at || 0);
            continue;
          }
          const part = mode.fills(item);
          x.filled.add(part);
          x.by.add(mode.id);
          const fact = item.fact && Shift.facts.find(f => f.id === item.fact);
          if (item.fact && !fact) x.facts.add('Its story, from Trivia');
          if (fact) x[part === 'engine' ? 'engine' : 'facts'].add(`${fact.label}: ${Shift.factText(fact, item.value)}`);
          else if (item.engine) x.engine.add(item.engine);
        }
      }
    }
    for (const id of Object.keys(state.shown || {})) if (byId.has(id)) of(id).met = true;

    const lib = { cars, total: cars.length, car: id => byId.get(id), idsFor: key => byKey.get(key) || [] };
    lib.state = id => { const x = info.get(id); return x?.named ? 'in' : x?.met ? 'met' : 'unseen'; };
    // Its name was typed from the photo alone, with nothing to choose from. A mark of its own; it changes no other count.
    lib.typed = id => !!info.get(id)?.typed;
    lib.joinedAt = id => lib.state(id) === 'in' ? state.joined?.[id] ?? info.get(id).at : 0;
    lib.parts = id => {
      const x = info.get(id), car = byId.get(id), mine = lib.state(id) === 'in';
      return Object.keys(PARTS).filter(p => has.get(id).has(p)).map(p => {
        const filled = p === 'name' ? mine : p === 'maker' ? mine || !!x?.filled.has('maker') : !!x?.filled.has(p);
        const value = !filled ? '' : p === 'name' ? `Named ${x.named} ${x.named === 1 ? 'time' : 'times'}` : p === 'maker' ? car.make : [...x[p]].join(', ');
        return { id: p, label: PARTS[p], filled, value };
      });
    };
    // Naming a car already tells its maker, so only a page with more to find out can be completed.
    lib.canComplete = id => has.get(id).size > 2;
    lib.complete = id => lib.canComplete(id) && lib.state(id) === 'in' && lib.parts(id).every(p => p.filled);
    lib.count = (list = cars) => {
      const n = { total: list.length, in: 0, met: 0, unseen: 0, complete: 0, typed: 0 };
      for (const c of list) { n[lib.state(c.id)]++; if (lib.complete(c.id)) n.complete++; if (lib.typed(c.id)) n.typed++; }
      return n;
    };
    // How much of the whole game is done: every part of every page. Naming all the cars is only a good half of it.
    lib.progress = () => {
      let done = 0, total = 0;
      for (const c of cars) {
        const parts = has.get(c.id), x = info.get(c.id), mine = !!x?.named;
        total += parts.size;
        if (!x) continue;
        for (const p of parts) if (p === 'name' ? mine : p === 'maker' ? mine || x.filled.has(p) : x.filled.has(p)) done++;
      }
      return { done, total, share: total ? done / total : 0 };
    };
    // by: 'type', 'make' or 'rarity'. Every car is in exactly one group of each.
    lib.groups = by => {
      const out = new Map();
      for (const c of cars) {
        const name = c[by] || 'Other';
        if (!out.has(name)) out.set(name, []);
        out.get(name).push(c);
      }
      return [...out].map(([name, list]) => ({ id: `${by}:${name}`, by, name, label: by === 'type' ? Shift.plural(name) : name, cars: list, ...lib.count(list) }));
    };
    // Yours first (newest first), then met, then the unseen in an order that gives nothing away.
    const rank = { in: 0, met: 1, unseen: 2 };
    lib.sort = list => [...list].sort((a, b) => rank[lib.state(a.id)] - rank[lib.state(b.id)] || lib.joinedAt(b.id) - lib.joinedAt(a.id) || Shift.hash(a.id) - Shift.hash(b.id));
    lib.latest = n => cars.filter(c => lib.state(c.id) === 'in').sort((a, b) => lib.joinedAt(b.id) - lib.joinedAt(a.id)).slice(0, n);
    // For a mode that fills pages: how many of the pages it can fill it has filled.
    lib.pages = modeId => {
      const mine = fillable.get(modeId) || new Set();
      let done = 0;
      for (const id of mine) if (info.get(id)?.by.has(modeId)) done++;
      return { done, total: mine.size };
    };
    return lib;
  };
})(typeof window === 'undefined' ? globalThis : window);
