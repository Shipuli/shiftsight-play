// Photo, pick the name. Also home of the car helpers the typed photo mode uses.
(root => {
  const Shift = root.Shift;
  const items = () => root.CARS.filter(Shift.askable).map(c => {
    const car = Shift.catalog.carFacts(c.make, c.model, { type: c.type, start: c.start, end: c.end });
    if (/^(dual |single |tri |quad )?electric/i.test(c.engine || '')) car.fuel = 'Electric';
    return { ...c, family: c.type, starter: c.wellKnown, car: { ...car, tier: c.tier || 0 } };
  });
  const closeness = (a, b) => (a.group === b.group ? 8 : 0) + (a.make === b.make ? 5 : 0) + (a.type === b.type ? 4 : 0) +
    (Math.abs(a.start - b.start) <= 4 ? 1 : 0);
  // A classic among modern cars would give itself away, so wrong answers come from its own era when there are enough.
  const classic = c => c.start < 2000 && (c.end || 9999) < 2014;
  const sameEra = (car, others) => { const near = others.filter(o => classic(o) === classic(car)); return near.length >= 12 ? near : others; };
  let turn = 0;
  const cars = Shift.cars = {
    collection: { id: 'cars', noun: ['car', 'cars'], can: 'you can name' },
    items,
    teach(c, result) {
      const generation = Shift.catalog.generation(c.car.key, c.start);
      turn = result ? result.level + c.name.length : turn;
      return { title: c.name, photo: c, cue: c.cue || '', meta: [c.type, Shift.years(c.start, c.end)].filter(Boolean).join(', '),
        fact: Shift.factLine(generation, turn), key: c.car.key };
    },
    // Which parts of knowing the car this answer showed.
    credit(c, result, q) {
      const makeOf = id => this.item(id)?.make;
      const sameMake = !!result.picked && makeOf(result.picked) === c.make;
      if (result.correct) return { maker: true, model: true };
      if (sameMake || result.partial) return { maker: true, model: false };
      return { maker: false, model: false };
    },
    side(id) { const c = this.item(id); return c && this.teach(c); },
    partial(c, id) { return this.item(id)?.make === c.make ? { part: 'maker', text: `Right maker. It is the ${c.model}.` } : null; }
  };

  Shift.mode({
    ...cars,
    id: 'challenge', adds: true, name: 'Challenge', description: 'See a photo and pick the car from four names.',
    levels: ['Mixed', 'Same body type', 'Near twins'],
    distractors(car, level, { items, shuffled }) {
      const others = sameEra(car, shuffled(items.filter(o => o.id !== car.id && !(o.make === car.make && o.model === car.model) && !Shift.sharesPhoto(car, o))));
      if (level === 0) {
        const seen = new Set([car.type]);
        return [...others.filter(o => !seen.has(o.type) && seen.add(o.type)), ...others.filter(o => o.type !== car.type)].map(o => o.id);
      }
      // Closer up, other cars of the same maker come first, so the model is what is tested.
      if (level === 1) {
        return others.filter(o => o.type === car.type).sort((a, b) => (b.make === car.make) - (a.make === car.make)).map(o => o.id);
      }
      return others.sort((a, b) => (b.make === car.make) - (a.make === car.make) || closeness(car, b) - closeness(car, a)).map(o => o.id);
    },
    option(id) { const c = this.item(id); return c && { label: c.name, photo: c }; },
    prompt: c => ({ photos: [c] }),
    ask: (c, level) => ({ title: level === 2 ? 'Which one is it?' : 'Which car is this?', sub: level === 2 ? 'Near twins' : level === 1 ? 'All the same body type' : '' })
  });
})(typeof window === 'undefined' ? globalThis : window);
