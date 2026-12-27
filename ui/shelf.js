// Your library: the cars as places to fill. The whole list, one group, one car.
(root => {
  const Shift = root.Shift;
  const { esc, num, icon, car, label, credit, key, meter, figure, listRow, penMark, stones, rarity } = Shift.ui;
  const PAGE = 48, FACES = 8, FOUND = 60;
  const FILTERS = [['all', 'All'], ['in', 'Yours'], ['met', 'To learn'], ['unseen', 'Not seen'], ['complete', '100%']];
  const done = `<svg class="icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="currentColor"/><path d="M6 10.3l2.8 2.8L14 7.4" fill="none" stroke="#1D1E20" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const keep = (lib, list, filter) => filter === 'all' ? list : list.filter(c => filter === 'complete' ? lib.complete(c.id) : lib.state(c.id) === filter);

  // One car's place. An unseen car has no name, no label and nothing to press.
  function item(app, lib, c) {
    const state = lib.state(c.id);
    if (state === 'unseen') return `<li class="shelf__item shelf__item--unseen"><span class="shelf__body"><span class="shelf__pic">${car(c, { v: 'g' })}${stones(c.rarity)}</span><span class="sr">Not seen yet</span></span></li>`;
    const mine = state === 'in';
    const turns = mine && app.newCars?.has(c.id);
    const complete = mine && lib.complete(c.id);
    return `<li class="shelf__item shelf__item--${state}${complete ? ' shelf__item--full' : ''}${turns ? ' is-new' : ''}"><button type="button" class="shelf__body" data-act="car" data-id="${esc(c.id)}">
      <span class="shelf__pic">${turns ? Shift.flow.stack(c) : car(c, { v: mine ? 's' : 'g' })}${stones(c.rarity)}${lib.typed(c.id) ? penMark : ''}${complete ? `<span class="shelf__done"><span aria-hidden="true">100%</span><span class="sr">Complete.</span></span>` : ''}${mine ? '' : '<span class="shelf__met" aria-hidden="true">met</span>'}</span>
      <span class="shelf__name">${label(c.make, c.name)}</span><span class="sr">${c.rarity}${mine ? '' : ', met, not in your library yet'}</span></button></li>`;
  }
  const shelf = (app, lib, list, cls = '') => `<ul class="shelf ${cls}">${list.map(c => item(app, lib, c)).join('')}</ul>`;

  const headline = n => !n.in && !n.met ? 'Empty for now. Every car you name turns from grey to colour here.'
    : `<span class="num">${num(n.complete)}</span> complete. <span class="num">${num(n.met)}</span> met and waiting to be named.${n.typed ? ` <span class="num">${num(n.typed)}</span> typed from memory.` : ''}`;
  const libHead = n => `<section class="lib-head"><p class="lib-head__count">${figure(n.in, `of ${num(n.total)} cars`)}</p>${meter(n.in / n.total)}<p class="lib-head__line">${headline(n)}</p></section>`;
  const seg = (app, n) => `<div class="seg" role="group" aria-label="Show">${FILTERS.map(([id, text]) =>
    `<button type="button" data-act="lib-filter" data-filter="${id}" aria-pressed="${app.lib.filter === id}">${text}${id === 'all' ? '' : `<span class="seg__n">${num(n[id])}</span>`}</button>`).join('')}</div>`;

  function list(app) {
    const lib = app.session.library(), f = app.lib;
    const terms = f.query.split(/\s+/).map(Shift.plain).filter(Boolean);
    if (terms.length) {
      // Only cars the player has met or named: a search must never give an unseen one away.
      const found = lib.sort(keep(lib, lib.cars, f.filter).filter(c => lib.state(c.id) !== 'unseen' && terms.every(t => Shift.plain(c.name).includes(t))));
      return `<p class="found" role="status">${num(found.length)} ${found.length === 1 ? 'car' : 'cars'} you have met ${found.length === 1 ? 'matches' : 'match'} “${esc(f.query.trim())}”. Cars you have not seen are never listed by name.${found.length > FOUND ? ` Showing ${FOUND}.` : ''}</p>
        ${found.length ? shelf(app, lib, found.slice(0, FOUND), 'shelf--all') : ''}`;
    }
    const order = (a, b) => b.in - a.in || b.met - a.met || b.total - a.total || a.name.localeCompare(b.name);
    const rare = f.by === 'rarity';
    const groups = lib.groups(rare || f.by === 'make' ? f.by : 'type').sort(rare ? (a, b) => Shift.rarities.indexOf(a.name) - Shift.rarities.indexOf(b.name) : order).filter(g => f.filter === 'all' || g[f.filter]);
    if (!groups.length) return `<p class="block__note">${f.filter === 'in' ? 'Nothing here yet. Name a car from its photo and it arrives.' : f.filter === 'met' ? 'Nothing waiting. Every car you have met is yours.' : f.filter === 'complete' ? 'No car is at 100% yet. Name it from its photo, then let the other games fill in the rest of its page.' : 'You have seen them all.'}</p>`;
    if (f.by === 'make') return `<ul class="rows rows--two">${groups.map(g => listRow({ label: g.name, share: g.in / g.total, part: 'model', act: 'lib-group', attrs: `data-group="${esc(g.id)}"`,
      note: f.filter === 'met' ? `${num(g.met)} to learn` : f.filter === 'unseen' ? `${num(g.unseen)} not seen` : f.filter === 'complete' ? `${num(g.complete)} at 100%` : '', value: figure(g.in, 'of ' + num(g.total)) })).join('')}</ul>`;
    return `<div class="lib-groups">${groups.map(g => {
      const cars = lib.sort(keep(lib, g.cars, f.filter));
      return `<section class="bay-row"><header class="bay-row__head"><h2 class="bay-row__name">${rare ? rarity(g.name) : esc(g.label)}</h2><span class="bay-row__count">${figure(g.in, 'of ' + num(g.total))}</span>${meter(g.in / g.total, rare ? g.name.toLowerCase() : 'model')}</header>
        ${shelf(app, lib, cars.slice(0, FACES))}${cars.length > 6 ? `<button type="button" class="bay-row__more${cars.length > FACES ? '' : ' bay-row__more--few'}" data-act="lib-group" data-group="${esc(g.id)}">Show all ${num(cars.length)}</button>` : ''}</section>`;
    }).join('')}</div>`;
  }

  function yours(app) {
    const lib = app.session.library(), n = lib.count(), f = app.lib;
    return `${Shift.pages.head('Your library')}
      <div class="page page--lib">${libHead(n)}
        <div class="finder">${seg(app, n)}
          <div class="finder__row"><label class="search">${'<svg class="icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 13l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'}<input type="search" data-input="find" value="${esc(f.query)}" autocomplete="off" placeholder="Search your cars" aria-label="Search your cars"></label>
          <div class="seg seg--small" role="group" aria-label="Group by">${[['type', 'Type'], ['make', 'Maker'], ['rarity', 'Rarity']].map(([id, text]) => `<button type="button" data-act="lib-by" data-by="${id}" aria-pressed="${f.by === id}">${text}</button>`).join('')}</div></div></div>
        <div id="lib-list">${list(app)}</div>
        <ul class="rows rows--foot">${listRow({ label: 'All models', note: `The full reference list of ${num(Shift.catalog.models().length)} models`, act: 'models', value: icon('next') })}</ul>
      </div>`;
  }

  function group(app, id, page = 1) {
    const lib = app.session.library();
    const g = lib.groups(id.split(':')[0]).find(x => x.id === id);
    const cars = lib.sort(keep(lib, g.cars, app.lib.filter));
    const pages = Math.max(1, Math.ceil(cars.length / PAGE));
    const at = Math.min(page, pages);
    return `${Shift.pages.head(g.label)}
      <div class="page page--lib">${libHead(g)}${seg(app, g)}
        ${cars.length ? shelf(app, lib, cars.slice((at - 1) * PAGE, at * PAGE), 'shelf--all') : '<p class="block__note">No cars to show here.</p>'}
        ${pages > 1 ? `<nav class="pager" aria-label="Pages">${key('lib-page', 'Previous', { attrs: `data-page="${at - 1}" ${at === 1 ? 'disabled' : ''}` })}
          <span>Page ${at} of ${pages}</span>${key('lib-page', 'Next', { attrs: `data-page="${at + 1}" ${at === pages ? 'disabled' : ''}` })}</nav>` : ''}
      </div>`;
  }

  // Every fact the game has of a car: filled in once the player got it right, and its story once it has been asked.
  function specSheet(app, c) {
    const s = app.session.state, know = s.know[c.car.key] || {}, g = Shift.catalog.forCar(c);
    const asks = Shift.byId('specs')?.items() || [];
    const rows = Shift.facts.map(f => {
      const value = Shift.factOf(f, g);
      // Asked once for all cars of a kind, such as those of one maker: known of one, known of all.
      const item = value && asks.find(x => x.fact === f.id && (f.once ? f.once(x.photo) === f.once(g) : x.car.key === c.car.key));
      const known = know['fact:' + f.id] || (item && s.know[item.car.key]?.['fact:' + f.id]);
      return value && (item || known) && { label: f.label, text: known ? Shift.factText(f, value) : '' };
    }).filter(Boolean);
    const quiz = Shift.byId('trivia'), story = quiz?.item('car:' + c.id), asked = story && s.modes.trivia?.items[story.id];
    if (!rows.length && !story) return '';
    const n = rows.filter(r => r.text).length;
    return `${rows.length ? `<h3 class="block__title">Specs<span class="block__count">${figure(n, 'of ' + rows.length)}</span></h3>
      <dl class="specs">${rows.map(r => `<div class="${r.text ? 'is-known' : ''}"><dt>${esc(r.label)}</dt><dd>${r.text ? esc(r.text) : '<span aria-label="Still open">?</span>'}</dd></div>`).join('')}</dl>` : ''}
      ${story ? `<h3 class="block__title">Did you know</h3><p class="model__cue">${asked ? esc(story.fact) : 'There is a story to this one. It comes up in Trivia.'}</p>` : ''}`;
  }

  // One car of the library. What is still open is named, never answered.
  function carPage(app, id) {
    const lib = app.session.library(), c = lib.car(id), state = lib.state(id);
    if (state === 'unseen') return `${Shift.pages.head('Not seen yet')}<div class="page"><p class="block__note">You have not met this car yet.</p></div>`;
    const mine = state === 'in', parts = lib.parts(id), filled = parts.filter(p => p.filled).length, complete = lib.complete(id);
    const colour = { name: 'model', maker: 'maker', engine: 'engine', facts: 'facts' };
    const groups = ['type', 'make'].map(by => lib.groups(by).find(g => g.name === c[by])).filter(Boolean);
    const make = groups.find(g => g.by === 'make');
    const others = lib.sort(make.cars.filter(x => x.id !== id)).slice(0, 8);
    const hint = complete ? 'Every part of this page is filled in.' : mine && !lib.canComplete(id) ? 'The game has no engine or other facts for this car yet, so it cannot get the 100% mark.' : mine ? 'The other games fill in the rest. A car with every part filled in gets a gold 100% mark in the library.'
      : 'Name it from its photo in Challenge, Classics or Expert and it joins your library.';
    return `${Shift.pages.head('Car page')}
      <div class="page page--car">
        <div class="model__photo">${mine ? `<button type="button" class="model__zoom" data-act="zoom" aria-label="Enlarge photo"><span class="bay">${car(c, { alt: c.name })}</span></button>` : `<span class="bay bay--met">${car(c, { v: 'g', alt: `${c.name}, not yet yours` })}</span>`}${credit(c)}</div>
        <div class="model__body"><h2 class="model__name">${label(c.make, c.name)}</h2>
          <p class="model__state">${mine ? '<span class="chip chip--model">In your library</span>' + (lib.typed(id) ? `<span class="chip chip--pen">${icon('pen')}Typed from memory</span>` : '') : '<span class="chip chip--met">Met, not named yet</span>'}${rarity(c.rarity)}<span class="model__open">${complete ? `<span class="model__done">${done}</span>100% complete` : !mine || lib.canComplete(id) ? `${figure(filled, 'of ' + parts.length)} filled in` : ''}</span></p>
          <dl class="parts">${parts.map(p => `<div class="part part--${colour[p.id]}${p.filled ? ' is-known' : ''}"><dt>${p.label}</dt><dd>${p.filled ? esc(p.value) : 'Still open'}</dd></div>`).join('')}</dl>
          ${hint ? `<p class="model__hint">${hint}</p>` : ''}
          ${specSheet(app, c)}
          ${c.cue ? `<h3 class="block__title">How to spot it</h3><p class="model__cue">${esc(c.cue)}</p>` : ''}</div>
        <div class="model__more"><ul class="families">${groups.map(g => `<li><button type="button" class="family" data-act="lib-group" data-group="${esc(g.id)}"><span class="family__name">${esc(g.label)}</span><span class="family__count">${figure(g.in, 'of ' + num(g.total))}</span>${meter(g.in / g.total)}</button></li>`).join('')}</ul>
          ${others.length ? `<h3 class="block__title">More from ${esc(c.make)}</h3>${shelf(app, lib, others, 'shelf--all')}` : ''}</div>
      </div>`;
  }

  function name(app) {
    return `${Shift.pages.head('Your name')}
      <div class="page page--name">${Shift.flow.ask(app, 'name', 'Save')}</div>`;
  }

  // Progress is only in this browser, so there is a way to take it along: a file, saved here and opened there.
  function progress(app) {
    const { found, session } = app, tell = (title, lib, state) => { const n = lib.count(); return `<div class="kept"><h2 class="kept__who">${title}</h2>
      <p class="kept__cars">${figure(n.in, `of ${num(n.total)} cars`)}</p><p class="kept__more">${esc([state.name, `${num(state.log.length)} ${state.log.length === 1 ? 'round' : 'rounds'}`].filter(Boolean).join(', '))}</p></div>`; };
    const here = session && session.state.log.length + session.library().count().in > 0;
    const file = `<input type="file" accept=".txt,.json,text/plain" data-change="keep-file" aria-label="Progress file" hidden>`;
    if (found) return `${Shift.pages.head('Open progress')}<div class="page page--keep">
      <div class="kepts">${tell('In the file', found.lib, found.state)}${here ? tell('On this device', session.library(), session.state) : ''}</div>
      ${here ? '<p class="keep__text">The file takes the place of what is on this device.</p>' : ''}
      <div class="card-actions">${key('keep-use', here ? 'Replace with the file' : 'Continue with this', { kind: 'key--go' })}${key('keep-cancel', 'Cancel')}</div></div>`;
    const phone = /iPhone|iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const install = Shift.save.inArtifact() || installed ? '' : app.offer ? key('install', 'Install Long Garage')
      : phone ? `<p class="keep__text">In Safari tap Share, then Add to Home Screen. The game there starts empty: save your progress here first, then open the file there.</p>` : '';
    const [name_, type] = ['long-garage-progress.txt', 'text/plain'];
    return `${Shift.pages.head('Your progress')}<div class="page page--keep">
      ${here ? `<section class="keep"><h2 class="block__title">Save</h2><p class="keep__text">Your progress is only in this browser. Save it to a file to keep it safe or to go on with it on another device.</p>
        <div class="card-actions">${key('keep-save', 'Save to a file', { kind: 'key--go' })}${!Shift.save.inArtifact() && Shift.save.canShare(name_, type) ? key('keep-share', 'Send to another device') : ''}</div></section>` : ''}
      <section class="keep"><h2 class="block__title">Open</h2><p class="keep__text">Go on from a file you saved earlier.</p>
        <div class="card-actions">${key('keep-open', 'Open a saved file')}</div>${file}</section>
      ${install ? `<section class="keep"><h2 class="block__title">On your home screen</h2>${install}</section>` : ''}
      <p class="card-status" role="status"></p></div>`;
  }

  Object.assign(Shift.pages, { yours, list, group, car: carPage, name, keep: progress });
})(window);
