// The reusable parts: one markup function and one class family each. Every mode and page is built from these.
(root => {
  const Shift = root.Shift;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => Number(n).toLocaleString('en-US');

  const stroke = (d, w = 2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const paths = {
    check: stroke('M4 10.5l4 4 8-9', 2.8), cross: stroke('M5 5l10 10M15 5L5 15', 2.8), none: stroke('M5 10h10', 2.8),
    half: '<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M10 3a7 7 0 0 0 0 14z" fill="currentColor"/>',
    back: stroke('M12.5 4.5L7 10l5.5 5.5'), next: stroke('M7.5 4.5L13 10l-5.5 5.5'), swap: stroke('M4 7h11l-3-3M16 13H5l3 3'),
    expand: stroke('M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4'),
    menu: stroke('M3.5 6.5h13M3.5 13.5h13', 2),
    pen: stroke('M4 16l.8-3.6L13.2 4a1.6 1.6 0 0 1 2.3 0l.5.5a1.6 1.6 0 0 1 0 2.3L7.6 15.2z', 2)
  };
  const icon = name => `<svg class="icon" viewBox="0 0 20 20" aria-hidden="true">${paths[name]}</svg>`;

  // The outcome badge. Its outline differs as well as its colour: disc, square, half ring, dashed ring.
  const verdictIcons = { right: 'check', wrong: 'cross', partial: 'half', none: 'none' };
  // On a car whose name was typed from memory, in Expert.
  const penMark = `<span class="pen">${icon('pen')}<span class="sr">Typed from memory.</span></span>`;
  // How rare: none to three stones, so it reads without its colour. With words where there is room for them.
  const stones = level => { const n = 3 - Shift.rarities.indexOf(level); return n > 0 && n < 4 ? `<span class="stones stones--${level.toLowerCase()}" aria-hidden="true">${'<i></i>'.repeat(n)}</span>` : ''; };
  const rarity = level => `<span class="rarity rarity--${level.toLowerCase()}">${stones(level)}${level}</span>`;
  const mark = kind => `<span class="mark mark--${kind}">${icon(verdictIcons[kind])}</span>`;

  // The Long Garage mark. Colours are tokens.
  const markPaths = {
    frame: 'M13 8H8v5m19-5h5v5M8 27v5h5m19-5v5h-5',
    car: 'M11 22l2-2.5 2-6h10l2 6 2 2.5V27h-4v-2H15v2h-4z',
    detail: 'M16 15h8l1.5 4h-11zM13 21h4v2h-4zm10 0h4v2h-4z'
  };
  const logo = () => `<svg class="logo" viewBox="0 0 40 40" aria-hidden="true"><rect class="logo__bg" x="1" y="1" width="38" height="38" rx="9"/>
    <path class="logo__edge" d="${markPaths.frame}"/><path class="logo__fg" d="${markPaths.car}"/><path class="logo__bg" d="${markPaths.detail}"/></svg>`;

  // A car photo in one of its forms. Cut cars stand on the ground with no frame; one that did not cut cleanly is
  // the normal photo in a plain frame. v: 'a' stage, 's' small. hidden keeps the badge covers on.
  const entry = ref => ref?.id ? root.IMG_INDEX?.[ref.id] : null;
  const cut = ref => !!entry(ref) && !entry(ref).p;
  const img = (ref, v, alt, extra = '') => `<img data-img="${esc(ref.id)}" data-v="${v}" alt="${esc(alt)}" draggable="false"${extra}>`;
  // The real car under each cover.
  const pieces = id => (root.IMG_INDEX?.[id]?.c || []).map((c, i) =>
    img({ id }, String(i), '', ` class="piece" style="left:${c[5]}%;top:${c[6]}%;width:${c[7]}%;height:${c[8]}%"`)).join('');
  function car(ref, { v = 'a', alt = '', cls = '', hidden = false, lazy = false } = {}) {
    if (cut(ref)) return `<span class="car ${v === 'g' ? 'car--grey ' : ''}${cls}"${hidden && entry(ref).c ? ' data-covered' : ''}>${img(ref, v, alt, v === 'g' ? ' width="240" height="120"' : ' width="800" height="400"')}${v === 'a' && !hidden ? pieces(ref.id) : ''}</span>`;
    if (entry(ref)) return `<span class="photo ${cls}">${img(ref, v, alt)}</span>`;
    if (ref?.photo) return `<span class="photo ${cls}"><img src="${esc(ref.photo)}" alt="${esc(alt)}" width="${ref.width}" height="${ref.height}"${lazy ? ' loading="lazy"' : ''}></span>`;
    return '';
  }
  // Pieces of tape where the baked covers are, for the one moment they leave.
  const covers = id => (root.IMG_INDEX?.[id]?.c || []).map(([x, y, w, h, round], i) =>
    `<i class="cover${round ? ' cover--round' : ''}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%;--i:${i}"></i>`).join('');

  // Maker light, model heavy.
  const name = (make, full) => {
    const lead = make && String(full).toLowerCase().startsWith(make.toLowerCase() + ' ') ? String(full).slice(0, make.length) : '';
    return `<span class="name">${lead ? `<span class="name__lead">${esc(lead)}</span> ` : ''}<span class="name__main">${esc(lead ? String(full).slice(lead.length + 1) : full)}</span></span>`;
  };
  // "3.8 L twin-turbo flat-six": the size as a figure, the rest as words.
  const engine = text => {
    const m = String(text).match(/^([\d.]+) L (.*)$/);
    return m ? `<span class="engine"><span class="num">${m[1]}<span class="unit">L</span></span> <span>${esc(m[2])}</span></span>` : '';
  };
  const label = (make, full) => engine(full) || name(make, full);

  const creditText = ref => `Photo: ${esc(ref.author)}, <a href="${esc(ref.licenseUrl)}" target="_blank" rel="noopener">${esc(ref.license)}</a>${cut(ref) ? ', background removed' : ''}`;
  // Never cut off: a long credit is read in full behind the button.
  const credit = (ref, cls = '') => !ref?.author ? '' : String(ref.author).length + String(ref.license).length > 62
    ? `<p class="credit ${cls}"><button type="button" class="credit__more" data-act="credit" data-credit="${esc(creditText(ref))}">Photo credit and licence</button></p>`
    : `<p class="credit ${cls}">${creditText(ref)}</p>`;

  const button = (act, text, { kind = '', attrs = '' } = {}) => `<button type="button" class="${kind}" data-act="${act}" ${attrs}>${text}</button>`;
  // The light keycap. kind 'key--go' is the one that moves on.
  const key = (act, main, { sub = '', hint = '', kind = '', attrs = '' } = {}) =>
    `<button type="button" class="key ${kind}" data-act="${act}" ${attrs}><span class="key__label"><span class="key__main">${main}</span>${sub ? `<span class="key__sub">${esc(sub)}</span>` : ''}</span>${hint ? `<kbd class="key__n">${hint}</kbd>` : ''}</button>`;
  const iconButton = (act, glyph, text, attrs = '') =>
    `<button type="button" class="iconbutton" data-act="${act}" aria-label="${esc(text)}" ${attrs}>${icon(glyph)}</button>`;

  // A rail with quarter marks. share 0 to 1; gained is the part of it that is new.
  const meter = (share, part = 'model', gained = 0) => {
    const v = Math.max(0, Math.min(1, share || 0)), g = Math.min(v, gained);
    return `<span class="meter meter--${part}" aria-hidden="true" style="--v:${v.toFixed(4)};--g:${g.toFixed(4)}"><i></i>${g ? '<b></b>' : ''}</span>`;
  };
  const figure = (n, unit = '') => `<span class="num">${typeof n === 'number' ? num(n) : n}${unit ? `<span class="unit">${esc(unit)}</span>` : ''}</span>`;

  const statusWords = { unmet: 'Not met yet', missed: 'Missed', named: 'Known', close: 'Known up close' };
  const statBlock = (id, title, body, aside = '') => `<section class="block block--${id}">${title ? `<h2 class="block__title">${esc(title)}${aside ? `<span class="block__aside">${aside}</span>` : ''}</h2>` : ''}${body}</section>`;

  // A list row on a surface. share (0 to 1) draws a meter; act makes it a button.
  function listRow({ label: text, note = '', value = '', share = null, part = 'facts', act = '', attrs = '', thumbs = '', current = false }) {
    const inner = `${thumbs ? `<span class="row__thumbs">${thumbs}</span>` : ''}
      <span class="row__main"><span class="row__label">${esc(text)}</span>${note ? `<span class="row__note">${esc(note)}</span>` : ''}
      ${share === null ? '' : meter(share, part)}</span>
      ${value !== '' ? `<span class="row__value">${value}</span>` : ''}`;
    return `<li class="row">${act ? `<button type="button" class="row__body" data-act="${act}" ${attrs}${current ? ' aria-current="true"' : ''}>${inner}</button>` : `<div class="row__body">${inner}</div>`}</li>`;
  }

  // One group of cars: the ones you know first, then the ones you have met, then a single count for the rest.
  // Over a dozen cars it is a bar, so a group of five hundred reads the same as one of fifty.
  const COMPACT = 12;
  function garageRow(title, entries, { act = 'item', attrs = () => '', head = '', known: knownCount } = {}) {
    const rank = { named: 0, close: 0, missed: 1 };
    const seen = entries.filter(e => e.status in rank).sort((a, b) => rank[a.status] - rank[b.status]);
    const known = entries.filter(e => e.status === 'named' || e.status === 'close').length;
    const met = seen.length - known, unmet = entries.length - seen.length;
    const header = `<header class="bay-row__head"><h3 class="bay-row__name">${head || esc(title)}</h3><span class="bay-row__count">${figure(known, 'of ' + num(entries.length))}</span></header>`;
    if (entries.length > COMPACT) {
      const faces = seen.filter(e => e.status !== 'missed' && cut(e.photo)).slice(-4).reverse().map(e =>
        `<li class="spot spot--known"><button type="button" data-act="${act}" data-item="${esc(e.id)}" ${attrs(e)} aria-label="${esc(e.label)}: ${statusWords[e.status].toLowerCase()}">${car(e.photo, { v: 's' })}</button></li>`).join('');
      return `<section class="bay-row">${header}${faces ? `<ul class="bay-row__faces">${faces}${known > 4 ? `<li class="spot spot--more">+${num(known - 4)}</li>` : ''}</ul>` : ''}<span class="cov" role="img" aria-label="${known} you know, ${met} met, ${unmet} not met">
        ${known ? `<i class="cov__known" style="flex:${known}"></i>` : ''}${met ? `<i class="cov__met" style="flex:${met}"></i>` : ''}${unmet ? `<i class="cov__unmet" style="flex:${unmet}"></i>` : ''}</span></section>`;
    }
    const spots = seen.map(e => {
      const what = cut(e.photo) ? car(e.photo, { v: 's' }) : `<span class="spot__text">${esc(e.label)}</span>`;
      return `<li class="spot spot--${e.status === 'missed' ? 'met' : 'known'}"><button type="button" data-act="${act}" data-item="${esc(e.id)}" ${attrs(e)} aria-label="${esc(e.label)}: ${statusWords[e.status].toLowerCase()}">${what}</button></li>`;
    }).join('');
    return `<section class="bay-row">${header}<ul class="bay-row__cars">${spots}${unmet ? `<li class="spot spot--rest">${unmet} not met</li>` : ''}</ul></section>`;
  }

  // Which colour of the data palette a mode's knowledge wears.
  const partOf = mode => ({ cars: 'model', models: 'maker', engines: 'engine', trivia: 'trivia' }[mode.collection.id] || 'facts');

  Shift.ui = { esc, num, icon, mark, penMark, stones, rarity, logo, markPaths, car, cut, covers, pieces, name, engine, label, credit, creditText, button, key, iconButton, meter, figure, statBlock, listRow, garageRow, partOf, statusWords };
})(window);
