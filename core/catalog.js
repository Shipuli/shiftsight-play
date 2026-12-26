// The model catalog: every make and model, its generations and versions, and which photo stands for it.
(root => {
  const Shift = root.Shift;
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
