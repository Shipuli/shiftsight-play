// Which cars a round draws from. A set is data: a name, a line and a filter over car facts.
// Rules make sets out of whatever the data holds, so new cars bring new sets with them.
(root => {
  const Shift = root.Shift;
  const by = (cars, value, min = Shift.MIN_SET) => {
    const counts = new Map();
    for (const car of cars) { const v = value(car); if (v || v === 0) counts.set(v, (counts.get(v) || 0) + 1); }
    return [...counts].filter(([, n]) => n >= min);
  };
  Shift.set({ id: 'all', group: '', name: 'All cars', line: 'Everything this mode has', test: () => true });
  // The cars everyone has seen: where a new player starts.
  Shift.set({ id: 'everyday', group: '', name: 'Everyday cars', line: 'The ones you pass every day', test: car => car.tier === 0 });
  Shift.set({ id: 'electric', group: 'Power', name: 'Electric', line: 'Only battery-electric cars', test: car => car.fuel === 'Electric' });
  // By production start, for any decade.
  Shift.setRule(cars => by(cars, c => c.start && Math.floor(c.start / 10) * 10).sort((a, b) => a[0] - b[0]).map(([d]) =>
    ({ id: 'decade:' + d, group: 'Started in', name: d + 's', line: `Cars that started ${d} to ${d + 9}`, test: c => c.start >= d && c.start <= d + 9 })));
  // Small groups are not listed (a mode offers a set only with MIN_SET cars), but can be a goal from the menu.
  Shift.setRule(cars => by(cars, c => c.type, 3).sort((a, b) => a[0].localeCompare(b[0])).map(([type, n]) =>
    ({ id: 'type:' + type, small: n < Shift.MIN_SET, group: 'Body type', name: type + 's', line: `Only the ${type.toLowerCase()} cars`, test: c => c.type === type })));
  Shift.setRule(cars => by(cars, c => c.make, 3).sort((a, b) => a[0].localeCompare(b[0])).map(([make, n]) =>
    ({ id: 'make:' + make, small: n < Shift.MIN_SET, group: 'Maker', name: make, line: `Only ${make}`, test: c => c.make === make })));
})(typeof window === 'undefined' ? globalThis : window);
