// Facts that can be asked about a car. One entry here adds it to the Specs and Head to head modes,
// to reveals and to the validator. Values come from catalog versions; anything implausible is rejected.
(root => {
  const Shift = root.Shift;
  Shift.facts = [];
  Shift.fact = def => Shift.facts.push({ part: 'specs', kind: 'category', overlaps: {}, ...def });
  const range = (lo, hi) => v => typeof v === 'number' && v >= lo && v <= hi ? v : null;
  const span = (a, b, unit) => a === b ? `${a} ${unit}` : `${a} to ${b} ${unit}`;
  const litres = cc => (Math.round(cc / 100) / 10).toFixed(1);

  Shift.fact({
    id: 'power', label: 'Power', kind: 'number',
    read: v => range(40, 2100)(v.power),
    raw: v => v.power,
    show: (a, b) => span(a, b, 'hp'),
    // Every version of the winner has at least this much more than every version of the other.
    compare: { question: 'Which has more power?', wins: 'higher', gaps: [.2, .12, .05], relative: true }
  });
  Shift.fact({
    id: 'size', label: 'Engine size', kind: 'number', part: 'engine',
    read: v => v.fuel === 'Electric' ? null : range(600, 8500)(v.cc),
    raw: v => v.fuel === 'Electric' ? null : v.cc,
    show: (a, b) => litres(a) === litres(b) ? `${litres(a)} L` : `${litres(a)} to ${litres(b)} L`,
    compare: { question: 'Which has the bigger engine?', wins: 'higher', gaps: [.3, .2, .1], relative: true },
    ask: { question: 'How big is the engine?', gaps: [.4, .25, .15], relative: true, value: (lo, hi) => litres(lo) === litres(hi) ? lo : null,
      candidates: [1000, 1200, 1500, 1600, 2000, 2500, 3000, 3500, 4000, 5000, 6200] }
  });
  Shift.fact({
    id: 'start', label: 'First year', kind: 'number', part: 'generation', generation: true,
    read: g => range(1885, 2100)(g.start),
    raw: g => g.start,
    show: a => `${a}`,
    compare: { question: 'Which arrived first?', wins: 'lower', gaps: [5, 3, 2], relative: false },
    ask: { question: 'When did this generation arrive?', gaps: [4, 2, 1], relative: false, value: lo => lo, candidates: 'years' }
  });
  Shift.fact({
    id: 'drive', label: 'Driven wheels',
    read: v => ({ 'Front Wheel Drive': 'Front wheels', 'Rear Wheel Drive': 'Rear wheels', 'All Wheel Drive': 'All four wheels' })[v.drive] || null,
    raw: v => v.drive,
    values: ['Front wheels', 'Rear wheels', 'All four wheels'],
    show: a => a,
    ask: { question: 'Which wheels does it drive?' }
  });
  Shift.fact({
    id: 'fuel', label: 'Fuel', part: 'engine',
    read: v => /hybrid/i.test(v.fuel || '') ? 'Hybrid' : ({ Gasoline: 'Petrol', Petrol: 'Petrol', Diesel: 'Diesel', Electric: 'Electric' })[v.fuel] || null,
    raw: v => v.fuel,
    values: ['Petrol', 'Diesel', 'Electric', 'Hybrid'],
    // A hybrid also burns petrol or diesel, so those are never offered against it.
    overlaps: { Hybrid: ['Petrol', 'Diesel'] },
    show: a => a,
    ask: { question: 'What powers it?' }
  });

  // What holds for every version of a generation: a value, a range, or null when the data does not settle it.
  Shift.factOf = (fact, generation) => {
    if (!generation) return null;
    const read = fact.generation ? [fact.read(generation)] : generation.variants.map(fact.read);
    if (!read.length || read.some(v => v === null)) return null;
    if (fact.kind === 'number') return { min: Math.min(...read), max: Math.max(...read) };
    return new Set(read).size === 1 ? { value: read[0] } : null;
  };
  Shift.factText = (fact, v) => fact.kind === 'number' ? fact.show(v.min, v.max) : fact.show(v.value);

  // Whether winner beats loser by the gap, for every version of both.
  Shift.beats = (fact, winner, loser, gap) => {
    const c = fact.compare;
    const [hi, lo] = c.wins === 'higher' ? [winner.min, loser.max] : [loser.min, winner.max];
    return c.relative ? hi >= lo * (1 + gap) : hi - lo >= gap;
  };
  // Whether a number offered as a wrong answer is clearly not true of the car.
  Shift.clearlyNot = (fact, v, truth, gap) => {
    const distance = v < truth.min ? truth.min - v : v > truth.max ? v - truth.max : 0;
    return fact.ask.relative ? distance >= (v < truth.min ? truth.min : truth.max) * gap : distance >= gap;
  };

  // One line for a reveal, a different kind of fact each time.
  Shift.factLine = (generation, turn) => {
    const known = Shift.facts.map(f => [f, Shift.factOf(f, generation)]).filter(([, v]) => v);
    if (!known.length) return '';
    const [fact, v] = known[turn % known.length];
    return `${fact.label}: ${Shift.factText(fact, v)}`;
  };
})(typeof window === 'undefined' ? globalThis : window);
