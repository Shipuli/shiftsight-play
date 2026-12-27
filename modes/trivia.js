// A question about cars and the story behind them, four answers. Data: ../data/know.js, made from ../content/.
// Most are about one car of the library, and a right answer fills that car's other facts. The rest are about motoring.
(root => {
  const Shift = root.Shift;
  const none = { key: '', make: '', model: '', type: '', start: null, end: null, fuel: '' };
  // A story waits for the less known of the two: the story itself (fame) and its car (tier).
  // Whether the question names the car, so its photo gives nothing away.
  const names = (t, c) => Shift.plain(t.q).includes(Shift.plain(c.model.replace(/\s*\(.*\)/, ''))) && !Shift.plain(t.a).includes(Shift.plain(c.model.replace(/\s*\(.*\)/, '')));
  Shift.mode({
    id: 'trivia', name: 'Trivia', description: 'Stories, firsts and odd facts. Pick the true one.',
    collection: { id: 'trivia', noun: ['answer', 'answers'], can: 'you know' },
    counts: 'answers', fills: () => 'facts', compare: false, promptType: 'text', levels: ['Question'],
    items: () => (root.KNOW?.trivia || []).map(t => {
      const c = t.carId && Shift.cars.items().find(x => x.id === t.carId);
      if (t.carId && !c) return null;
      return { ...t, name: t.q, tier: Math.max(t.fame, c?.tier || 0), starter: t.fame === 0, family: t.topic || c.type, group: t.topic || c.make, photo: c || null, shown: !!c && names(t, c), car: c ? c.car : none };
    }).filter(Boolean),
    build: item => ({ answer: item.a, options: [item.a, ...item.wrong] }),
    option: key => ({ label: key }),
    credit: (item, result) => item.carId ? { specs: result.correct } : {},
    prompt: item => item.shown ? { photos: [item.photo], revealed: true, caption: item.photo.name } : { question: item.q, note: item.topic || 'Car stories' },
    ask: item => ({ title: item.q, sub: '' }),
    learned: item => ({ name: item.q, line: item.a, photo: item.photo }),
    teach: item => ({ title: item.a, lead: 'The answer is', note: 'Worth knowing', photo: item.photo, cue: item.fact, meta: '', key: item.car.key, subject: item.photo?.name || '' }),
    cell: item => ({ label: item.q, photo: item.photo }),
    side: key => ({ title: key, photo: null, cue: '', meta: '' })
  });
})(typeof window === 'undefined' ? globalThis : window);
