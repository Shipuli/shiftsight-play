// A year, trim and market; pick the engine. Data: ../data/engine.js, made from the app's engine quiz, trivia included.
(root => {
  const Shift = root.Shift;
  const layout = e => e.split(' ').at(-1);
  Shift.mode({
    id: 'engine', fills: () => 'engine', name: 'Engine', description: 'A year and trim. Pick the engine under the bonnet.',
    collection: { id: 'engines', noun: ['engine', 'engines'], can: 'you can match' },
    // A miss leads with the car and the right engine rather than setting two engines side by side.
    sideBySide: false,
    learned: item => ({ name: item.name, line: item.engine, photo: item.photo }),
    promptType: 'text', levels: ['Mixed', 'Same layout', 'Close in size'],
    items: () => root.ENGINE_DATA.map(q => ({ ...q, photo: Shift.catalog.ref(q.photo), name: `${q.year} ${q.name}`, family: layout(q.engine), group: q.make, tier: Shift.lastTier(Shift.key(q.make, q.model)), starter: !!q.photo,
      car: Shift.catalog.carFacts(q.make, q.model, { start: q.year, end: q.year, fuel: /diesel/.test(q.engine) ? 'Diesel' : '' }) })),
    answerKey: item => item.engine,
    distractors(item, level, { items, shuffled }) {
      const mine = item.engine;
      const all = shuffled([...new Set(items.map(i => i.engine))].filter(e => e !== mine));
      const same = e => layout(e) === layout(mine);
      if (level === 0) return all.sort((a, b) => same(a) - same(b));
      if (level === 1) return all.sort((a, b) => same(b) - same(a));
      const close = e => 4 * same(e) + 3 * (e.includes('diesel') === mine.includes('diesel')) - Math.abs(parseFloat(e) - parseFloat(mine));
      return all.sort((a, b) => close(b) - close(a));
    },
    option: engine => ({ label: engine }),
    credit: (item, result) => ({ engine: result.correct }),
    prompt: item => ({ text: item.name, note: `${item.name.startsWith(item.year + ' ') ? '' : item.year + ', '}${item.market} market` }),
    ask: () => ({ title: 'Which engine?', sub: 'For hybrids, only the combustion engine' }),
    teach: item => ({
      subject: item.name, title: item.engine, lead: 'It has the', note: 'Worth knowing', cue: item.trivia, meta: `${item.market} market`, photo: item.photo,
      caption: item.photo ? `Pictured: ${item.photo.shows}` : '', key: item.car.key
    }),
    cell: item => ({ label: item.name, photo: item.photo }),
    side(engine) {
      const with_ = this.items().filter(i => i.engine === engine);
      return { title: engine, photo: with_.find(i => i.photo)?.photo || null,
        cue: with_.length ? `Found in the ${with_.slice(0, 3).map(i => i.name).join(', the ')}.` : '', meta: '' };
    }
  });
})(typeof window === 'undefined' ? globalThis : window);
