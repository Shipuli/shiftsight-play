// Photo, pick the name. Also home of the car helpers the typed photo mode uses.
(root => {
  const Shift = root.Shift;
  let list = null;
  const items = () => list || (list = root.CARS.filter(Shift.askable).map(c => {
    const car = Shift.catalog.carFacts(c.make, c.model, { type: c.type, start: c.start, end: c.end });
    if (/^(dual |single |tri |quad )?electric/i.test(c.engine || '')) car.fuel = 'Electric';
    return { ...c, family: c.type, starter: c.wellKnown, car: { ...car, tier: c.tier || 0 } };
  }));
  const closeness = (a, b) => (a.group === b.group ? 8 : 0) + (a.make === b.make ? 5 : 0) + (a.type === b.type ? 4 : 0) +
    (Math.abs(a.start - b.start) <= 4 ? 1 : 0);
  let turn = 0;
  const cars = Shift.cars = {
    collection: { id: 'cars', noun: ['car', 'cars'], can: 'you can name' },
    items,
    teach(c, result) {
      const generation = Shift.catalog.forCar(c);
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

  // Photo, four names. Challenge asks today's cars and Classics the old ones, so neither gives the other away.
  const pick = {
    ...cars,
    adds: true,
    levels: ['Mixed', 'Same body type', 'Near twins'],
    distractors(car, level, { items, shuffled, skill = 0 }) {
      const others = shuffled(items.filter(o => o.id !== car.id && !(o.make === car.make && o.model === car.model) && !Shift.sharesPhoto(car, o)));
      if (level === 0) {
        const seen = new Set([car.type]);
        return [...others.filter(o => !seen.has(o.type) && seen.add(o.type)), ...others.filter(o => o.type !== car.type)].map(o => o.id);
      }
      // Then all of one body type, with first one and later two from the same maker, so the badge alone is not enough.
      if (level === 1) {
        const type = others.filter(o => o.type === car.type), mates = type.filter(o => o.make === car.make).slice(0, skill >= 1 ? 2 : 1);
        return [...mates, ...type.filter(o => o.make !== car.make), ...type].map(o => o.id);
      }
      // At last every name is the same maker's, as far as it has them, and the model is all that is tested. Out of its
      // six nearest, so it is not always the same three.
      const near = others.sort((a, b) => (b.make === car.make) - (a.make === car.make) || closeness(car, b) - closeness(car, a));
      const twins = near.filter(o => o.make === car.make).slice(0, 6);
      return [...shuffled(twins).sort((a, b) => (b.type === car.type) - (a.type === car.type)), ...near].map(o => o.id);
    },
    option(id) { const c = this.item(id); return c && { label: c.name, photo: c }; },
    prompt: c => ({ photos: [c] }),
    ask: (c, level) => ({ title: level === 2 ? 'Which one is it?' : 'Which car is this?', sub: level === 2 ? 'Near twins' : level === 1 ? 'All the same body type' : '' })
  };
  Shift.mode({ ...pick, id: 'challenge', name: 'Challenge', description: 'See a photo and pick the car from four names.', items: () => items().filter(c => !c.classic) });
  Shift.mode({ ...pick, id: 'classics', name: 'Classics', description: 'The same game with cars from before 2000.', items: () => items().filter(c => c.classic) });
})(typeof window === 'undefined' ? globalThis : window);
