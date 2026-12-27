// The shell: which screen is showing and how Back leaves it, the live question, the pages over it, and input.
// It asks the registries what to draw and names no mode or set.
(() => {
  const Shift = window.Shift;
  const { esc, num, icon, mark, penMark, stones, car, cut, covers, pieces, label, credit, key, iconButton, figure } = Shift.ui;
  const KEY = Shift.data.KEY;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const game = $('#app'), layer = $('#layer'), zoomBox = $('#zoom');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const say = text => { $('#say').textContent = text; };

  const app = { session: null, showAll: {}, statTab: 'overview', library: null, lib: { filter: 'all', by: 'type', query: '' }, newCars: new Set() };
  const freshLibrary = () => ({ open: false, query: '', make: '', year: '', type: '', set: 'all', photos: false, sort: 'photos', page: 1 });
  app.library = freshLibrary();

  /* ---------- save ---------- */
  function save() { try { localStorage.setItem(KEY, JSON.stringify(app.session.state)); } catch { /* plays without saving */ } }
  function load() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { saved = null; }
    try {
      app.session = Shift.createSession(saved);
      app.session.mixups();
      app.session.achievements();
    } catch { app.session = Shift.createSession(null); }
  }
  // Everything but the first screen needs the car data.
  const ready = () => Shift.data.load().then(() => { if (!app.session) { load(); Shift.sets(); } });

  /* ---------- shared pieces of the play screen ---------- */
  let openedAt = 0, answeredAt = 0, endedAt = 0, revealTimer = 0, closeMoment = null;
  const current = () => app.session.game();
  const redeemed = (answers, i) => answers[i] && !answers[i].correct && answers.slice(i + 1).some(a => a?.correct && a.id === answers[i].id);
  // One step per question; the state is carried by shape as well as colour.
  function trackHTML(g) {
    const words = { right: 'right', wrong: 'wrong', partial: 'right maker', now: 'current', ahead: 'to come' };
    const run = app.session.state.combo;
    const steps = g.pips().map((p, i) => redeemed(g.current.answers, i) ? 'right' : g.current.answers[i]?.partial ? 'partial' : p);
    return `<div class="track"><ol class="track__steps" aria-label="Question ${g.current.position + 1} of ${steps.length}">${steps.map((s, i) =>
      `<li class="step step--${s}" aria-label="${i + 1}: ${words[s]}"></li>`).join('')}</ol>${run >= 3 && !g.answered() ? `<span class="track__run" aria-label="${run} right in a row">×${run}</span>` : ''}<span class="track__count">${figure(g.current.position + 1, 'of ' + steps.length)}</span></div>`;
  }
  function barHTML(g, { title = '', track = true } = {}) {
    const set = Shift.setById(g.setId);
    return `<header class="bar bar--round"><button type="button" class="bar__menu bar__menu--label" data-act="menu" aria-label="Menu. The round is saved">${icon('menu')}<span>Menu</span><kbd>M</kbd></button>
      <p class="bar__where">${title ? `<span class="bar__title">${esc(title)}</span>` : ''}<span class="bar__mode">${esc(g.mode.name)}</span>${g.setId === 'all' ? '' : `<span class="bar__tag">${esc(set.name)}</span>`}</p>
      ${track ? trackHTML(g) : ''}</header>`;
  }
  // The photo that stands for an item, whatever the mode.
  const refOf = (mode, item) => mode.prompt(item)?.photos?.[0] || item.photo || Shift.catalog.photo(item.car.key);
  const makeOf = (item, ref) => item?.make || ref?.make;

  const underHTML = (ref, extra = '') => `<div class="under">${credit(ref, 'credit--main')}${extra}<button type="button" class="under__zoom" data-act="zoom" aria-label="Enlarge photo">${icon('expand')}</button></div>`;
  const soloStage = (ref, { hidden = false, alt = '', cls = '' } = {}) =>
    `<div class="stage stage--solo ${cls}"><div class="bay">${car(ref, { hidden, alt: hidden ? 'Mystery car' : alt, cls: 'car--main' })}</div>${underHTML(ref)}</div>`;
  // Words standing where the car will arrive.
  const textStage = (over, main) => {
    const longest = Math.max(4, ...String(main).split(/\s+/).map(w => w.length));
    return `<div class="stage stage--text"><div class="bay"><div class="subject"><p class="subject__over">${esc(over)}</p><p class="subject__main" style="--n:${longest};--len:${String(main).length}">${esc(main)}</p></div></div><div class="under"></div></div>`;
  };
  const duoStage = (mode, options) => `<div class="stage stage--duo${options.length > 2 ? ' stage--many' : ''}">${options.map((id, i) => {
    const o = mode.option(id);
    return `<button type="button" class="side answer" data-act="answer" data-key="${esc(id)}"><span class="side__bay">${car(o.photo, { alt: o.label })}</span>
      <span class="side__text"><kbd class="key__n">${i + 1}</kbd><span class="side__name">${esc(o.label)}</span></span></button>`;
  }).join('')}</div>`;

  function keyHTML(mode, id, i) {
    const o = mode.option(id);
    const make = o.photo?.make;
    const parts = String(o.label).match(/^([\d.]+) L (.*)$/);
    const inner = parts ? `<span class="key__lead num">${parts[1]}<span class="unit">L</span></span><span class="key__main">${esc(parts[2])}</span>`
      : make && o.label.startsWith(make + ' ') ? `<span class="key__lead">${esc(make)}</span> <span class="key__main">${esc(o.label.slice(make.length + 1))}</span>`
        : `<span class="key__main">${esc(o.label)}</span>`;
    return `<button type="button" class="key answer${parts ? ' key--fact' : ''}" data-act="answer" data-key="${esc(id)}"><kbd class="key__n">${i + 1}</kbd><span class="key__label">${inner}</span></button>`;
  }
  const answersHTML = (mode, options) => {
    const long = options.some(id => { const l = mode.option(id).label; return l.length > 23 && !/^[\d.]+ L /.test(l); });
    return `<div class="answers" role="group" aria-label="Answers" data-n="${options.length}"${long ? ' data-long' : ''}>${options.map((id, i) => keyHTML(mode, id, i)).join('')}</div>`;
  };
  // Typed answers are written where the headline is: at the top, so a phone's keyboard opens below it and nothing moves.
  const typedHTML = title => `<h1 class="sr">${esc(title)}</h1><form id="typed" class="typed" novalidate>
      <input id="guess" class="typed__field" type="text" aria-label="Maker and model" placeholder="${esc(title)}" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="go" maxlength="60"></form>`;
  const skipHTML = '<button type="button" class="skip" data-act="idk">I don’t know<kbd>0</kbd></button>';
  const hintsHTML = list => list.map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('');

  /* ---------- the question ---------- */
  function open(animate = true) {
    clearTimeout(revealTimer);
    const g = app.session.open();
    save();
    renderQuestion(animate);
    const done = g.answered();
    if (done) showAnswer(done, false);
  }

  const sameMaker = (mode, q) => new Set(q.options.map(id => mode.option(id).photo?.make)).size === 1;
  function renderQuestion(animate) {
    const g = current();
    // The next car comes in while this one is being thought about.
    setTimeout(() => preloadNext(g), 900);
    const q = g.question();
    const mode = g.mode;
    const item = mode.item(q.id);
    const prompt = mode.prompt(item);
    const ask = mode.ask(item, q.level, q.kind);
    const again = q.kind === 'missed';
    const status = !app.session.state.log.length && !g.current.position ? 'Question 1 of your first round' : again ? 'This one got past you' : q.kind === 'new' ? 'New to you' : 'You have seen this one';
    const typed = mode.answerType === 'typed';
    const duo = mode.answerType === 'photo';
    let stage, over = status, quiet = false, note = '';
    if (duo) { stage = duoStage(mode, q.options); over = prompt.text || ask.sub || status; }
    else if (prompt.photos) {
      stage = soloStage(prompt.photos[0], { hidden: !prompt.revealed, alt: prompt.caption || '' });
      over = prompt.caption || [status, q.level === 2 ? sameMaker(mode, q) ? `all ${item.make}` : 'near twins' : q.level === 1 ? 'all the same body type' : ''].filter(Boolean).join(', ');
      if (typed || prompt.caption) note = '';
    } else if (prompt.question) {
      // The question is the subject. The headline only repeats it for a screen reader.
      quiet = true;
      over = prompt.note;
      stage = `<div class="stage stage--text stage--question"><div class="bay"><div class="subject"><p class="subject__question" aria-hidden="true">${esc(prompt.question)}</p></div></div><div class="under"></div></div>`;
    } else if (cut(item.photo)) {
      stage = soloStage(item.photo, { alt: item.name });
      over = `${prompt.text}, ${item.market} market`;
      over += '. Combustion engine only';
    } else {
      // No picture: the words are the subject.
      const asks = ask.title === 'Who makes it?';
      quiet = asks;
      stage = textStage(asks ? 'Who makes the' : prompt.note, asks ? `${prompt.text}?` : prompt.text);
      if (!asks) over = `${over}. Combustion engine only`;
    }
    const dock = typed ? `
      <p class="typed__hint">Close enough counts. The maker is optional.</p>
        <button type="submit" form="typed" class="key key--go"><span class="key__label"><span class="key__main">Check</span></span><kbd class="key__n">Enter</kbd></button>${skipHTML}`
      : `${note ? `<p class="dock__note">${esc(note)}</p>` : ''}${duo ? q.options.length > 2 ? '' : `<div class="answers answers--two" role="group" aria-label="Answers" data-n="2">${q.options.map((id, i) =>
        `<button type="button" class="key answer" data-act="answer" data-key="${esc(id)}" aria-label="${esc(mode.option(id).label)}"><kbd class="key__n">${i + 1}</kbd><span class="key__label"><span class="key__main"><span class="on-phone">${['Top car', 'Bottom car'][i]}</span><span class="on-wide">${['Left car', 'Right car'][i]}</span></span></span></button>`).join('')}</div>`
        : answersHTML(mode, q.options)}${skipHTML}`;
    game.className = 'screen screen-question';
    game.innerHTML = `${barHTML(g)}
      <div class="play play--ask ${duo ? 'play--duo' : ''} ${typed ? 'play--typed' : ''} ${animate ? 'is-entering' : ''}">
        <div class="head head--ask${quiet ? ' head--quiet' : ''}${!quiet && !typed && ask.title.length > 34 ? ' head--sentence' : ''}"><p class="head__over">${esc(over)}</p>${typed ? typedHTML(ask.title) : `<h1 class="head__main">${esc(ask.title)}</h1>`}</div>
        ${stage}
        <div class="lower"><div class="panel"></div><div class="dock">${dock}</div></div>
        <p class="hints">${hintsHTML(typed ? [['Enter', 'Check']] : [[duo ? '1 2' : `1–${q.options.length}`, 'Answer'], ['0', 'I don’t know'], ['Z', 'Enlarge'], ['M', 'Menu, the round waits']])}</p>
      </div>`;
    if (typed && matchMedia('(pointer: fine)').matches) $('#guess').focus({ preventScroll: true });
    openedAt = performance.now();
    // The library pictures of the car in play, so the slot under the answer is there at once.
    if (item.photo?.id || item.carId) { const id = item.carId || item.photo.id; Shift.images.preload(id, 's'); Shift.images.preload(id, 'g'); }
  }

  function answer(value) {
    const g = current();
    if (!g.question() || g.answered()) return;
    const result = app.session.answer(value);
    save();
    // The key shows the verdict for a moment, then the answer comes in.
    for (const el of $$('.answer', game)) {
      el.disabled = true;
      const right = el.dataset.key === result.answer || (result.correct && el.dataset.key === result.picked);
      if (right) el.classList.add('is-right');
      else if (el.dataset.key === result.picked) el.classList.add(result.partial ? 'is-partial' : 'is-wrong');
    }
    const kind = kindOf(result);
    document.activeElement?.blur();
    if (reduced.matches || g.mode.answerType === 'typed' || value === null) return showAnswer(result, true);
    revealTimer = setTimeout(() => showAnswer(result, true), 260);
  }

  const kindOf = r => r.correct ? 'right' : r.partial ? 'partial' : r.picked === null && !r.typed ? 'none' : 'wrong';
  const words = { right: 'Right', partial: 'Right maker', wrong: 'Not this time', none: 'No answer' };

  // What the answer did to the library. A car newly named turns from grey to colour in front of the player.
  function joinedHTML(result, live) {
    const lib = app.session.library(), c = lib.car(result.car);
    const all = lib.count(), type = lib.groups('type').find(g => g.name === c.type);
    const turning = live && !reduced.matches;
    return `<button type="button" class="gain gain--joined gain--${c.rarity.toLowerCase()}${turning ? ' is-live' : ''}" data-act="car" data-id="${esc(c.id)}"><span class="gain__pic">${Shift.flow.stack(c)}${result.fromMemory ? penMark : ''}</span>
      <span class="gain__text"><span class="gain__line">${c.rarity === 'Common' ? 'Joined your library' : `${stones(c.rarity)}${c.rarity}, now yours`}</span><span class="gain__num"><span>${figure(all.in, 'of ' + num(all.total))}</span><span class="gain__and">${esc(type.label)} ${figure(type.in, 'of ' + num(type.total))}</span></span></span></button>`;
  }
  // A car that was already yours, now named with nothing to choose from.
  function memoryHTML(result) {
    const lib = app.session.library(), c = lib.car(result.car), all = lib.count();
    return `<button type="button" class="gain gain--typed" data-act="car" data-id="${esc(c.id)}"><span class="gain__pic">${car(c, { v: 's' })}${penMark}</span>
      <span class="gain__text"><span class="gain__line">Typed from memory</span><span class="gain__num"><span>${figure(all.typed, 'of ' + num(all.total))}</span></span></span></button>`;
  }
  const metHTML = result => `<div class="gain gain--met"><span class="gain__pic">${car(app.session.library().car(result.car), { v: 'g' })}</span>
    <span class="gain__text"><span class="gain__line">Met, not in your library yet</span><span class="gain__num">It stays grey until you name it.</span></span></div>`;
  function filledHTML(result) {
    const part = app.session.library().parts(result.car).find(p => p.id === result.filled);
    return `<button type="button" class="gain gain--filled" data-act="car" data-id="${esc(result.car)}"><span class="gain__text"><span class="gain__line">${result.completed ? 'Complete' : 'Filled in on its page'}</span>
      <span class="gain__num"><i class="chip chip--${result.filled}">${esc(part.label)}</i>${esc(app.session.library().car(result.car).name)}</span></span>${icon('next')}</button>`;
  }
  const carRow = (teach, over) => `<button type="button" class="pick pick--more" data-act="about" data-key="${esc(teach.key)}"><span class="pick__text"><span class="pick__label">${over}</span><span class="pick__name">${esc(teach.meta || teach.subject || teach.title)}</span></span>${icon('next')}</button>`;

  // What the player chose, always second to the right answer.
  function pickHTML(g, result, kind, picked) {
    const typedOnly = result.typed && !picked;
    const text = typedOnly ? `<span class="pick__typed">${esc(result.typed)}</span>` : label(picked.make, picked.title);
    const swap = picked?.swap;
    const tag = swap ? 'button' : 'div';
    return `<${tag} ${swap ? 'type="button" aria-pressed="false"' : ''} class="pick pick--${kind}">
      ${swap ? `<span class="pick__media">${car(picked.photo, { v: 's' })}</span>` : ''}
      <span class="pick__text"><span class="pick__label">${mark(kind)}${result.typed ? 'You typed' : 'You picked'}</span><span class="pick__name">${text}</span></span>
      ${swap ? `<span class="pick__swap">${icon('swap')}<span>Compare</span></span>` : ''}</${tag}>`;
  }

  // A run of right answers, from the third on. Every fifth is a bigger moment.
  const milestone = n => n >= 5 && n % 5 === 0;
  const comboHTML = r => r.combo >= 3 ? `<span class="combo${milestone(r.combo) ? ' combo--mile' : ''}${r.record && r.combo >= 5 ? ' combo--best' : ''}"><b class="num">${r.combo}</b>${r.record && r.combo >= 5 ? 'your best run' : 'in a row'}</span>` : '';
  function lightRun(n) {
    const at = current().current.position;
    $$('.step', game).slice(Math.max(0, at - n + 1), at + 1).forEach((el, i) => { el.style.setProperty('--i', i); el.classList.add('is-run'); });
  }

  function showAnswer(result, live) {
    const g = current();
    const mode = g.mode;
    const item = mode.item(result.id);
    const teach = mode.teach(item, result);
    const play = $('.play', game);
    const kind = kindOf(result);
    const duo = mode.answerType === 'photo';
    const stage = $('.stage', play);
    answeredAt = performance.now();
    $('.track', game).outerHTML = trackHTML(g);
    if (live) $$('.step', game)[g.current.position]?.classList.add('is-new');
    if (live && milestone(result.combo)) lightRun(result.combo);
    play.classList.remove('play--ask', 'is-entering');
    play.classList.add('play--after', 'play--' + kind);
    play.classList.toggle('is-live', live);

    // Head: how it went, then the answer, the biggest line.
    const lead = kind === 'right' ? '' : teach.lead || 'It is the';
    const make = duo ? mode.option(result.answer)?.photo?.make : makeOf(item, teach.photo);
    const head = $('.head', play);
    head.className = `head head--${kind}${`${make || ''} ${teach.title}`.length > 21 ? ' head--long' : ''}`;
    head.innerHTML = `<p class="verdict">${mark(kind)}<span class="verdict__word">${words[kind]}</span>${lead ? `<span class="verdict__lead">${esc(lead)}</span>` : ''}${comboHTML(result)}</p>
      <h1 class="head__main">${label(make, teach.title)}</h1>`;

    // What the player chose, if it can be shown.
    let picked = null;
    if (kind === 'wrong' || kind === 'partial') {
      const side = result.picked !== null && mode.side(result.picked);
      if (side) {
        const photo = side.photo;
        picked = { title: mode.option(result.picked)?.label || side.title, photo, make: photo?.make,
          swap: mode.promptType === 'photo' && mode.compare !== false && cut(photo) && stage.classList.contains('stage--solo') };
      }
    }

    // Stage: the car stays where it was; covers leave, or the car arrives.
    if (duo) {
      for (const side of $$('.side', stage)) {
        const value = teach.values?.[side.dataset.key];
        const what = side.classList.contains('is-right') ? 'right' : side.classList.contains('is-wrong') ? 'wrong' : '';
        // Once answered, each car leads to its page.
        const option = mode.option(side.dataset.key);
        side.disabled = false;
        side.dataset.act = 'about';
        side.dataset.key = option.photo?.car?.key || Shift.key(option.photo?.make || '', option.photo?.model || '');
        side.setAttribute('aria-label', `${option.label}${value ? `, ${value}` : ''}. Car page`);
        $('.side__text', side).innerHTML = `${what ? mark(what) : ''}<span class="side__name">${esc(option.label)}</span>${value ? `<span class="side__fact num">${esc(value)}</span>` : ''}${icon('next')}`;
      }
    } else if (stage.classList.contains('stage--solo') && $('.car--main', stage)) {
      const main = $('.car--main', stage);
      const img = $('img', main);
      if (main.hasAttribute('data-covered')) {
        main.removeAttribute('data-covered');
        main.insertAdjacentHTML('beforeend', pieces(img.dataset.img) + (live && !reduced.matches ? covers(img.dataset.img) : ''));
      }
      img.alt = teach.photo?.shows || teach.photo?.name || teach.title;
      if (picked?.swap) {
        $('.bay', stage).insertAdjacentHTML('beforeend', `${car(picked.photo, { cls: 'car--alt', alt: picked.title })}<p class="stage__tag">Your pick: ${esc(picked.title)}</p>`);
        $('.credit--main', stage)?.insertAdjacentHTML('afterend', credit(picked.photo, 'credit--alt'));
        Shift.images.flatten($('.car--alt', stage));
      }
      // The covers leave once. Left in place they would play again each time the car is shown.
      for (const tape of $$('.cover', main)) tape.addEventListener('animationend', () => tape.remove(), { once: true });
      Shift.images.flatten(main);
    } else if (cut(teach.photo)) {
      stage.outerHTML = soloStage(teach.photo, { alt: teach.photo.shows || teach.title, cls: 'is-arriving' });
    }

    // Panel: how to tell, then one slot: what the answer did to the library, or the pick, or the way to the car page.
    const cue = teach.cue || teach.fact || '';
    const state = result.car ? app.session.library().state(result.car) : null;
    const chosen = picked || result.typed ? pickHTML(g, result, kind, picked) : '';
    const waits = mode.adds && kind !== 'right' && state === 'met';
    const slot = result.joined ? joinedHTML(result, live)
      : result.fromMemory ? memoryHTML(result)
      : waits ? chosen || metHTML(result)
      : !teach.key && kind !== 'wrong' ? '' : kind === 'right' ? result.filled ? filledHTML(result) : carRow(teach, state === 'in' ? 'In your library. Car page' : 'Car page')
      : kind === 'none' ? carRow(teach, 'Car page') : chosen;
    const extra = [teach.cue && teach.fact, teach.meta].filter(Boolean).join('. ');
    $('.panel', play).innerHTML = duo ? slot : `
      <div class="tell${cue.length > 150 ? ' tell--long' : ''}"><p class="tell__label">${esc(!cue ? extra ? 'About the car' : '' : teach.cue ? teach.note || 'How to tell' : 'About the car')}${teach.key ? `<button type="button" class="tell__more" data-act="about" data-key="${esc(teach.key)}">Car page${icon('next')}</button>` : ''}</p>
        ${cue ? `<p class="tell__text">${esc(cue)}</p>` : ''}${extra ? `<p class="tell__extra">${esc(extra)}</p>` : ''}</div>
      ${slot}`;

    const last = g.current.position + 1 === g.current.slots.length;
    // One short line at most: how to tell and the pick are what matters here.
    const note = result.partial ? 'You had the maker.' : '';
    $('.dock', play).innerHTML = `${note ? `<p class="dock__note">${esc(note)}</p>` : ''}
      ${key('next', last ? 'See what changed' : 'Next', { hint: 'Enter', kind: 'key--go', attrs: 'data-primary' })}`;
    $('.hints', play).innerHTML = hintsHTML([['Enter', 'Next'], ...(picked?.swap ? [['Space', 'Hold to see your pick']] : []), ['C', 'Car page'], ['M', 'Menu']]);
    say(`${words[kind]}. ${teach.title}. ${cue}`);
    $('[data-primary]', game).focus({ preventScroll: true });
    preloadNext(g);
  }

  function preloadNext(g) {
    const slot = g.current.slots[g.current.position + 1];
    if (!slot) return;
    const item = g.mode.item(slot.id);
    const ref = refOf(g.mode, item);
    if (ref?.id) Shift.images.preload(ref.id, 'a');
  }

  function next() {
    const g = current();
    if (!g.answered() || performance.now() - answeredAt < 250) return;
    const q = app.session.advance();
    if (!q) app.session.state.last = { mode: g.mode.id, set: g.setId, answers: g.current.answers };
    save();
    if (q) return renderQuestion(true);
    // The finished round gives its place in the history to its result: Back never returns into it.
    replace({ name: 'end', g, live: true });
  }

  function drawEnd(entry) {
    const live = entry.live && !reduced.matches;
    entry.live = false;
    game.className = 'screen screen-payoff' + (live ? ' is-live' : '');
    game.innerHTML = Shift.flow.end(app, entry.g, live);
    endedAt = performance.now();
    save();
    const score = entry.g.current.answers.filter(a => a.correct).length;
    say(`Round done. ${score} of ${entry.g.current.answers.length} right. ${$('.result', game).textContent.trim()}`);
    $('[data-primary]', game).focus({ preventScroll: true });
    const news = entry.g.current.unlocked;
    if (!news || entry.told) return live && Shift.flow.join(game), look();
    // What was unlocked comes first; the result waits under it.
    entry.told = true;
    entry.g.current.unlocked = null;
    save();
    const rest = [...game.children];
    game.insertAdjacentHTML('afterbegin', Shift.flow.moment(app, news, live));
    rest.forEach(el => { el.inert = true; });
    const box = $('.moment', game);
    say([news.rank && `New rank: ${app.session.rank().ranks[news.rank.to][0]}.`, ...news.got.map(a => `Achievement: ${a.name}.`)].filter(Boolean).join(' '));
    $('[data-primary]', box).focus({ preventScroll: true });
    closeMoment = () => {
      closeMoment = null;
      rest.forEach(el => { el.inert = false; });
      box.classList.add('is-gone');
      setTimeout(() => box.remove(), reduced.matches ? 0 : 180);
      endedAt = performance.now();
      $('.dock [data-primary]', game)?.focus({ preventScroll: true });
      if (live) Shift.flow.join(game);
      look();
    };
    function look() {
    preloadNext({ mode: entry.g.mode, current: { slots: entry.g.next().slots, position: -1 } });
    }
  }

  /* ---------- starting and resuming rounds ---------- */
  // Plays the mode's unfinished round of the chosen part, or deals a new one.
  function deal() {
    const s = app.session.state;
    let g = app.session.game();
    if (!g.current || g.current.done || g.stale()) {
      // Everyday cars are the first round only: after it the whole game opens, familiar cars first.
      if (s.set === 'everyday' && s.log.length) s.set = 'all';
      g = app.session.start();
    }
    app.session.opened(g);
    s.introSeen = true;
    save();
  }
  // Everyday cars, asked from four names.
  const firstRound = () => Object.assign(app.session.state, { mode: Shift.modes[0].id, set: 'everyday' });
  function play(modeId = app.session.state.mode) {
    app.session.state.mode = modeId;
    deal();
    go({ name: 'round' });
  }
  function again() {
    if (performance.now() - endedAt < 400) return;
    deal();
    replace({ name: 'round' });
  }

  /* ---------- screens, pages and Back ----------
     nav mirrors the browser history: one entry per screen. intro, home, round and end are drawn in #app; anything
     else is a page in the layer above whichever of those is below it. */
  const SCREENS = new Set(['intro', 'home', 'round', 'end']);
  let nav = [{ name: 'home' }], drawn = null;
  const record = how => { try { history[how]({ n: nav.length - 1 }, ''); } catch { /* Back then leaves the app */ } };
  const travel = steps => { try { if (steps) history.go(-steps); } catch { /* as above */ } };

  function keepScroll() {
    const top = nav.at(-1);
    const box = SCREENS.has(top.name) ? $('.home', game) : $('.layer-scroll', layer);
    if (box) top.scroll = box.scrollTop;
  }
  function go(entry) {
    keepScroll();
    nav.push(entry);
    record('pushState');
    render();
  }
  function replace(entry) {
    nav[nav.length - 1] = entry;
    record('replaceState');
    render();
  }
  function back() {
    if (nav.length < 2) return;
    nav.pop();
    render();
    travel(1);
  }
  // The main menu, at once, from anywhere. A round left this way waits where it was.
  function home() {
    const steps = nav.length - 1;
    nav = [{ name: 'home' }];
    render();
    travel(steps);
  }
  addEventListener('popstate', e => {
    const depth = e.state?.n ?? 0;
    if (depth >= nav.length - 1) return;
    nav.length = depth + 1;
    render();
  });

  function render() {
    unzoom();
    const top = nav.at(-1);
    const base = [...nav].reverse().find(x => SCREENS.has(x.name));
    // The menu is drawn again whenever it comes back into view: what is on it may have changed.
    if (base !== drawn || top === base && base.name === 'home') draw(base);
    if (top === base) {
      if (!layer.hidden) {
        layer.hidden = true;
        layer.innerHTML = '';
        game.inert = false;
        ($('[data-primary]', game))?.focus({ preventScroll: true });
      }
      return;
    }
    paint(top, top.scroll);
  }
  function draw(base) {
    clearTimeout(revealTimer);
    Shift.flow.finish();
    closeMoment = null;
    drawn = base;
    if (base.name === 'round') return open(!base.seen && (base.seen = true));
    if (base.name === 'end') return drawEnd(base);
    game.className = 'screen screen-' + base.name;
    if (base.name === 'intro') {
      game.innerHTML = Shift.flow.intro(app);
      // The cars on show first, then the data, then the first question's car.
      Promise.race([Shift.flow.startLineup(app, $('.lineup', game)), new Promise(done => setTimeout(done, 4000))]).then(ready).then(() => {
        if (drawn !== base) return;
        firstRound();
        const g = current();
        if (!g.current) app.session.start();
        preloadNext({ mode: g.mode, current: { slots: g.current.slots, position: -1 } });
      });
      return;
    }
    const s = app.session.state;
    game.innerHTML = Shift.flow.home(app);
    $('.home', game).scrollTop = base.scroll || 0;
    s.seenMenu = s.seq;
    save();
    $('[data-primary]', game).focus({ preventScroll: true });
  }
  // Pages are drawn from a name and arguments, so Back and redraws are simple.
  let drawing = 0;
  function paint(top, scroll = 0) {
    drawing++;
    layer.innerHTML = `<div class="layer-scroll layer-${top.name}">${Shift.pages[top.name](app, ...(top.args || []))}</div>`;
    // A new car turns to colour the first time the library shows it, not each time the page is drawn.
    if (top.name === 'yours' || top.name === 'group') app.newCars = new Set();
    layer.hidden = false;
    game.inert = true;
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-label', $('.bar__title', layer)?.textContent || 'Page');
    $('.layer-scroll', layer).scrollTop = scroll || 0;
    // The ranks are one long row on a phone: it opens at the player's own.
    const rung = $('.ladder .is-now', layer);
    if (rung) rung.parentNode.scrollLeft = rung.offsetLeft - (rung.parentNode.clientWidth - rung.offsetWidth) / 2;
    const canvas = $('.card-canvas', layer);
    if (canvas) { Shift.pages.drawCard(app, canvas); document.fonts.ready.then(() => canvas.isConnected && Shift.pages.drawCard(app, canvas)); }
    ($('[data-focus]', layer) || $('.page-bar button', layer))?.focus({ preventScroll: true });
  }
  const redraw = () => paint(nav.at(-1), $('.layer-scroll', layer).scrollTop);
  // The library with another choice: the button answers at once, the cars change together when their pictures are there.
  async function refilter(attr, value) {
    const turn = ++drawing, top = nav.at(-1), old = $('.layer-scroll', layer), draft = document.createElement('div');
    for (const b of $$(`[data-${attr}]`, layer)) b.setAttribute('aria-pressed', b.dataset[attr] === value);
    draft.innerHTML = Shift.pages[top.name](app, ...(top.args || []));
    await Shift.images.ready(draft, 400);
    if (turn !== drawing || nav.at(-1) !== top || !old.isConnected) return;
    const y = old.scrollTop, held = old.contains(document.activeElement) && document.activeElement.dataset[attr];
    old.replaceChildren(...draft.childNodes);
    old.scrollTop = y;
    if (held) $(`[data-${attr}="${value}"]`, old)?.focus({ preventScroll: true });
  }
  const show = (name_, ...args) => go({ name: name_, args });
  app.backLabel = () => ({ home: 'Menu', round: 'Round', end: 'Results', yours: 'Library', group: 'Library', stats: 'Stats', library: 'All models' })[nav.at(-2)?.name] || 'Back';
  Shift.backLabel = app.backLabel;

  function withCard(use) {
    const canvas = $('.card-canvas', layer);
    canvas.toBlob(async blob => {
      const message = blob ? await use(blob) : 'The card could not be made here.';
      const status = $('.card-status', layer);
      if (status) status.textContent = message;
    }, 'image/png');
  }

  const status = async message => { const text = await message, line = $('.card-status', layer); if (line) line.textContent = text; };
  // A file saved here or on another device. Nothing is replaced before the player has seen both and said so.
  async function openSaved(input) {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    const text = file.size < 2e7 ? await file.text() : '';
    await ready();
    const state = Shift.save.unpack(text);
    if (nav.at(-1).name !== 'keep') return;
    if (!state) return status('That is not a ShiftSight progress file.');
    app.found = { state, lib: Shift.createSession(state).library() };
    redraw();
    $('[data-act="keep-use"]', layer).focus({ preventScroll: true });
  }
  // Android and desktop Chrome offer to install; elsewhere the page says how.
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); app.offer = e; });

  function showZoom(html, what) {
    zoomBox.innerHTML = `<div class="zoom__inner" role="dialog" aria-modal="true" aria-label="${what}">${html}${iconButton('unzoom', 'cross', 'Close')}</div>`;
    zoomBox.hidden = false;
    $('button', zoomBox).focus();
  }
  // Still covered if the question is still open: the same file as on the stage.
  function zoom(el) {
    const source = el.closest('.stage, .model__photo') || el;
    const shown = $('.is-swapped .car--alt', game) && source.closest('.play') ? $$('.car--alt', source) : $$('.car:not(.car--alt), .photo', source);
    showZoom(shown.map(node => { const copy = node.cloneNode(true); copy.classList.remove('car--main', 'car--alt'); $$('.cover', copy).forEach(x => x.remove()); return copy.outerHTML; }).join(''), 'Enlarged photo');
  }
  function unzoom() { zoomBox.hidden = true; zoomBox.innerHTML = ''; }

  function openCar(id) {
    if (app.session.library().state(id) !== 'unseen') show('car', id);
  }
  // From a round, by make and model: the car's library page when there is one, or else the reference page.
  function about(carKey) {
    const lib = app.session.library();
    const played = nav.at(-1).name === 'round' ? current().answered()?.car : null;
    const id = lib.idsFor(carKey).includes(played) ? played : lib.idsFor(carKey).find(x => lib.state(x) !== 'unseen');
    if (id) return openCar(id);
    show('model', carKey);
  }
  function openLibrary() {
    const s = app.session.state, lib = app.session.library();
    app.lib = { ...app.lib, filter: 'all', query: '' };
    // Only what arrived since the last visit turns, and only once.
    app.newCars = new Set(lib.cars.filter(c => lib.joinedAt(c.id) > (s.seenLibrary || 0)).map(c => c.id));
    s.seenLibrary = s.seq;
    save();
    show('yours');
  }

  const openModel = k => show('model', k);

  const actions = {
    answer: el => { if (performance.now() - openedAt > 200) answer(el.dataset.key); },
    // Focus inside the tap itself, or a phone will not open its keyboard.
    who: () => { $('.intro', game).classList.add('is-asking'); $('.ask__name', game).focus({ preventScroll: true }); },
    idk: () => { if (performance.now() - openedAt > 200) answer(null); },
    next, again, back, unzoom, zoom,
    moment: () => { if (performance.now() - endedAt > 400) closeMoment?.(); },
    menu: () => { if (closeMoment) return closeMoment(); if (performance.now() - endedAt < 400 && nav.at(-1).name === 'end') return; home(); },
    credit: el => showZoom(`<p class="zoom__text">${el.dataset.credit}</p>`, 'Photo credit'),
    play: () => play(),
    mode: el => {
      // A game on the menu is played with all cars, whatever part was played last.
      app.session.state.set = el.dataset.set || 'all';
      play(el.dataset.mode);
    },
    stats: () => { if (nav.at(-2)?.name === 'stats') return back(); app.statTab = 'overview'; show('stats'); },
    'stat-tab': el => { app.statTab = el.dataset.tab; paint(nav.at(-1)); $(`#tab-${app.statTab}`, layer).focus({ preventScroll: true }); },
    name: () => show('name'),
    pair: el => show('pair', el.dataset.pair),
    card: () => show('card'),
    'card-save': () => withCard(async blob => Shift.save.file('shiftsight-player-card.png', blob)),
    'card-share': () => withCard(async blob => await Shift.save.share('shiftsight-player-card.png', blob) ? '' : Shift.save.file('shiftsight-player-card.png', blob)),
    more: el => { app.showAll[el.dataset.block] = true; redraw(); },
    credits: () => show('credits'),
    keep: () => { app.found = null; show('keep'); },
    'keep-save': () => status(Shift.save.file(...Shift.save.pack(app.session.state))),
    'keep-share': () => status(Shift.save.share(...Shift.save.pack(app.session.state)).then(ok => ok ? '' : 'This could not be shared here. Save the file instead.')),
    'keep-open': () => $('[data-change="keep-file"]', layer).click(),
    'keep-use': () => {
      app.session = Shift.createSession(app.found.state);
      app.found = null;
      save();
      home();
    },
    'keep-cancel': () => { app.found = null; redraw(); },
    install: async () => { const offer = app.offer; app.offer = null; await offer?.prompt(); redraw(); },
    library: () => openLibrary(),
    models: () => { app.library = freshLibrary(); show('library'); },
    'lib-filter': el => { app.lib.filter = el.dataset.filter; const top = nav.at(-1); if (top.name === 'group') top.args = [top.args[0], 1]; refilter('filter', app.lib.filter); },
    'lib-by': el => { app.lib.by = el.dataset.by; refilter('by', app.lib.by); },
    'lib-group': el => show('group', el.dataset.group, 1),
    'lib-page': el => { const top = nav.at(-1); top.args = [top.args[0], Number(el.dataset.page)]; paint(top, 0); },
    car: el => openCar(el.dataset.id),
    model: el => openModel(el.dataset.key),
    about: el => about(el.dataset.key),
    item: el => openModel(current().mode.item(el.dataset.item).car.key),
    'item-mode': el => about(Shift.byId(el.dataset.mode).item(el.dataset.item).car.key),
    review: () => show('review'),
    clear: () => { app.library = { ...freshLibrary(), open: app.library.open }; redraw(); },
    filters: el => {
      app.library.open = !app.library.open;
      el.setAttribute('aria-expanded', app.library.open);
      $('.filters', layer).classList.toggle('is-open', app.library.open);
    },
    page: el => { app.library.page = Number(el.dataset.page); redraw(); }
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    actions[el.dataset.act](el);
  });
  // Any tap or key ends the join motion where it would have ended. The tap still does what it does.
  addEventListener('pointerdown', () => Shift.flow.finish(), true);
  addEventListener('keydown', () => Shift.flow.finish(), true);

  /* ---------- hold to compare: the pick stands where the answer stood ---------- */
  function swap(on) {
    const play = $('.play', game), chip = play && $('button.pick[aria-pressed]', play);
    if (!chip) return false;
    $$('.cover', play).forEach(tape => tape.remove());
    play.classList.toggle('is-swapped', on);
    chip.setAttribute('aria-pressed', on);
    $('.pick__swap span', chip).textContent = on ? 'Showing' : 'Compare';
    return true;
  }
  const swapped = () => !!$('.play.is-swapped', game);
  let held = null;
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('button.pick[aria-pressed]')) return;
    held = { at: performance.now(), was: swapped() };
    swap(true);
  });
  const release = e => {
    if (!held) return;
    // A tap toggles; a press held a moment only shows while held.
    swap(e.type === 'pointerup' && performance.now() - held.at < 300 ? !held.was : false);
    held = null;
  };
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);
  document.addEventListener('contextmenu', e => { if (e.target.closest('button.pick')) e.preventDefault(); });
  // From the keyboard the chip has no pointer, so its click toggles.
  document.addEventListener('click', e => { if (e.detail === 0 && e.target.closest('button.pick[aria-pressed]')) swap(!swapped()); });

  document.addEventListener('submit', e => {
    e.preventDefault();
    const input = $('input', e.target);
    const form = e.target.dataset.form;
    if (form) {
      const name = input.value.trim().slice(0, 16);
      input.blur();
      if (form === 'name') { app.session.state.name = name; save(); return back(); }
      const go_ = $('.key', e.target);
      if (go_.disabled) return;
      go_.disabled = true;
      if (!app.session) $('.key__main', go_).textContent = 'Getting the cars';
      ready().then(() => {
        go_.disabled = false;
        if (nav.at(-1).name !== 'intro') return;
        app.session.state.name = name;
        firstRound();
        deal();
        nav = [{ name: 'home' }];
        record('replaceState');
        go({ name: 'round' });
      });
      return;
    }
    if (performance.now() - openedAt < 200) return;
    if (input.value.trim()) return answer(input.value.trim());
    input.placeholder = 'Type a name first';
    input.focus();
  });
  let searchTimer = 0;
  document.addEventListener('input', e => {
    const what = e.target.dataset.input;
    if (what === 'name') { app.session.state.name = e.target.value.trim().slice(0, 24); save(); Shift.pages.drawCard(app, $('.card-canvas', layer)); }
    if (what === 'find') {
      app.lib.query = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(async () => {
        const turn = ++drawing, draft = document.createElement('div');
        draft.innerHTML = Shift.pages.list(app);
        await Shift.images.ready(draft, 400);
        if (turn === drawing) $('#lib-list')?.replaceChildren(...draft.childNodes);
      }, 140);
    }
    if (what === 'lib-query') {
      app.library.query = e.target.value;
      app.library.page = 1;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => { const list = $('#library-list'); if (list) list.innerHTML = Shift.pages.libraryList(app); }, 120);
    }
  });
  document.addEventListener('change', e => {
    const what = e.target.dataset.change;
    if (what === 'keep-file') return openSaved(e.target);
    if (what?.startsWith('lib-')) {
      const field = what.slice(4);
      app.library[field] = field === 'photos' ? e.target.checked : e.target.value;
      app.library.page = 1;
      $('#library-list').innerHTML = Shift.pages.libraryList(app);
      $('.filter-button .key__main', layer).textContent = Shift.pages.filterLabel(app);
    }
  });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      if (!zoomBox.hidden) return unzoom();
      if (!layer.hidden) return back();
      return closeMoment?.();
    }
    if (e.target.matches('input, select, textarea')) return;
    if (e.target.matches('[role=tab]') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      const all = $$('[role=tab]', layer), n = all.length, at = all.indexOf(e.target);
      e.preventDefault();
      return all[{ ArrowLeft: (at + n - 1) % n, ArrowRight: (at + 1) % n, Home: 0, End: n - 1 }[e.key]].click();
    }
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) return e.preventDefault();
    const onGame = zoomBox.hidden && layer.hidden;
    const scope = !zoomBox.hidden ? zoomBox : !layer.hidden ? layer : game;
    if (onGame) {
      const press = sel => $(sel, game)?.click();
      if (/^[1-9]$/.test(e.key)) { const el = $$('.answers .answer', game)[e.key - 1]; if (el && !el.disabled) el.click(); return; }
      if (e.key === '0') return press('[data-act="idk"]');
      if (e.key === ' ' && $('button.pick[aria-pressed]', game) && !e.target.closest('button.pick')) { e.preventDefault(); swap(true); return; }
      if (e.key.toLowerCase() === 'c') return press('.play--after .pick--more, .play--after .tell__more, .play--after .side.is-right');
      if (e.key.toLowerCase() === 'm') return press('.bar [data-act="menu"]');
      if (e.key.toLowerCase() === 'z') return press('[data-act="zoom"]');
    }
    // A focused control handles Enter itself.
    if (e.key === 'Enter' && !e.target.closest('button, a, summary')) $('[data-primary]', scope)?.click();
  });
  addEventListener('keyup', e => {
    if (e.key !== ' ' || !layer.hidden || e.target.closest('button.pick, input') || !$('button.pick[aria-pressed]', game)) return;
    e.preventDefault();
    swap(false);
  });

  // A save with a name or any answer opens on the menu; a first visit on the intro. A reload is the same, and
  // the history it may still hold is rolled back to where it began.
  function boot() {
    let saved = false;
    try { saved = !!localStorage.getItem(KEY); } catch { /* a new player every time */ }
    const begin = () => {
      const s = app.session?.state;
      const returning = s && (s.introSeen || s.name || Object.values(s.modes).some(m => Object.keys(m.items || {}).length));
      nav = [{ name: returning ? 'home' : 'intro' }];
      const depth = history.state?.n;
      if (depth) travel(depth);
      else record('replaceState');
      render();
      // Asks the browser not to clear the save when it needs room. Firefox would ask the player, so not there.
      if (returning && !/Firefox/.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {});
    };
    if (saved) ready().then(begin); else begin();
  }
  boot();
})();
