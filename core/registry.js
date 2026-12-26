// Registries: modes (how you are asked), sets (which cars) and the parts of knowing a car.
// Everything else loops over these and names no mode or set.
(root => {
  const Shift = root.Shift = root.Shift || {};
  Shift.MIN_SET = 6;
  Shift.ERA_SPAN = 12;
  Shift.plain = text => String(text).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  Shift.key = (make, model) => Shift.plain(make) + ':' + Shift.plain(model);

  // What there is to know about a car. A fact may only name one of these.
  Shift.parts = [
    { id: 'maker', label: 'Maker' }, { id: 'model', label: 'Model' }, { id: 'generation', label: 'Generation' },
    { id: 'engine', label: 'Engine' }, { id: 'specs', label: 'Other facts' }
  ];

  Shift.modes = [];
  Shift.mode = mode => {
    const items = mode.items;
    let cache = null, byId = null;
    const m = {
      optionCount: 4, levels: ['Mixed', 'Same family', 'Near twins'], promptType: 'photo', answerType: 'text',
      answerKey: item => item.id,
      // adds: true where naming the car from its photo puts it in the library; every other mode says which part
      // of a car's page it fills.
      adds: false,
      fills: () => 'facts',
      pick: () => null,
      partial: () => null,
      credit: () => ({}),
      distractors: () => [],
      ...mode,
      items: () => cache || (cache = items.call(m)),
      item: id => (byId || (byId = new Map(m.items().map(i => [i.id, i])))).get(id)
    };
    m.check = mode.check || ((item, answer, q) => answer === (q?.answer ?? m.answerKey(item)));
    m.cell = mode.cell || (item => ({ label: item.name, photo: m.teach(item).photo }));
    Shift.modes.push(m);
    setCache = null;
    return m;
  };
  Shift.byId = id => Shift.modes.find(m => m.id === id);

  // Of some modes, the one with the most items: it knows every car the others know a part of.
  Shift.widest = modes => modes.reduce((a, b) => b.items().length > a.items().length ? b : a);

  // Collections are what the player gets to know. Modes with the same collection id share one.
  Shift.collections = () => {
    const out = new Map();
    for (const mode of Shift.modes) {
      const c = out.get(mode.collection.id) || { ...mode.collection, modes: [] };
      c.modes.push(mode);
      out.set(mode.collection.id, c);
    }
    return [...out.values()];
  };

  // Sets: a filter over item.car = { key, make, type, start, end, fuel }.
  const declared = [], rules = [];
  let setCache = null, pools = new Map();
  Shift.set = def => { declared.push(def); setCache = null; };
  Shift.setRule = rule => { rules.push(rule); setCache = null; };
  Shift.sets = () => {
    if (setCache) return setCache;
    const cars = new Map();
    for (const mode of Shift.modes) for (const item of mode.items()) if (!cars.has(item.car.key)) cars.set(item.car.key, item.car);
    pools = new Map();
    return setCache = [...declared, ...rules.flatMap(rule => rule([...cars.values()]))];
  };
  Shift.setById = id => Shift.sets().find(s => s.id === id) || Shift.sets()[0];
  Shift.pool = (mode, setId) => {
    const set = Shift.setById(setId);
    const key = mode.id + '|' + set.id;
    if (!pools.has(key)) pools.set(key, mode.items().filter(item => set.test(item.car)));
    return pools.get(key);
  };
  Shift.offered = mode => Shift.sets().filter((set, i) => i === 0 || Shift.pool(mode, set.id).length >= Shift.MIN_SET);
})(typeof window === 'undefined' ? globalThis : window);
