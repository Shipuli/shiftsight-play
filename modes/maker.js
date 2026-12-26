// Model name, pick the maker. Data: ../data/maker.js, made by ../make-data.mjs from the app's own code.
(root => {
  const Shift = root.Shift;
  let types = null, starters = null;
  const overlap = (a, b) => {
    let shared = 0;
    for (const t of a) if (b.has(t)) shared++;
    return shared ? shared / (a.size + b.size - shared) : 0;
  };
  Shift.mode({
    id: 'maker', fills: () => 'maker', name: 'Maker', description: 'Read a model name and pick who makes it.',
    collection: { id: 'models', noun: ['model name', 'model names'], can: 'you can place' },
    promptType: 'text', levels: ['Mixed', 'Makers of similar cars', 'Closest rivals'],
    items() {
      starters = new Set((root.CARS || []).filter(c => c.wellKnown).map(c => Shift.key(c.make, c.model)));
      types = new Map();
      return root.MAKER_DATA.map(q => {
        const car = Shift.catalog.carFacts(q.make, q.model);
        if (!types.has(q.make)) types.set(q.make, new Set());
        for (const g of Shift.catalog.get(car.key)?.generations || []) if (g.variants) types.get(q.make).add(Shift.catalog.get(car.key).type);
        return { ...q, name: q.prompt, family: q.make, group: q.make, tier: Shift.lastTier(car.key), starter: starters.has(car.key), car };
      });
    },
    answerKey: item => item.make,
    learned: item => ({ name: item.prompt, line: item.make, photo: Shift.catalog.photo(item.car.key) }),
    distractors(item, level, { items, shuffled }) {
      const mine = types.get(item.make);
      const all = shuffled([...new Set(items.map(i => i.make))].filter(m => m !== item.make));
      if (level === 2) return all.sort((a, b) => overlap(mine, types.get(b)) - overlap(mine, types.get(a)));
      const score = m => overlap(new Set([item.car.type]), types.get(m)) > 0;
      return all.sort((a, b) => level === 0 ? score(a) - score(b) : score(b) - score(a));
    },
    option: make => ({ label: make }),
    credit: (item, result) => ({ maker: result.correct }),
    prompt: item => ({ text: item.prompt, note: 'Model name' }),
    ask: () => ({ title: 'Who makes it?', sub: '' }),
    teach(item) {
      const record = Shift.catalog.get(item.car.key);
      const latest = record?.generations.find(g => g.variants.length);
      const photo = Shift.catalog.photo(item.car.key);
      return { title: `${item.make} ${item.model}`, lead: 'It is the', photo, caption: photo ? `Pictured: ${photo.shows}` : '', cue: '',
        meta: [item.car.type, record && `listed from ${item.car.start}`].filter(Boolean).join(', '),
        fact: Shift.factLine(latest, item.prompt.length), key: item.car.key };
    },
    cell(item) { return { label: item.name, photo: Shift.catalog.photo(item.car.key) }; },
    side(make) {
      const theirs = this.items().filter(i => i.make === make);
      if (!theirs.length) return null;
      const shown = theirs.find(i => Shift.catalog.photo(i.car.key));
      return { title: make, photo: shown ? Shift.catalog.photo(shown.car.key) : null,
        cue: `Also theirs: ${theirs.slice(0, 4).map(i => i.prompt).join(', ')}.`, meta: '' };
    }
  });
})(typeof window === 'undefined' ? globalThis : window);
