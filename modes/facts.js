// The two modes built from the fact registry (../facts.js). Only cars whose photo matches one generation clearly.
(root => {
  const Shift = root.Shift;
  let pictured = null;
  const cars = () => pictured || (pictured = root.CARS.filter(Shift.askable).map(c => {
    const car = Shift.catalog.carFacts(c.make, c.model, { type: c.type, start: c.start, end: c.end });
    const generation = Shift.catalog.forCar(c);
    return { id: c.id, name: c.name, photo: c, type: c.type, car, generation, tier: c.tier || 0, values: new Map() };
  }));
  const factOf = item => Shift.facts.find(f => f.id === item.fact);
  // One car's value of one fact, worked out once.
  const valueOf = (fact, c) => { if (!c.values.has(fact)) c.values.set(fact, Shift.factOf(fact, c.generation)); return c.values.get(fact); };
  let byId = null;
  const carById = id => (byId || (byId = new Map(cars().map(c => [c.id, c])))).get(id);
  const reveal = item => {
    const fact = factOf(item);
    return { title: Shift.factText(fact, item.value), lead: 'It is', note: 'About the figure', photo: item.photo, cue: fact.id === 'start' ? item.photo.classic ? 'The year it went on sale.' : 'First year of this generation.' : '',
      meta: fact.generation || item.value.min === item.value.max ? '' : 'Across all versions', key: item.car.key };
  };
  const base = {
    // A value or a yes/no matchup is not a second thing to set side by side.
    compare: false,
    fills: item => factOf(item).part === 'engine' ? 'engine' : 'facts',
    credit: (item, result) => ({ [factOf(item).part]: result.correct, ['fact:' + item.fact]: result.correct }),
    learned: item => ({ name: item.carName, line: `${factOf(item).label}: ${Shift.factText(factOf(item), item.value)}`, photo: item.photo }),
    teach: reveal
  };
  // A name that says the answer: Fiat Panda (1980), Mercedes-Benz 190 E 2.3, Ford V8.
  const told = (fact, c, value) => fact.id === 'start' ? /\b(19|20)\d\d\b/.test(c.name) : c.name.toLowerCase().split(/[\s-]+/).join(' ').includes(Shift.factText(fact, value).toLowerCase().replace(/ l$/, '').replace(/-/g, ' '));
  const itemsFor = test => Shift.facts.flatMap(fact => { const had = new Set(); return [...cars()].sort((a, b) => fact.once ? a.tier - b.tier : 0).map(c => {
    const value = valueOf(fact, c), once = fact.once?.(c.generation);
    if (!value || fact.rare?.(value, c) === false || had.has(once) || told(fact, c, value)) return null;
    if (once) had.add(once);
    return test(fact, value) && { tier: c.tier, id: `${fact.id}:${c.id}`, name: `${c.name}: ${fact.label.toLowerCase()}`, carName: c.name,
      carId: c.id, fact: fact.id, value, photo: c.photo, car: c.car, family: fact.label, group: fact.id + c.type, starter: c.photo.wellKnown };
  }).filter(Boolean); });

  // One car, pick the value.
  const options = (item, level) => {
    const fact = factOf(item);
    if (fact.kind === 'category') {
      const excluded = [item.value.value, ...(fact.overlaps[item.value.value] || [])];
      return (fact.near?.[item.value.value] || fact.values).filter(v => !excluded.includes(v));
    }
    const truth = fact.ask.value(item.value.min, item.value.max);
    const list = fact.ask.candidates === 'years' ? Array.from({ length: 31 }, (_, i) => truth - 15 + i).filter(y => y <= 2026) : fact.ask.candidates;
    const picks = [];
    const shown = new Set([fact.show(truth, truth)]);
    const gap = fact.ask.gaps[level];
    for (const v of [...list].sort((a, b) => Math.abs(a - truth) - Math.abs(b - truth))) {
      const far = Shift.clearlyNot(fact, v, item.value, gap) && picks.every(p => Math.abs(p - v) >= (fact.ask.relative ? v * gap / 2 : gap));
      if (far && !shown.has(fact.show(v, v))) { picks.push(v); shown.add(fact.show(v, v)); }
    }
    return picks;
  };
  Shift.mode({
    ...base,
    id: 'specs', name: 'Specs', description: 'See a car and answer one fact about it.',
    collection: { id: 'specs', noun: ['fact', 'facts'], can: 'you know' },
    levels: ['Wide apart', 'Closer', 'Close'],
    items: () => itemsFor((fact, value) => fact.ask && (fact.kind === 'category' || fact.ask.value(value.min, value.max) !== null)),
    build(item, level, { shuffled }) {
      const fact = factOf(item);
      const answer = `${item.fact}=${fact.kind === 'category' ? item.value.value : fact.ask.value(item.value.min, item.value.max)}`;
      const wrong = options(item, level);
      return { answer, options: [answer, ...(fact.kind === 'category' && !(level === 2 && fact.near) ? shuffled(wrong) : wrong).slice(0, 3).map(v => `${item.fact}=${v}`)] };
    },
    option(key) {
      const [id, v] = key.split('=');
      const fact = Shift.facts.find(f => f.id === id);
      return fact && { label: fact.kind === 'number' ? fact.show(+v, +v) : fact.show(v) };
    },
    prompt: item => ({ photos: [item.photo], revealed: true, caption: item.carName }),
    ask: item => ({ title: item.fact === 'start' && item.photo.classic ? 'When did this car arrive?' : factOf(item).ask.question, sub: '' }),
    side(key) { const o = this.option(key); return o && { title: o.label, photo: null, cue: '', meta: '' }; }
  });

  // Two cars, pick the one. The winner beats the other in every version of both.
  const rivals = (item, gap) => {
    const fact = factOf(item);
    return cars().filter(o => o.id !== item.carId && o.car.key !== item.car.key && !(item.carId && Shift.sharesPhoto(carById(item.carId).photo, o.photo))).map(o => ({ o, value: valueOf(fact, o) }))
      .filter(x => x.value && (Shift.beats(fact, item.value, x.value, gap) || Shift.beats(fact, x.value, item.value, gap)));
  };
  Shift.mode({
    ...base,
    id: 'versus', name: 'Head to head', description: 'Two cars. Which has more, or came first?',
    collection: { id: 'versus', noun: ['matchup', 'matchups'], can: 'you can call' },
    promptType: 'none', answerType: 'photo', optionCount: 2, levels: ['Wide apart', 'Closer', 'Close'],
    items: () => itemsFor((fact, value) => fact.compare && cars().some(o => { const v = valueOf(fact, o); return v && (Shift.beats(fact, value, v, fact.compare.gaps.at(-1)) || Shift.beats(fact, v, value, fact.compare.gaps.at(-1))); })),
    build(item, level, { candidates, busy, shuffled }) {
      const fact = factOf(item);
      const near = new Set(candidates.map(i => i.carId));
      // Even when the choice is small, a rarer car than the one asked about comes only if there is no other.
      const rare = c => Math.min(2, Shift.rarities.indexOf(c.photo.rarity));
      const ordinary = list => { const some = list.filter(x => rare(x.o) >= rare(item)); return some.length ? some : list; };
      let found = [];
      for (let l = level; l < fact.compare.gaps.length && !found.length; l++) {
        const all = rivals(item, fact.compare.gaps[l]);
        found = all.filter(x => near.has(x.o.id));
        if (!found.length && l === fact.compare.gaps.length - 1) { found = ordinary(all.filter(x => !busy.has(x.o.id))); if (!found.length) found = ordinary(all); }
      }
      // At the closer levels the rival is one the gap only just separates.
      const gapTo = x => Math.abs((x.value.min + x.value.max) - (item.value.min + item.value.max));
      const pick = level === 0 ? shuffled(found)[0] : shuffled(shuffled(found).sort((a, b) => gapTo(a) - gapTo(b)).slice(0, 4))[0];
      const answer = Shift.beats(fact, item.value, pick.value, fact.compare.gaps.at(-1)) ? item.carId : pick.o.id;
      return { answer, options: [item.carId, pick.o.id] };
    },
    check: (item, answer, q) => answer === q.answer,
    option: id => { const c = carById(id); return c && { label: c.name, photo: c.photo }; },
    prompt: () => ({}),
    ask: item => ({ title: factOf(item).compare.question, sub: '' }),
    // Says both values, so the gap is what is learned.
    teach(item, result) {
      const fact = factOf(item);
      const ids = result ? [result.answer, result.options.find(id => id !== result.answer)] : [item.carId];
      const line = id => { const c = carById(id); return c && `${c.name}: ${Shift.factText(fact, valueOf(fact, c))}`; };
      const value = id => { const c = carById(id); return c ? Shift.factText(fact, valueOf(fact, c)) : ''; };
      const winner = carById(ids[0]);
      return { ...reveal(item), title: winner?.name || item.carName, lead: 'It is the', cue: ids[1] ? `${line(ids[0])}. ${line(ids[1])}.` : '', meta: '',
        values: Object.fromEntries(ids.filter(Boolean).map(id => [id, value(id)])) };
    },
    cell: item => ({ label: item.name, photo: item.photo }),
    side(id) { const c = carById(id); return c && { title: c.name, photo: c.photo, cue: '', meta: '' }; }
  });
})(typeof window === 'undefined' ? globalThis : window);
