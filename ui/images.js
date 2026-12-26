// The cut-out cars. Pixels come in packs (../data/img/, written by images/images.py), loaded when first needed:
// any <img data-img="id" data-v="a|s|0..n"> put on the page is filled in. a = stage (a photo that is asked has its
// covers baked in), 0..n = the piece of the car under one cover, put on at the answer, s = small, g = grey: the
// small picture of a car that is not in the library, with no badge or plate to read.
(root => {
  const Shift = root.Shift;
  const packs = new Map(), waiting = new Set();
  const index = () => root.IMG_INDEX || {};
  // On the public site every car is a pack of its own (tools/build.mjs), so nothing is fetched that is not shown.
  const packOf = (id, v) => {
    const e = index()[id], kind = v === 's' || v === 'g' ? v : 'a';
    return e?.[kind] && (root.IMG_SPLIT ? `${kind}/${id}` : e[kind]);
  };
  // On the page, or in a view being made ready for it.
  const wanted = img => img.isConnected || img.closest('[data-draft]');
  const tries = new Map();
  const frame = img => img.classList.contains('piece') ? null : img.closest('.car, .photo');
  function load(name) {
    if (packs.has(name)) return;
    packs.set(name, null);
    const script = document.createElement('script');
    // The version keeps a browser from pairing an old cached pack with a new index.
    script.src = `data/img/${name}.js` + (root.IMG_VERSION && !root.claude ? '?v=' + root.IMG_VERSION : '');
    // A lost connection: try again, slower each time, for as long as something on the page waits for it.
    script.onerror = () => {
      script.remove();
      const n = (tries.get(name) || 0) + 1;
      tries.set(name, n);
      setTimeout(() => {
        packs.delete(name);
        for (const img of [...waiting]) wanted(img) ? fill(img) : waiting.delete(img);
      }, Math.min(1000 * 2 ** (n - 1), 15000));
    };
    document.head.append(script);
  }
  function fill(img) {
    const id = img.dataset.img, v = img.dataset.v;
    const name = packOf(id, v);
    if (!name) return;
    const held = packs.get(name)?.[id];
    const data = Array.isArray(held) ? held[v === 'a' ? 0 : Number(v) + 1] : held;
    const box = frame(img);
    if (!data) { waiting.add(img); box?.classList.add('is-loading'); load(name); return; }
    waiting.delete(img);
    // Shown from the first frame it can be painted; only a picture that kept the player waiting fades in.
    if (box?.classList.contains('is-loading')) img.addEventListener('load', () => { box.classList.remove('is-loading'); box.classList.add('has-arrived'); }, { once: true });
    img.src = 'data:image/webp;base64,' + data;
  }
  root.IMG_PACK = (name, items) => {
    packs.set(name, items);
    for (const img of [...waiting]) wanted(img) ? fill(img) : waiting.delete(img);
  };
  const scan = node => {
    if (node.nodeType !== 1) return;
    if (node.matches('img[data-img]')) fill(node);
    node.querySelectorAll('img[data-img]').forEach(fill);
  };
  new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(scan))).observe(document.documentElement, { childList: true, subtree: true });
  // One clean picture instead of a covered one with patches on top. A car that is hidden and shown again would
  // otherwise be painted with its covers until every patch is decoded.
  async function flatten(car) {
    const parts = [...car.querySelectorAll('img[data-img]')];
    if (!parts.length) return;
    try {
      await Promise.all(parts.map(async img => {
        if (!img.src) await new Promise(done => img.addEventListener('load', done, { once: true }));
        await img.decode();
      }));
      const [base, ...patches] = parts;
      if (patches.length) {
        const canvas = document.createElement('canvas');
        const w = canvas.width = base.naturalWidth, h = canvas.height = base.naturalHeight;
        const pen = canvas.getContext('2d');
        pen.drawImage(base, 0, 0);
        for (const patch of patches) {
          const [x, y, pw, ph] = ['left', 'top', 'width', 'height'].map(side => parseFloat(patch.style[side]) / 100);
          pen.drawImage(patch, x * w, y * h, pw * w, ph * h);
        }
        const clean = new Image(base.width, base.height);
        clean.alt = base.alt;
        clean.draggable = false;
        clean.src = canvas.toDataURL('image/webp', .92);
        await clean.decode();
        base.replaceWith(clean);
        patches.forEach(patch => patch.remove());
      }
    } catch { /* the patched version still shows */ }
    car.classList.add('is-clean');
  }
  // Fills a view that is not on the page yet, so all its cars can appear at once. Waits no longer than ms.
  function ready(draft, ms) {
    draft.dataset.draft = '';
    const all = [...draft.querySelectorAll('img[data-img]')].map(img => {
      img.decoding = 'sync';
      fill(img);
      return (img.src ? Promise.resolve() : new Promise(done => img.addEventListener('load', done, { once: true }))).then(() => img.decode())
        .then(() => frame(img)?.classList.remove('is-loading', 'has-arrived')).catch(() => {});
    });
    return Promise.race([Promise.all(all), new Promise(done => setTimeout(done, ms))]);
  }
  Shift.images = {
    fill, flatten, ready,
    // Fetches ahead, so the next question's car is there when it is asked.
    preload: (id, v) => { const name = packOf(id, v); if (name) load(name); }
  };
})(window);
