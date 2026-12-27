// The way through the app: the intro, the main menu (home) and the end of a round, with the moment a car joins.
// Markup only, apart from the join motion; app.js moves between the screens.
(root => {
  const Shift = root.Shift;
  const { esc, num, icon, logo, penMark, stones, car, label, key, meter, figure, partOf } = Shift.ui;
  const many = (n, one, more = one + 's') => `${num(n)} ${n === 1 ? one : more}`;
  // A car as a place in the library: grey underneath, the colour picture over it once it is yours.
  const stack = c => `<span class="stack">${car(c, { v: 'g', cls: 'stack__under' })}${car(c, { v: 's', cls: 'stack__colour' })}</span>`;

  /* ---------- the first visit ---------- */
// The game, playing itself: cars wait in the dark, one rolls into the light, is named, and turns to colour.
  // Drawn before the car data is here, from data/first.js.
  function intro(app) {
    return `<div class="intro">
      <p class="intro__brand">${logo()}<span class="wordmark">Long Garage</span></p>
      <h1 class="intro__line">How many cars can you name?</h1>
      <div class="lineup" aria-hidden="true"><div class="lineup__floor"></div><p class="lineup__name"></p></div>
      <div class="intro__go"><button type="button" class="key key--go" data-act="who" data-primary><span class="key__label"><span class="key__main">Play</span></span><kbd class="key__n">Enter</kbd></button>
        <p class="intro__note">${figure(num(root.FIRST.total))} cars to collect</p></div>
      ${ask(app, 'start', 'Play', '<button type="button" class="link" data-act="keep">I have saved progress</button>')}</div>`;
  }
  // The name, written straight on the screen. It sits at the top, so a phone's keyboard opens below it and nothing moves.
  const ask = (app, form, go, more = '') => `<form class="ask" data-form="${form}" novalidate><label class="ask__label" for="player">Who’s playing?</label>
      <input id="player" class="ask__name" name="player" type="text" maxlength="16" placeholder="Your name" autocomplete="given-name" autocapitalize="words" autocorrect="off" enterkeyhint="go" spellcheck="false" value="${esc(app.session?.state.name || '')}" data-focus>
      <button type="submit" class="key key--go"><span class="key__label"><span class="key__main">${go}</span></span></button>
      <p class="ask__note">You can leave it empty. It stays on this device.</p>${more}</form>`;
  // Resolves when the cars that open the show are there.
  function startLineup(app, box) {
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const cars = root.FIRST.cars, name = box.querySelector('.lineup__name');
    if (cars.length < 3) return Promise.resolve();
    const nodes = [];
    let at = 0, timers = [];
    const later = (fn, ms) => timers.push(setTimeout(() => box.isConnected && fn(), ms));
    // How far a car stands from the light: 0 in it, 1 next in line on the right, -1 just left.
    const place = i => { const n = cars.length, d = (i - at % n + n) % n; return d > n / 2 ? d - n : d; };
    const add = i => {
      if (nodes[i]) return null;
      const node = document.createElement('div');
      node.className = 'lineup__car';
      node.innerHTML = car(cars[i]);
      nodes[i] = node;
      node.style.setProperty('--d', place(i));
      box.append(node);
      return Shift.images.flatten(node.firstElementChild).then(() => node.classList.add('is-ready'));
    };
    const light = () => {
      const c = cars[at % cars.length];
      name.innerHTML = label(c.make, c.name);
      name.classList.add('is-on');
      nodes[at % cars.length].classList.add('is-lit');
    };
    const step = () => {
      timers = [];
      // The next car must be there before the line moves.
      if (document.hidden || !nodes[(at + 1) % cars.length]?.classList.contains('is-ready')) return later(step, 600);
      name.classList.remove('is-on');
      nodes[at % cars.length].classList.remove('is-lit');
      at++;
      nodes.forEach((node, i) => {
        const d = place(i), from = Number(node.style.getPropertyValue('--d'));
        node.classList.toggle('is-jump', Math.abs(d - from) > 1);
        node.style.setProperty('--d', d);
      });
      later(light, 950);
      later(step, 3600);
    };
    const shown = Promise.all([0, 1, cars.length - 1].map(add));
    later(light, calm ? 0 : 900);
    if (calm) return shown;
    later(() => cars.forEach((_, i) => add(i)), 1800);
    later(step, 3600);
    return shown;
  }

  /* ---------- the main menu ---------- */
  const tile = (g, gain = 0) => {
    const left = g.total - g.in;
    return `<span class="family__name">${esc(g.label)}</span><span class="family__count">${figure(g.in, 'of ' + num(g.total))}${gain ? `<span class="know__gain">+${gain}</span>` : ''}</span>${meter(g.in / g.total)}
      ${left && left <= 12 ? `<span class="family__left">${many(left, 'car')} to go</span>` : ''}`;
  };

  // One game. Without a set it is the normal one, with all cars; with a set it is that part only.
  function modeTile(app, m, setId = 'all') {
    const session = app.session, lib = session.library(), whole = setId === 'all';
    const current = session.openRound(m.id, setId);
    let done, total, words;
    if (!whole) words = many(Shift.pool(m, setId).length, m.adds ? 'car' : 'question');
    else if (m.adds) { done = session.modeStats(m).named; total = m.items().length; words = `${num(done)} of ${num(total)} named`; }
    else if (m.counts === 'answers') { const x = session.modeStats(m); done = x.named; total = x.total; words = `${num(done)} of ${num(total)} known`; }
    else { ({ done, total } = lib.pages(m.id)); words = `${num(done)} of ${many(total, 'page')} filled`; }
    return `<li><button type="button" class="mode mode--${partOf(m)}${current ? ' is-waiting' : ''}" data-act="mode" data-mode="${esc(m.id)}" data-set="${esc(setId)}">
        <span class="mode__name"><i class="mode__dot"></i>${esc(m.name)}</span><span class="mode__about">${esc(m.description)}</span>
        <span class="mode__line">${current ? `Question ${current.position + 1} of ${current.slots.length} waiting` : words}</span>${whole ? meter(total ? done / total : 0, partOf(m)) : ''}</button></li>`;
  }

  function home(app) {
    const session = app.session, s = session.state, lib = session.library(), n = lib.count();
    const rank = session.rank();
    // The newest cars, then the grey ones that could be next.
    const latest = lib.latest(5);
    const next = [...lib.cars.filter(c => lib.state(c.id) === 'met'), ...lib.sort(lib.cars).filter(c => lib.state(c.id) === 'unseen')];
    const greys = [...new Set(next)].slice(0, 7 - latest.length);
    let turn = 0;
    const row = latest.map(c => {
      const fresh = lib.joinedAt(c.id) > (s.seenMenu || 0);
      return `<span class="lib-card__car${fresh ? ' is-new' : ''}"${fresh ? ` style="--i:${turn++}"` : ''}>${fresh ? stack(c) : car(c, { v: 's' })}</span>`;
    }).join('') + greys.map(c => `<span class="lib-card__car">${car(c, { v: 'g' })}</span>`).join('');

    // From every answer given, so an unfinished first round counts too.
    const played = Shift.modes.map(m => session.modeStats(m)).reduce((a, x) => ({ right: a.right + x.right, total: a.total + x.answered }), { right: 0, total: 0 });
    const facts = [[num(s.log.length), s.log.length === 1 ? 'round played' : 'rounds played'],
      [played.total ? Math.round(played.right / played.total * 100) + '%' : '0%', 'answered right'],
      [num(n.complete), n.complete === 1 ? 'car complete' : 'cars complete']];

    const mode = Shift.byId(s.mode);
    // A part that is played to the end gives way to the normal game.
    if (s.set !== 'everyday' && !session.openRound(mode.id, session.setFor(mode.id))) s.set = 'all';
    const setId = session.setFor(mode.id);
    const set = Shift.setById(setId);
    const waiting = session.openRound(mode.id, setId);
    const others = session.unfinished().filter(r => r.mode !== mode || r.setId !== setId).slice(0, 4);
    const what = waiting ? `${mode.name}, ${set.name}, question ${waiting.position + 1} of ${waiting.slots.length}` : `${mode.name}, ${set.name}`;

    const group = (title, aside, list) => list.length ? `<h2 class="block__title">${title}<span class="block__aside">${aside}</span></h2><ul class="modes">${list.map(m => modeTile(app, m)).join('')}</ul>` : '';

    return `<header class="bar bar--page bar--home"><span class="bar__brand">${logo()}<span class="wordmark">Long Garage</span></span></header>
      <div class="home">
        <section class="home__who"><h1 class="home__name">${s.name ? esc(s.name) : 'Welcome'}</h1></section>
        <button type="button" class="stat-card" data-act="stats" aria-label="Your progress. Rank ${esc(rank.name)}. Stats">
          <span class="stat-card__title">Your progress${icon('next')}</span>
          <span class="stat-card__top">${Shift.pages.standing(session, lib, 'span')}</span>
          <span class="stat-card__nums">${facts.map(([v, t]) => `<span><b class="num">${v}</b><span>${t}</span></span>`).join('')}</span></button>
        <button type="button" class="lib-card" data-act="library" aria-label="Your library, ${n.in} of ${n.total} cars">
          <span class="lib-card__title"><span>Your library</span><span class="lib-card__count">${figure(n.in, `of ${num(n.total)}`)}${icon('next')}</span></span>
          <span class="lib-card__row" aria-hidden="true">${row}</span>
          ${latest.length ? '' : '<span class="lib-card__note">Empty for now. Name a car from its photo and it turns to colour here.</span>'}</button>
        <div class="home__play">${key('play', waiting ? 'Continue round' : 'Play', { sub: what, hint: 'Enter', kind: 'key--go', attrs: 'data-primary' })}</div>
        ${others.length ? `<section class="block block--open"><h2 class="block__title">Unfinished rounds</h2><ul class="rows">${others.map(r => `<li class="row"><button type="button" class="row__body" data-act="mode" data-mode="${esc(r.mode.id)}" data-set="${esc(r.setId)}">
          <span class="row__main"><span class="row__label">${esc(r.mode.name)}, ${esc(Shift.setById(r.setId).name)}</span></span>
          <span class="row__value">${figure(r.current.position + 1, 'of ' + r.current.slots.length)}${icon('next')}</span></button></li>`).join('')}</ul></section>` : ''}
        <section class="block block--modes">${group('Add cars', 'Name it and it is yours', Shift.modes.filter(m => m.adds && m.items().length))}
          ${group('Complete your cars', 'Fill in each car’s page', Shift.modes.filter(m => !m.adds))}</section>
        <div class="home__foot"><nav class="home__minor" aria-label="More"><button type="button" data-act="stats">Stats</button>
          <button type="button" data-act="keep">Save or move progress</button><button type="button" data-act="name">Change name</button><button type="button" data-act="credits">Sources and credits</button></nav></div>
      </div>`;
  }

  /* ---------- the end of a round ---------- */
  // One entry per thing asked: a car that came back later in the round has one place.
  function summary(app, g) {
    const lib = app.session.library(), mode = g.mode;
    const seen = new Map();
    for (const a of g.current.answers) {
      const item = mode.item(a.id);
      if (!item) continue;
      const was = seen.get(a.id) || { item, id: a.id, car: a.car ? lib.car(a.car) : null };
      was.right ||= a.correct; was.joined ||= a.joined; was.completed ||= a.completed;
      was.filled ||= a.filled; was.last = a;
      seen.set(a.id, was);
    }
    return { lib, list: [...seen.values()], right: g.current.answers.filter(a => a.correct).length, asked: g.current.answers.length };
  }

  function slotHTML({ lib, list }, adds, mode, live) {
    let i = 0;
    return list.map(x => {
      const c = x.car;
      const state = c ? lib.state(c.id) : 'none';
      const short = c ? (c.model.length < 3 ? `${c.make} ${c.model}` : c.model) : x.item.model || mode.cell(x.item).label;
      if (!c) return `<li class="slot slot--text slot--${x.right ? 'in' : 'met'}"><button type="button" data-act="item" data-item="${esc(x.id)}" aria-label="${esc(mode.cell(x.item).label)}: ${x.right ? 'right' : 'missed'}"><span class="slot__word">${esc(short)}</span><span class="slot__name">${x.right ? 'Right' : 'Missed'}</span></button></li>`;
      const turns = live && x.joined;
      const words = x.joined ? 'joined your library' : state === 'in' ? 'in your library' : 'met, not in your library yet';
      // In a mode that fills pages, a grey car that was just filled says so.
      const tag = state === 'in' ? '' : x.filled ? '<span class="slot__tag slot__tag--filled" aria-hidden="true">filled</span>' : '<span class="slot__tag" aria-hidden="true">met</span>';
      return `<li class="slot slot--${turns ? 'wait' : state === 'in' ? 'in' : 'met'}${turns ? ' slot--join' : ''}" style="--i:${turns ? i++ : 0}"><button type="button" data-act="car" data-id="${esc(c.id)}" aria-label="${esc(c.name)}: ${words}${x.filled ? ', page filled in' : ''}">
        ${state === 'in' ? stack(c) : car(c, { v: 'g' })}${stones(c.rarity)}${mode.answerType === 'typed' && x.right ? penMark : ''}<span class="slot__name" aria-hidden="true">${esc(short)}</span>${tag}</button></li>`;
    }).join('');
  }

  function end(app, g, live) {
    const session = app.session, s = session.state, mode = g.mode;
    const sum = summary(app, g);
    const { lib, list, right, asked } = sum;
    const joined = list.filter(x => x.joined);
    const met = list.filter(x => x.car && lib.state(x.car.id) !== 'in').length;
    const filled = g.current.answers.filter(a => a.filled).length;
    const completed = g.current.answers.filter(a => a.completed).length;
    // In a game that is not about pages: what the player knows now and did not when the round began.
    const learned = mode.counts === 'answers' ? list.filter(x => x.right && g.current.before?.[x.id] !== 'named' && g.current.before?.[x.id] !== 'close').length : 0;
    const typed = g.current.answers.filter(a => a.fromMemory).length;
    const count = mode.adds ? joined.length || typed : learned || filled;
    // The longest run that went through this round.
    const run = Math.max(0, ...g.current.answers.map(a => a.combo || 0));
    let head, sub;
    if (mode.adds) {
      head = !joined.length && typed ? `${typed === 1 ? 'car' : 'cars'} typed from memory` : count ? `${count === 1 ? 'car' : 'cars'} joined your library` : 'No new cars this time';
      const rest = met ? `${met === 1 ? 'One is' : `${num(met)} are`} met and ${met === 1 ? 'stays' : 'stay'} grey until you name ${met === 1 ? 'it' : 'them'}.` : '';
      const had = list.length - joined.length - met;
      sub = [`${right} of ${asked} right${run >= 3 ? `, ${run} in a row` : ''}.`, count || !met ? '' : 'You have seen them now, and they come back.', typed ? '' : rest, had && !typed ? `${had === list.length ? 'All' : num(had)} ${had === 1 ? 'was' : 'were'} already yours.` : '', joined.length && typed ? `${num(typed)} typed from memory for the first time.` : ''].filter(Boolean).join(' ');
    } else {
      if (mode.counts === 'answers') head = learned ? `new ${learned === 1 ? 'answer' : 'answers'} you know` : 'No new answers this time';
      else head = count ? `${count === 1 ? 'page' : 'pages'} filled in` : 'No new pages this time';
      sub = [`${right} of ${asked} right${run >= 3 ? `, ${run} in a row` : ''}.`, mode.counts === 'answers' && filled ? `${many(filled, 'page')} filled in on the way.` : '', completed ? `${many(completed, 'car')} complete.` : '', !count && right ? 'Those were already filled in.' : ''].filter(Boolean).join(' ');
    }

    // The whole library, and the two groups this round moved most.
    const moved = joined.length ? joined : list.filter(x => x.car);
    const top = by => {
      const tally = new Map();
      for (const x of moved) tally.set(x.car[by], (tally.get(x.car[by]) || 0) + 1);
      const [name] = [...tally].sort((a, b) => b[1] - a[1])[0] || [];
      return name === undefined ? null : lib.groups(by).find(x => x.name === name);
    };
    const n = lib.count();
    const families = [{ label: 'All cars', in: n.in, total: n.total, act: 'data-act="library"', gain: joined.length },
      ...['type', 'make'].map(by => { const x = top(by); return x && { ...x, act: `data-act="lib-group" data-group="${esc(x.id)}"`, gain: joined.filter(j => j.car[by] === x.name).length }; })].filter(Boolean);

    const plan = g.next();
    const line = [plan.missed && `${plan.missed} to try again`, plan.fresh && `${plan.fresh} new`, plan.known && `${plan.known} seen before`].filter(Boolean).join(', ');
    const first = s.log.length === 1;
    return `<header class="bar bar--page"><button type="button" class="bar__menu bar__menu--label" data-act="menu" aria-label="Main menu">${icon('menu')}<span>Menu</span></button>
        <p class="bar__where"><span class="bar__title">${first ? 'First round' : 'Round done'}</span><span class="bar__mode">${esc(mode.name)}</span>${g.setId === 'all' ? '' : `<span class="bar__tag">${esc(Shift.setById(g.setId).name)}</span>`}</p></header>
      <div class="over over--flow${live && joined.length ? ' is-joining' : ''}">
        <section class="result">${count ? `<p class="result__score"><span class="num" data-count="${count}">${live && joined.length ? 0 : num(count)}</span></p>` : ''}
          <div><h1 class="result__head">${esc(head)}</h1><p class="result__sub">${esc(sub)}</p></div></section>
        <ol class="slots" data-n="${list.length}" aria-label="The ${mode.adds ? 'cars' : 'questions'} of this round">${slotHTML(sum, mode.adds, mode, live)}</ol>
        <div class="over__side">
          <section class="block block--fill"><h2 class="block__title">Your library now<button type="button" class="block__link" data-act="review">Review answers</button></h2>
            <ul class="families families--wide">${families.map(f => `<li><button type="button" class="family" ${f.act} style="--from:${f.in ? (f.in - f.gain) / f.in : 1}">
              <span class="family__name">${esc(f.label)}</span><span class="family__count"><span class="num" data-final="${num(f.in)}">${num(live && joined.length ? f.in - f.gain : f.in)}<span class="unit">of ${num(f.total)}</span></span>${f.gain ? `<span class="know__gain">+${f.gain}</span>` : ''}</span>${meter(f.in / f.total)}</button></li>`).join('')}</ul></section>
        </div>
        <div class="dock dock--over dock--two">${first ? '<p class="dock__note">Your library, the other games and your stats live in the main menu.</p>' : ''}
          ${key('again', 'Continue', { sub: line, hint: 'Enter', kind: 'key--go', attrs: 'data-primary' })}
          ${key('menu', 'Main menu', { hint: 'M', kind: 'key--quiet' })}</div>
      </div>`;
  }

  /* ---------- the moment a car joins ---------- */
  let timers = [], finishing = null;
  // Grey turns to colour one car at a time, the count moves with it, then the meters. Any tap or key ends it at once.
  function join(screen) {
    finish();
    const over = screen.querySelector('.over.is-joining');
    if (!over) return;
    const slots = [...over.querySelectorAll('.slot--join')];
    const counter = over.querySelector('[data-count]');
    const set = (el, text) => { el.textContent = text; el.classList.remove('is-tick'); void el.offsetWidth; el.classList.add('is-tick'); };
    const turn = (slot, i) => { slot.classList.replace('slot--wait', 'slot--turn'); if (counter) set(counter, num(i + 1)); };
    const grow = () => {
      over.classList.remove('is-joining');
      over.classList.add('is-grown');
      for (const el of over.querySelectorAll('[data-final]')) el.firstChild.textContent = el.dataset.final;
    };
    finishing = () => {
      for (const slot of slots) slot.classList.remove('slot--wait', 'slot--turn'), slot.classList.add('slot--in');
      if (counter) counter.textContent = num(Number(counter.dataset.count));
      grow();
    };
    timers = slots.map((slot, i) => setTimeout(() => turn(slot, i), 300 + i * 180));
    timers.push(setTimeout(() => { grow(); finishing = null; }, 300 + slots.length * 180 + 260));
  }
  function finish() {
    timers.forEach(clearTimeout);
    timers = [];
    finishing?.();
    finishing = null;
  }

  /* ---------- a new rank, new achievements ---------- */
  // Shown over the finished round, once. The old rank gives way to the new one while its key goes down and lights up.
  function moment(app, { rank, got }, live) {
    const now = app.session.rank(), names = now.ranks.map(r => r[0]);
    const next = rank && now.ranks[rank.to + 1];
    // Eight keys fit, whatever the number of ranks: those around the new one.
    const first = rank ? Math.max(0, Math.min(rank.to - 4, names.length - 8)) : 0;
    const shown = got.slice(0, rank ? 4 : 6), more = got.length - shown.length;
    return `<div class="moment${live ? ' is-live' : ''}" role="dialog" aria-modal="true" aria-label="${rank ? `New rank: ${names[rank.to]}` : 'New achievements'}">
      <div class="moment__in">${rank ? `<section class="moment__rank"><p class="moment__over">New rank</p>
          <div class="moment__names"><span class="moment__was" aria-hidden="true">${names[rank.from]}</span><h2 class="moment__now">${names[rank.to]}</h2></div>
          <ol class="moment__keys" aria-hidden="true">${names.map((_, i) => i).slice(first, first + 8).map(i => `<li class="${i > rank.from && i <= rank.to ? 'is-new' : i <= rank.from ? 'is-had' : ''}" style="--i:${i - first}">${i + 1}</li>`).join('')}</ol>
          <p class="moment__next">${next ? `${next[0]} at ${num(next[1])} facts. You have ${num(now.done)}.` : 'The top, until more cars come.'}</p></section>` : ''}
        ${shown.length ? `<section class="moment__got${shown.length > 3 ? ' moment__got--many' : ''}" style="--at:${rank ? 1500 : 250}ms"><p class="moment__over">${got.length === 1 ? 'Achievement' : `${num(got.length)} achievements`}</p>
          ${shown.map((a, i) => `<div class="award" style="--i:${i}"><span class="award__key">${icon('check')}</span><span><h3 class="award__name">${esc(a.name)}</h3><p class="award__text">${esc(a.text)}</p></span></div>`).join('')}
          ${more ? `<p class="moment__more">And ${num(more)} more, in your stats.</p>` : ''}</section>` : ''}</div>
      <div class="moment__dock">${key('moment', 'Continue', { hint: 'Enter', kind: 'key--go', attrs: 'data-primary' })}</div></div>`;
  }

  Shift.flow = { moment, modeTile, intro, ask, startLineup, home, end, join, finish, stack };
})(window);
