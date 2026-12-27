// The model catalog: every make and model, its generations and versions, and which photo stands for it.
(root => {
  const Shift = root.Shift;
  // For questions about a model by name: how familiar and how rare it is, going by its best known and least rare pictured
  // car, or by the one photo shown with it. A version that only shares another car's photo is one for later, and a model
  // with no photo at all waits until the others have been asked.
  let known = null;
  Shift.fame = (key, photo) => {
    if (!known) {
      known = new Map();
      for (const c of root.CARS || []) {
        const k = Shift.key(c.make, c.model), had = known.get(k);
        known.set(k, { tier: Math.min(had?.tier ?? 3, c.tier || 0),
          rarity: !had || Shift.rarities.indexOf(c.rarity) > Shift.rarities.indexOf(had.rarity) ? c.rarity : had.rarity });
      }
    }
    const shown = root.CAR_BY_ID?.[photo], shared = root.CAR_BY_ID?.[root.PHOTOS?.[key]];
    if (shown) return { tier: shown.tier || 0, rarity: shown.rarity };
    return known.get(key) || (shared ? { tier: Math.max(2, shared.tier || 0), rarity: shared.rarity } : { tier: 2.5, rarity: 'Common' });
  };
  let models = null, byKey = null;
  const variant = v => ({ name: v[0], fuel: v[1], power: v[2], drive: v[3], gearbox: v[4], cc: v[5] });
  Shift.catalog = {
    models() {
      if (!models) {
        models = (root.CATALOG || []).map(([make, model, type, generations]) => ({
          key: Shift.key(make, model), make, model, type, name: model.toLowerCase().startsWith(make.toLowerCase() + ' ') ? model : `${make} ${model}`,
          generations: generations.map(([name, start, end, variants]) => ({ name, start, end, variants: variants.map(variant) }))
        }));
        byKey = new Map(models.map(m => [m.key, m]));
      }
      return models;
    },
    get(key) { this.models(); return byKey.get(key); },
    photo(key) { return this.ref((root.PHOTOS || {})[key]); },
    // What is needed to draw and credit one photo.
    ref(id) {
      const c = id && root.CAR_BY_ID?.[id];
      return c ? { id, shows: c.name, make: c.make, start: c.start, end: c.end, author: c.author, license: c.license, licenseUrl: c.licenseUrl, width: c.width, height: c.height } : null;
    },
    // The one generation a photo of this year shows. Null unless the catalog is clear about it.
    generation(key, year) {
      const all = (this.get(key)?.generations || []).filter(g => g.variants.length && g.start <= year && (!g.end || g.end >= year));
      const latest = Math.max(...all.map(g => g.start));
      const best = all.filter(g => g.start === latest);
      return best.length === 1 ? best[0] : null;
    },
    // Everything known of one pictured car, in the shape of a generation: specs written for it, or the generation its
    // photo shows, or, where several started together, all their versions: a fact must then hold for every one.
    forCar(c) {
      const about = { make: c.make, name: c.name }, w = root.KNOW?.specs[c.id];
      if (w) {
        const drive = { Front: 'Front Wheel Drive', Rear: 'Rear Wheel Drive', All: 'All Wheel Drive' }[w.drive] || null;
        return { ...about, start: c.start, end: c.end, variants: [0, 1].map(i => ({ name: '', fuel: w.fuel, power: w.hp?.[i] ?? null, cc: w.cc?.[i] ?? null, drive, layout: w.layout, position: w.position })) };
      }
      const key = Shift.key(c.make, c.model), one = this.generation(key, c.start);
      if (one) return { ...one, ...about };
      const all = (this.get(key)?.generations || []).filter(g => g.variants.length && g.start <= c.start + 1 && g.start >= c.start - 2 && (!g.end || g.end >= c.start));
      const latest = Math.max(...all.map(g => g.start));
      return { ...about, start: null, end: null, variants: all.filter(g => g.start === latest).flatMap(g => g.variants) };
    },
    // Car facts for sets, for anything that only knows make and model.
    carFacts(make, model, extra = {}) {
      const key = Shift.key(make, model);
      const record = this.get(key);
      const starts = (record?.generations || []).map(g => g.start).filter(Boolean);
      const fuels = new Set((record?.generations || []).flatMap(g => g.variants.map(v => v.fuel)));
      return { key, make, model, type: record?.type || '', start: starts.length ? Math.min(...starts) : null, end: null,
        fuel: fuels.size === 1 ? [...fuels][0] : '', ...extra };
    }
  };
  // A photo that did not cut cleanly is not asked as a picture (../images/rejects.json). Without an index, all are.
  Shift.pictured = id => !root.IMG_INDEX || !!root.IMG_INDEX[id] && !root.IMG_INDEX[id].p;
  // Cars a photo question may use.
  Shift.askable = c => c.quiz !== false && Shift.pictured(c.id);
  // Whether one car's photo also stands for the other's model, which would make it an unfair wrong answer.
  Shift.sharesPhoto = (a, b) => !!(a.covers?.includes(Shift.key(b.make, b.model)) || b.covers?.includes(Shift.key(a.make, a.model)));
  Shift.years = (start, end) => !start ? '' : !end ? `from ${start}` : start === end ? `${start}` : `${start} to ${end}`;
})(typeof window === 'undefined' ? globalThis : window);
