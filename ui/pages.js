// Everything behind the menu: modes, sets, progress, library, car detail, review, credits, player card.
// Progress and the menu are lists of declared blocks; they loop over the registries.
(root => {
  const Shift = root.Shift;
  const { esc, num, icon, mark, logo, markPaths, car, cut, label, credit, creditText, button, key, iconButton, meter, figure, statBlock, listRow, garageRow, partOf } = Shift.ui;
  const count = (n, [one, many]) => `${num(n)} ${n === 1 ? one : many}`;
  const percent = (a, b) => b ? Math.round(a / b * 100) : 0;

  // Every page has one labelled way back, saying where it goes.
  const head = title => `
    <header class="bar bar--page page-bar">
      <button type="button" class="bar__menu bar__menu--label" data-act="back">${icon('back')}<span>${esc(Shift.backLabel())}</span></button>
      <p class="bar__where"><span class="bar__title" role="heading" aria-level="1">${esc(title)}</span></p>
    </header>`;

  function setOptions(mode, selected) {
    const sets = mode ? Shift.offered(mode) : Shift.sets();
    const groups = [...new Set(sets.map(s => s.group))];
    return groups.map(g => {
      const options = sets.filter(s => s.group === g).map(s => `<option value="${esc(s.id)}"${s.id === selected ? ' selected' : ''}>${esc(s.name)}</option>`).join('');
      return g ? `<optgroup label="${esc(g)}">${options}</optgroup>` : options;
    }).join('');
  }

  /* ---------- progress: a list of blocks, in order of what matters ---------- */
  const thumbs = (...sides) => sides.map(x => cut(x?.photo) ? car(x.photo, { v: 's' }) : `<span class="row__word">${esc((x?.title || '?').slice(0, 3))}</span>`).join('');
  const pairSides = pair => {
    const mode = Shift.byId(pair.mode);
    const item = mode.item(pair.id);
    return { mode, item, picked: mode.side(pair.picked), actual: mode.teach(item) };
  };

  // Side by side needs a picture on both sides. Pairs that are only words are listed with their mode.
  const pictured = pair => { const x = pairSides(pair); return !!(x.picked?.photo && x.actual.photo); };
  const pairName = pair => {
    const { picked, mode, item, actual } = pairSides(pair);
    const name = actual.photo === item ? item.name : mode.option(pair.answer || mode.answerKey(item))?.label || item.name;
    return `${picked.title} for ${name}`;
  };
  const times = pair => pair.solved ? 'Right since' : `${count(pair.n, ['time', 'times'])}, not yet sorted out`;

  // Round by round: what you can name as columns, the makers you get right as a line above them.
  function chart(log, id) {
    const rounds = log.slice(-14);
    const top = Math.max(4, ...rounds.map(r => r.named[id] || 0));
    const last = rounds.at(-1);
    const col = (r, i) => {
      const v = (r.named[id] || 0) / top;
      return `<span class="chart__col" style="--i:${i}"><i class="chart__model" style="--v:${v.toFixed(3)}"></i></span>`;
    };
    return `<figure class="chart" role="img" aria-label="Cars in your library after each round, from ${rounds[0].named[id]} to ${last.named[id]}">
      <div class="chart__plot" style="--n:${rounds.length}"><span class="chart__grid" style="--at:1"><b>${top}</b></span><span class="chart__grid" style="--at:.5"><b>${Math.round(top / 2)}</b></span>${rounds.map(col).join('')}</div>
      <figcaption class="chart__cap"><span>Round ${log.length - rounds.length + 1}</span><span>Round ${log.length}</span></figcaption>
      <p class="chart__key"><i class="sw sw--model"></i>Cars in your library ${figure(last.named[id] || 0)}</p></figure>`;
  }

  const statBlocks = [
    { id: 'rank', title: '', body({ session }) {
      const rank = session.rank();
      const from = rank.ranks[rank.index][1];
      return `<p class="rank__label">Rank ${rank.index + 1} of ${rank.ranks.length}</p><h2 class="rank__name">${rank.name}</h2>
        <p class="rank__next"><b class="num">${num(rank.done)}</b> ${rank.done === 1 ? 'fact' : 'facts'} filled in. ${rank.next ? `${rank.next[0]} at ${num(rank.next[1])}. A car you name gives two, and the other games fill in the rest.` : 'You hold the top rank. More come as cars are added.'}</p>
        ${rank.next ? meter(Math.max(0, rank.done - from) / (rank.next[1] - from), 'ink') : ''}
        <ol class="ladder" aria-label="Ranks">${rank.ranks.map((r, i) => `<li class="${i < rank.index ? 'is-done' : i === rank.index ? 'is-now' : ''}"><span>${r[0]}</span><b class="num">${num(r[1])}</b></li>`).join('')}</ol>`;
    } },
    { id: 'know', title: 'Your library', body({ session, ids }) {
      const lib = session.library();
      const cars = ids ? lib.cars.filter(c => ids.has(c.id)) : lib.cars;
      const n = lib.count(cars);
      const rows = [['name', 'Named from a photo', 'model'], ['maker', 'Maker filled in', 'maker'], ['engine', 'Engine filled in', 'engine'], ['facts', 'Other facts filled in', 'facts']].map(([id, text, part]) => {
        const all = cars.map(c => lib.parts(c.id).find(p => p.id === id)).filter(Boolean);
        return [text, part, all.filter(p => p.filled).length, all.length];
      }).concat([['Complete', 'model', n.complete, cars.filter(c => lib.canComplete(c.id)).length]]);
      return `<p class="big"><span class="big__num num">${num(n.in)}</span> <span>of ${num(n.total)} cars in your library</span></p>
        <ul class="knows">${rows.map(([text, part, have, of]) => `<li class="know know--${part}"><span class="know__label">${text}</span>${meter(of ? have / of : 0, part)}<span class="know__num">${figure(have, 'of ' + num(of))}</span></li>`).join('')}</ul>`;
    } },
    { id: 'growth', title: 'Growth', aside: ({ session }) => count(session.state.log.length, ['round', 'rounds']), show: ({ session }) => session.state.log.length > 1,
      body: ({ session }) => chart(session.state.log, Shift.collections()[0].id) },
    { id: 'garage', title: 'Your cars', body({ session, ids }) {
      const main = Shift.collections()[0];
      const mode = Shift.widest(main.modes);
      const lib = session.library();
      const statusOf = id => ({ in: 'named', met: 'missed' })[lib.state(id)] || 'unmet';
      const groups = new Map();
      for (const item of mode.items()) {
        if (ids && !ids.has(item.id)) continue;
        if (!groups.has(item.group)) groups.set(item.group, []);
        groups.get(item.group).push({ id: item.id, label: mode.cell(item).label, photo: mode.cell(item).photo, status: statusOf(item.id) });
      }
      const rows = [...groups].map(([name, entries]) => ({ name, entries, seen: entries.filter(e => e.status !== 'unmet').length }))
        .sort((a, b) => b.seen - a.seen || a.name.localeCompare(b.name));
      return `<div class="garage">${rows.slice(0, 8).map(r => garageRow(r.name, r.entries, { act: 'car', attrs: e => `data-id="${esc(e.id)}"` })).join('')}</div>
        <p class="legend"><span><i class="lg lg--known"></i>In your library</span><span><i class="lg lg--met"></i>Met, not yet named</span></p>
        ${key('library', 'Open your library', { kind: 'key--quiet' })}`;
    } },
    { id: 'mixups', title: 'Pairs you mix up', body({ session, app }) {
      const all = session.mixups().filter(pictured);
      const pairs = all.slice(0, app.showAll.mixups ? 60 : 6);
      if (!pairs.length) return session.state.log.length ? '<p class="block__note">No mix-ups yet. When you pick one for another, the two show up here side by side.</p>'
        : '<p class="block__note">Play a round. When you pick one car for another, the pair shows up here to compare.</p>';
      return `<ul class="rows">${pairs.map(p => {
        const { picked, actual } = pairSides(p);
        return listRow({ label: pairName(p), note: times(p), thumbs: thumbs(picked, actual), act: 'pair',
          attrs: `data-pair="${esc([p.collection, p.id, p.picked].join('|'))}"`, value: p.solved ? mark('right') : icon('next') });
      }).join('')}</ul>${all.length > pairs.length ? button('more', 'Show all pairs', { kind: 'skip', attrs: 'data-block="mixups"' }) : ''}`;
    } },
    { id: 'types', title: 'By body type', show: ({ session }) => session.state.log.length > 0, body({ session, ids }) {
      const lib = session.library();
      const rows = lib.groups('type').map(g => ({ ...g, ...(ids ? lib.count(g.cars.filter(c => ids.has(c.id))) : {}) })).filter(g => g.total);
      return `<ul class="rows rows-grid">${rows.sort((a, b) => b.in / b.total - a.in / a.total).map(g =>
        listRow({ label: g.label, value: figure(g.in, 'of ' + num(g.total)), share: g.in / g.total, part: 'model', act: 'lib-group', attrs: `data-group="${esc(g.id)}"` })).join('')}</ul>`;
    } },
    { id: 'modes', title: 'By mode', show: ({ session }) => session.state.log.length > 0, body({ session }) {
      return `<ul class="rows rows-grid">${Shift.modes.map(m => {
        const x = session.modeStats(m);
        return listRow({ label: m.name, part: partOf(m), share: x.answered ? x.right / x.answered : null, value: x.answered ? figure(percent(x.right, x.answered), '%') : '',
          note: x.answered ? [`${num(x.named)} of ${num(x.total)} ${m.collection.can}`, x.best && `best round ${x.best.score} of ${x.best.total}`, count(x.rounds.length, ['round', 'rounds'])].filter(Boolean).join(', ') : 'Not tried yet' });
      }).join('')}</ul>${Shift.modes.map(m => {
        const words = session.mixups().filter(p => p.mode === m.id && !p.solved && !pictured(p)).slice(0, 3);
        return words.length ? `<h3 class="block__sub">${esc(m.name)} mix-ups</h3>
          <ul class="rows rows-grid">${words.map(p => listRow({ label: pairName(p), note: times(p) })).join('')}</ul>` : '';
      }).join('')}`;
    } },
    { id: 'recent', title: 'Recent rounds', show: ({ session }) => session.state.log.length > 0, body({ session, app }) {
      const log = session.state.log;
      return `<ul class="rows">${log.slice(app.showAll.recent ? -40 : -5).map((r, i, list) => listRow({ label: Shift.byId(r.mode)?.name || r.mode, part: Shift.byId(r.mode) ? partOf(Shift.byId(r.mode)) : 'facts',
        note: `Round ${log.length - list.length + i + 1}${r.set && r.set !== 'all' ? `, ${Shift.setById(r.set).name}` : ''}`, value: figure(r.score, 'of ' + r.total), share: r.score / r.total })).reverse().join('')}</ul>
        ${log.length > 5 && !app.showAll.recent ? button('more', 'Show more rounds', { kind: 'skip', attrs: 'data-block="recent"' }) : ''}`;
    } },
    { id: 'achievements', title: 'Achievements', aside: ({ session }) => { const list = session.achievements(); return `${list.filter(a => a.got).length} of ${list.length}`; }, body({ session, app }) {
      const list = session.achievements();
      // What is earned, and the nearest one left in each group; the rest on request.
      const next = g => list.filter(a => a.group === g && !a.got).sort((a, b) => b.have / b.need - a.have / a.need)[0];
      const shown = app.showAll.achievements ? list : session.state.log.length ? list.filter(a => a.got || a === next(a.group)) : list.slice(0, 2);
      return [...new Set(shown.map(a => a.group))].map(g => `<h3 class="block__sub">${g}</h3><ul class="rows rows-grid">${shown.filter(a => a.group === g).map(a =>
        listRow({ label: a.name, note: a.text, part: 'ink', share: a.got ? null : a.have / a.need, value: a.got ? mark('right') + '<span class="sr">earned</span>' : figure(a.have, 'of ' + num(a.need)) })).join('')}</ul>`).join('') + (shown.length < list.length ? button('more', 'Show all achievements', { kind: 'skip', attrs: 'data-block="achievements"' }) : '');
    } },
    { id: 'card', title: '', show: ({ session }) => session.state.log.length > 0, body: () => key('card', 'Your player card') }
  ];

  function stats(app) {
    const session = app.session;
    const setId = app.statSet;
    const main = Shift.collections()[0];
    const ids = setId === 'all' ? null : new Set(Shift.pool(Shift.widest(main.modes), setId).map(i => i.id));
    const ctx = { app, session, ids };
    return `${head('Stats')}
      <div class="page page-stats">
        ${session.state.log.length ? `<label class="field field-inline"><span>Cars</span><select data-change="statset">${setOptions(Shift.widest(main.modes), setId)}</select></label>` : ''}
        ${statBlocks.filter(b => !b.show || b.show(ctx)).map(b => statBlock(b.id, b.title, b.body(ctx), b.aside ? b.aside(ctx) : '')).join('')}
      </div>`;
  }

  function pair(app, id) {
    const p = app.session.state.mix[id];
    const { picked, actual, mode, item } = pairSides(p);
    const title = mode.option(p.answer || mode.answerKey(item))?.label || actual.title;
    const side = (kind, what, name, photo, cue) => `<article class="pair__side pair__side--${kind}">
      <p class="verdict">${mark(kind)}<span class="verdict__lead">${what}</span></p><h2 class="pair__name">${label(photo?.make, name)}</h2>
      ${photo ? `<div class="bay">${car(photo, { alt: name })}</div>${credit(photo)}` : ''}${cue ? `<p class="pair__cue">${esc(cue)}</p>` : ''}</article>`;
    return `${head('Side by side')}
      <div class="page page-pair">
        ${side('wrong', 'You picked', picked.title, picked.photo, picked.cue)}
        ${side('right', 'It was', actual.photo === item ? actual.title : title, actual.photo, actual.cue)}
        <p class="pair__note">${esc(mode.name)}. ${esc(count(p.n, ['time', 'times']))}${p.solved ? ', and you have got it right since' : ''}.</p>
      </div>`;
  }

  /* ---------- library: built for the whole catalog ---------- */
  const PAGE = 36;
  function libraryList(app) {
    const f = app.library;
    const terms = f.query.split(/\s+/).map(Shift.plain).filter(Boolean);
    const set = Shift.setById(f.set);
    const year = Number(f.year);
    const list = Shift.catalog.models().filter(m => {
      if (f.make && m.make !== f.make) return false;
      if (f.type && m.type !== f.type) return false;
      if (f.photos && !Shift.catalog.photo(m.key)) return false;
      if (year && !m.generations.some(g => g.start <= year && (!g.end || g.end >= year))) return false;
      if (f.set !== 'all' && !set.test(Shift.catalog.carFacts(m.make, m.model))) return false;
      if (terms.length) { const name = Shift.plain(m.name); if (!terms.every(t => name.includes(t))) return false; }
      return true;
    });
    if (f.sort === 'photos') list.sort((a, b) => !!Shift.catalog.photo(b.key) - !!Shift.catalog.photo(a.key));
    const pages = Math.max(1, Math.ceil(list.length / PAGE));
    f.page = Math.min(f.page, pages);
    const know = app.session.state.know;
    const lib = app.session.library();
    return `<p class="found" role="status">${count(list.length, ['model', 'models'])}</p>
      ${list.length ? `<ul class="shelf">${list.slice((f.page - 1) * PAGE, f.page * PAGE).map(m => {
        const starts = m.generations.map(g => g.start).filter(Boolean);
        const ends = m.generations.map(g => g.end);
        const known = Shift.parts.filter(p => know[m.key]?.[p.id]);
        const photo = Shift.catalog.photo(m.key);
        const state = photo && lib.car(photo.id) ? lib.state(photo.id) : 'in';
        return `<li class="shelf__item"><button type="button" data-act="model" data-key="${esc(m.key)}">
          <span class="shelf__pic">${photo && state !== 'unseen' ? car(photo, { v: state === 'met' ? 'g' : 's', lazy: true }) : ''}</span>
          <span class="shelf__name">${label(m.make, m.name)}</span>
          <span class="shelf__note">${esc(Shift.years(Math.min(...starts), ends.some(e => !e) ? null : Math.max(...ends)))}${!photo ? ', no photo yet' : state === 'unseen' ? ', photo once you have met it' : ''}</span>
          ${known.length ? `<span class="shelf__known">${known.map(p => `<i class="chip chip--${{ maker: 'maker', model: 'model', engine: 'engine' }[p.id] || 'facts'}">${esc(p.label)}</i>`).join('')}</span>` : ''}
        </button></li>`;
      }).join('')}</ul>` : `<p class="block__note">No car matches. ${button('clear', 'Clear search and filters', { kind: 'skip' })}</p>`}
      ${pages > 1 ? `<nav class="pager" aria-label="Library pages">${key('page', 'Previous', { attrs: `data-page="${f.page - 1}" ${f.page === 1 ? 'disabled' : ''}` })}
        <span>Page ${f.page} of ${pages}</span>${key('page', 'Next', { attrs: `data-page="${f.page + 1}" ${f.page === pages ? 'disabled' : ''}` })}</nav>` : ''}`;
  }

  const filterLabel = app => {
    const f = app.library;
    const n = [f.make, f.year, f.type, f.set !== 'all', f.photos].filter(Boolean).length;
    return n ? `Filter (${n})` : 'Filter';
  };

  function library(app) {
    const f = app.library;
    const models = Shift.catalog.models();
    const select = (name, label, values, all) => `<label class="field"><span>${label}</span><select data-change="lib-${name}"><option value="">${all}</option>
      ${values.map(v => `<option value="${esc(v)}"${String(v) === f[name] ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
    const years = models.flatMap(m => m.generations.flatMap(g => [g.start, g.end])).filter(Boolean);
    const first = Math.min(...years), last = Math.max(...years);
    return `${head('All models')}
      <div class="page page-library">
        <div class="finder">
          <label class="field field-search"><span>Search</span><input type="search" data-input="lib-query" value="${esc(f.query)}" autocomplete="off" placeholder="Make or model"></label>
          ${key('filters', filterLabel(app), { kind: 'filter-button', attrs: `aria-expanded="${f.open}"` })}
          <div class="filters${f.open ? ' is-open' : ''}">
            ${select('make', 'Make', [...new Set(models.map(m => m.make))].sort((a, b) => a.localeCompare(b)), 'All makes')}
            ${select('year', 'Year', Array.from({ length: last - first + 1 }, (_, i) => last - i), 'All years')}
            ${select('type', 'Body style', [...new Set(models.map(m => m.type).filter(Boolean))].sort(), 'All body styles')}
            <label class="field"><span>Set</span><select data-change="lib-set">${setOptions(null, f.set)}</select></label>
            <label class="field"><span>Sort</span><select data-change="lib-sort"><option value="photos">Photos first</option><option value="name"${f.sort === 'name' ? ' selected' : ''}>Name A to Z</option></select></label>
            <label class="check"><input type="checkbox" data-change="lib-photos"${f.photos ? ' checked' : ''}> With photos</label>
            ${button('clear', 'Clear', { kind: 'skip' })}
          </div>
        </div>
        <div id="library-list">${libraryList(app)}</div>
      </div>`;
  }

  /* ---------- one car ---------- */
  function model(app, key) {
    const m = Shift.catalog.get(key);
    const session = app.session;
    const own = (root.CARS || []).find(c => Shift.key(c.make, c.model) === key);
    const lib = session.library();
    const shot = Shift.catalog.photo(key);
    const hidden = shot && lib.car(shot.id) && lib.state(shot.id) === 'unseen';
    const photo = hidden ? null : shot;
    const know = session.state.know[key] || {};
    // Engine questions already answered about this car, with what was written about them.
    const engines = Shift.modes.filter(mode => mode.collection.id === 'engines').flatMap(mode => mode.items()
      .filter(i => i.car.key === key && session.state.modes[mode.id]?.items[i.id]));
    const generation = own && Shift.catalog.generation(key, own.start);
    const ofPhoto = own && Shift.catalog.forCar(own);
    const year = own?.start || photo?.start || m?.generations.find(g => g.variants.length)?.start;
    const shownGeneration = ofPhoto || Shift.catalog.generation(key, year);
    const facts = Shift.facts.map(fact => ({ fact, value: Shift.factOf(fact, shownGeneration) })).filter(x => x.value);
    const factText = x => Shift.factText(x.fact, x.value);
    const rightEngine = engines.find(i => Shift.modes.some(mode => session.state.modes[mode.id]?.items[i.id]?.right));
    const values = {
      maker: m?.make || engines[0]?.make, model: m?.model,
      generation: generation && Shift.years(generation.start, generation.end),
      // Say what is known, never only that something is.
      engine: rightEngine?.engine || facts.filter(x => x.fact.part === 'engine' && know['fact:' + x.fact.id]).map(factText).join(', ') || own?.engine
    };
    const title = m?.name || engines[0]?.name || key;
    return `${head(title)}
      <div class="page page-model">
        <div class="model__photo">${photo ? `<button type="button" class="model__zoom" data-act="zoom" aria-label="Enlarge photo"><span class="bay">${car(photo, { alt: title })}</span></button><p class="model__shows">${esc(photo.shows)}</p>${credit(photo)}` : `<p class="block__note">${hidden ? 'The photo appears once you have met this car in a round.' : 'No photo of this model yet.'}</p>`}</div>
        <div class="model__body">
          <h2 class="block__title">What you have shown</h2>
          <dl class="parts">${Shift.parts.filter(p => p.id !== 'specs').map(p => {
            const known = know[p.id] && values[p.id];
            return `<div class="part part--${{ maker: 'maker', model: 'model', engine: 'engine' }[p.id] || 'facts'}${known ? ' is-known' : ''}"><dt>${p.label}</dt><dd>${known ? esc(values[p.id]) : 'Not yet'}</dd></div>`;
          }).join('')}</dl>
          <h2 class="block__title">Other facts</h2>
          ${facts.length ? `<dl class="parts">${facts.map(x => `<div class="part part--facts${know['fact:' + x.fact.id] ? ' is-known' : ''}"><dt>${x.fact.label}</dt><dd>${know['fact:' + x.fact.id] ? esc(factText(x)) : 'Not yet'}</dd></div>`).join('')}</dl>`
            : '<p class="block__note">The data has no single answer for this car.</p>'}
          ${own?.cue ? `<h2 class="block__title">How to spot it</h2><p class="model__cue">${esc(own.cue)}</p>` : ''}
          ${engines.map(i => `<h2 class="block__title">${i.year}, ${esc(i.market)} market</h2><p><b>${esc(i.engine)}</b>. ${esc(i.trivia)}</p>`).join('')}
          ${m ? `<h2 class="block__title">Generations and versions</h2>
          ${m.generations.map(g => `<details class="generation"><summary>${esc(g.name)}<span class="row__note">${esc(Shift.years(g.start, g.end))}, ${count(g.variants.length, ['version', 'versions'])}</span></summary>
            <ul class="rows">${g.variants.map(v => listRow({ label: v.name, note: [v.fuel, v.power && `${v.power} hp`, v.drive, v.cc && v.fuel !== 'Electric' && `${num(v.cc)} cc`, v.gearbox].filter(Boolean).join(', ') })).join('')}</ul></details>`).join('')}` : ''}
        </div>
      </div>`;
  }

  /* ---------- the last round, answer by answer ---------- */
  function review(app) {
    const last = app.session.state.last;
    const mode = last && Shift.byId(last.mode);
    const answers = mode ? last.answers.filter(a => mode.item(a.id)) : [];
    return `${head('Your answers')}
      <div class="page page-review"><ul class="rows">${answers.map(a => {
        const item = mode.item(a.id);
        const right = mode.option(a.answer || mode.answerKey(item));
        const guess = a.typed || (a.picked !== null && mode.option(a.picked)?.label);
        const teach = mode.teach(item);
        const label = mode.answerType === 'typed' || mode.collection.id === 'cars' ? item.name : `${item.name}: ${right?.label || ''}`;
        return listRow({ label, note: a.correct ? 'Right' : guess ? `You said ${guess}` : 'Revealed', value: mark(a.correct ? 'right' : a.partial ? 'partial' : guess ? 'wrong' : 'none'),
          thumbs: thumbs({ photo: teach.photo, title: item.name }), act: 'item-mode', attrs: `data-item="${esc(a.id)}" data-mode="${esc(mode.id)}"` });
      }).join('')}</ul></div>`;
  }

  function credits() {
    const refs = (root.CARS || []).map(c => Shift.catalog.ref(c.id)).sort((a, b) => a.shows.localeCompare(b.shows));
    return `${head('Sources and credits')}
      <div class="page page-credits">
        <p>The car data is an adapted version of the <a href="https://github.com/gor3a/vehicle-makes-models" target="_blank" rel="noopener">vehicle-makes-models</a> database, compiled from <a href="https://www.autoevolution.com/cars/" target="_blank" rel="noopener">autoevolution.com</a>, under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">Open Database License (ODbL) 1.0</a>. It is filtered to 2017 to 2026 and grouped by model.</p>
        <p>Specs of older cars and the trivia about each car were read from its Wikipedia article and written in our own words. Wikipedia is under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</p>
        <p>Photos are resized from their originals and, where the cut is clean, their backgrounds are removed. Badges and plates are covered until you answer.</p>
        <ul class="rows">${refs.map(r => `<li class="row"><div class="row__body"><span class="row__main"><span class="row__label">${esc(r.shows)}</span><span class="row__note">${creditText(r)}</span></span></div></li>`).join('')}</ul>
      </div>`;
  }

  function card(app) {
    return `${head('Player card')}
      <div class="page page-card">
        <label class="field"><span>Display name</span><input type="text" maxlength="24" data-input="name" value="${esc(app.session.state.name)}" placeholder="ShiftSight player"></label>
        <canvas class="card-canvas" width="1200" height="660" role="img"></canvas>
        <div class="card-actions">${key('card-save', 'Download PNG', { kind: 'key--go' })}
          ${Shift.save.canShare() ? key('card-share', 'Share card') : ''}</div>
        <p class="card-status" role="status"></p>
        <p class="card-hint">If no file arrives, press and hold the card, or right-click it, and save the image.</p>
      </div>`;
  }
  // Colours and faces come from the style sheet, so a new look restyles the card too.
  function drawCard(app, canvas) {
    const session = app.session;
    const css = getComputedStyle(document.documentElement);
    const v = name => css.getPropertyValue(name).trim();
    const c = canvas.getContext('2d');
    const main = Shift.collections()[0];
    const rank = session.rank();
    const write = (text, x, y, size, colour, font = '--text', weight = 600, width = 500) => {
      c.fillStyle = v(colour);
      c.font = `${weight} ${size}px ${v(font)}`;
      c.fillText(String(text), x, y, width);
    };
    c.fillStyle = v('--surface');
    c.fillRect(0, 0, 1200, 660);
    c.save();
    c.translate(60, 52);
    c.scale(1.3, 1.3);
    c.fillStyle = v('--mark-bg');
    c.beginPath();
    c.roundRect(1, 1, 38, 38, 9);
    c.fill();
    c.strokeStyle = v('--mark-edge');
    c.lineWidth = 2;
    c.lineCap = c.lineJoin = 'round';
    c.stroke(new Path2D(markPaths.frame));
    c.fillStyle = v('--mark-fg');
    c.fill(new Path2D(markPaths.car));
    c.fillStyle = v('--mark-bg');
    c.fill(new Path2D(markPaths.detail));
    c.restore();
    write('ShiftSight', 130, 90, 36, '--ink', '--display', 600);
    write(session.state.name || 'ShiftSight player', 60, 165, 34, '--ink-2');
    write(rank.name, 60, 260, 92, '--ink', '--display', 600);
    write(session.named(main.id), 60, 440, 150, '--d-model', '--display', 600);
    write(`${main.noun[1]} ${main.can}`, 60, 500, 32, '--ink-2');
    write(`${session.achievements().filter(a => a.got).length} of ${session.achievements().length} achievements`, 60, 590, 28, '--ink');
    // One bar per mode, however many there are.
    const step = Math.min(90, 540 / Shift.modes.length);
    Shift.modes.forEach((mode, i) => {
      const x = session.modeStats(mode);
      const y = 70 + i * step;
      write(mode.name, 660, y + 18, Math.min(26, step * .4), '--ink');
      c.fillStyle = v('--line');
      c.fillRect(660, y + 28, 480, Math.min(18, step * .3));
      c.fillStyle = v('--d-' + partOf(mode));
      c.fillRect(660, y + 28, 480 * (x.answered ? x.right / x.answered : 0), Math.min(18, step * .3));
    });
    canvas.setAttribute('aria-label', `${session.state.name || 'ShiftSight player'}, ${rank.name}, ${session.named(main.id)} ${main.noun[1]} ${main.can}`);
  }

  Shift.pages = { head, stats, pair, library, libraryList, filterLabel, model, review, credits, card, drawCard, statBlocks };
})(window);
