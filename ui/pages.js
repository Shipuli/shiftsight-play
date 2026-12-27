// Everything behind the menu: modes, sets, progress, library, car detail, review, credits, player card.
// Progress and the menu are lists of declared blocks; they loop over the registries.
(root => {
  const Shift = root.Shift;
  const { esc, num, icon, mark, markPaths, car, cut, label, credit, creditText, button, key, meter, figure, statBlock, listRow, garageRow, partOf } = Shift.ui;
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
      <figcaption class="chart__cap"><span>Round ${log.length - rounds.length + 1}</span><span>Round ${log.length}</span></figcaption></figure>`;
  }

  // The whole game as one ring: every fact there is, and in the colour of its kind what is filled in.
  const KINDS = [['name', 'Names', 'model'], ['maker', 'Makers', 'maker'], ['engine', 'Engines', 'engine'], ['facts', 'Other facts', 'facts']];
  function kinds(lib) {
    const out = KINDS.map(([id, text, part]) => ({ id, text, part, have: 0, of: 0 }));
    for (const c of lib.cars) for (const p of lib.parts(c.id)) { const k = out.find(x => x.id === p.id); if (k) { k.of++; if (p.filled) k.have++; } }
    return out;
  }
  function dial(list) {
    const total = list.reduce((n, k) => n + k.of, 0), done = list.reduce((n, k) => n + k.have, 0), share = total ? done / total * 100 : 0;
    let at = 0;
    const arcs = list.map(k => { const v = k.have / total * 100, arc = v ? `<circle class="dial__arc arc--${k.part}" r="52" cx="60" cy="60" pathLength="100" stroke-dasharray="${Math.max(.6, v).toFixed(2)} 100" stroke-dashoffset="${(-at).toFixed(2)}"/>` : ''; at += v; return arc; }).join('');
    const text = share && share < 10 ? Number(share.toFixed(1)) : Math.floor(share);
    return `<span class="dial" role="img" aria-label="${text}% of the whole game filled in"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="dial__rail" r="52" cx="60" cy="60"/>${arcs}</svg>
      <span class="dial__text"><b class="num">${text}<span class="unit">%</span></b><span>of the game</span></span></span>`;
  }
  // The ring and the rank beside it. The menu and the overview open with the same picture.
  function standing(session, lib, name = 'h2') {
    const rank = session.rank(lib), from = rank.ranks[rank.index][1];
    return `${dial(kinds(lib))}<span class="progress__rank"><span class="rank__label">Rank ${rank.index + 1} of ${rank.ranks.length}</span><${name} class="rank__name${rank.name.length > 9 ? ' rank__name--long' : ''}">${esc(rank.name)}</${name}>
      ${rank.next ? `${meter(Math.max(0, rank.done - from) / (rank.next[1] - from), 'ink')}<span class="rank__next">${count(Math.max(1, rank.next[1] - rank.done), ['fact', 'facts'])} to ${esc(rank.next[0])}</span>` : '<span class="rank__next">The top rank. More come as cars are added.</span>'}</span>`;
  }

  // An achievement: its ring fills as it comes closer, and is solid once earned.
  const feat = a => `<li class="feat${a.got ? ' is-got' : ''}"><span class="feat__ring" style="--v:${(a.have / a.need).toFixed(3)}" aria-hidden="true">${a.got ? icon('check') : ''}</span>
    <span class="feat__main"><span class="feat__name">${esc(a.name)}</span><span class="feat__text">${esc(a.text)}</span></span>
    <span class="feat__num">${a.got ? '<span class="sr">Earned</span>' : figure(a.have, 'of ' + num(a.need))}</span></li>`;
  const share = a => a.have / a.need;
  const toTab = (id, text) => `<button type="button" class="block__link" data-act="stat-tab" data-tab="${id}">${text}</button>`;

  const tabs = [
    { id: 'overview', name: 'Overview', body({ session, lib }) {
      const s = session.state;
      const list = kinds(lib), n = lib.count();
      const all = Shift.modes.map(m => session.modeStats(m)), answered = all.reduce((x, m) => x + m.answered, 0), right = all.reduce((x, m) => x + m.right, 0);
      const got = session.achievements();
      // The nearest one of three different kinds.
      const seen = new Set();
      const next = got.filter(a => !a.got).sort((a, b) => share(b) - share(a)).filter(a => !seen.has(a.group) && seen.add(a.group)).slice(0, 3);
      const facts = [[num(s.log.length), s.log.length === 1 ? 'round' : 'rounds'], [answered ? `${percent(right, answered)}%` : '0%', 'right'], [num(s.bestCombo || 0), 'best run'], [num(n.complete), n.complete === 1 ? 'car at 100%' : 'cars at 100%']];
      return `<section class="block progress">${standing(session, lib)}
          <ul class="progress__kinds">${list.map(k => `<li class="know--${k.part}"><span class="progress__kind">${k.text}</span><span class="progress__num">${figure(k.have, 'of ' + num(k.of))}</span>${meter(k.of ? k.have / k.of : 0, k.part)}</li>`).join('')}</ul></section>
        <ul class="tally">${facts.map(([v, t]) => `<li><b class="num">${v}</b><span>${t}</span></li>`).join('')}</ul>
        ${statBlock('next', 'Achievements', `<p class="block__note">${num(got.filter(a => a.got).length)} of ${num(got.length)} earned.${next.length ? ' Closest now:' : ''}</p><ul class="feats">${next.map(feat).join('')}</ul>`, toTab('achievements', 'See all'))}
        ${s.log.length ? `<section class="block block--card">${key('card', 'Your player card', { kind: 'key--quiet' })}</section>` : ''}`;
    } },
    { id: 'achievements', name: 'Achievements', body({ session }) {
      const list = session.achievements(), got = list.filter(a => a.got).length, rank = session.rank();
      return `<section class="block"><p class="big"><span class="big__num num">${num(got)}</span> <span>of ${num(list.length)} earned</span></p>${meter(got / list.length)}</section>
        ${statBlock('rank', 'Ranks', `<ol class="ladder" tabindex="0" aria-label="Ranks, by facts filled in">${rank.ranks.map((r, i) => `<li class="${i < rank.index ? 'is-done' : i === rank.index ? 'is-now' : ''}"><span>${esc(r[0])}</span><b class="num">${num(r[1])}</b></li>`).join('')}</ol>`, `${num(rank.done)} ${rank.done === 1 ? 'fact' : 'facts'} filled in`)}
        <div class="feat-groups">${[...new Set(list.map(a => a.group))].map(g => {
          const of = list.filter(a => a.group === g);
          return statBlock('feats', g, `<ul class="feats">${[...of].sort((a, b) => b.got - a.got || (a.got ? 0 : share(b) - share(a))).map(feat).join('')}</ul>`, `${of.filter(a => a.got).length} of ${of.length}`);
        }).join('')}</div>`;
    } },
    { id: 'cars', name: 'Cars', body({ session, app, lib }) {
      const n = lib.count(), log = session.state.log;
      const types = lib.groups('type').sort((a, b) => b.in - a.in || b.met - a.met || a.label.localeCompare(b.label));
      const shown = app.showAll.types ? types : types.slice(0, 6);
      const statusOf = id => ({ in: 'named', met: 'missed' })[lib.state(id)] || 'unmet';
      const all = session.mixups().filter(pictured), pairs = all.slice(0, app.showAll.mixups ? 60 : 4);
      return `<section class="block"><p class="big"><span class="big__num num">${num(n.in)}</span> <span>of ${num(n.total)} cars in your library</span></p>
          ${log.length > 1 ? chart(log, Shift.collections()[0].id) : meter(n.in / n.total)}</section>
        ${Shift.byId('expert') ? `<ul class="rows">${listRow({ label: 'Typed from memory', note: 'Cars you have named in Expert', share: n.typed / n.total, part: 'model', act: 'mode', attrs: 'data-mode="expert" data-set="all"', value: figure(n.typed, 'of ' + num(n.total)) })}</ul>` : ''}
        ${statBlock('rarity', 'By rarity', `<ul class="rows">${Shift.rarities.map(level => lib.groups('rarity').find(g => g.name === level)).filter(Boolean).map(g =>
          listRow({ label: g.name, share: g.in / g.total, part: g.name.toLowerCase(), act: 'lib-group', attrs: `data-group="${esc(g.id)}"`, value: figure(g.in, 'of ' + num(g.total)) })).join('')}</ul>`)}
        ${statBlock('mixups', 'Pairs you mix up', pairs.length ? `<ul class="rows">${pairs.map(p => {
          const { picked, actual } = pairSides(p);
          return listRow({ label: pairName(p), note: times(p), thumbs: thumbs(picked, actual), act: 'pair', attrs: `data-pair="${esc([p.collection, p.id, p.picked].join('|'))}"`, value: p.solved ? mark('right') : icon('next') });
        }).join('')}</ul>${all.length > pairs.length ? button('more', 'Show all pairs', { kind: 'skip', attrs: 'data-block="mixups"' }) : ''}` : '<p class="block__note">None yet. When you pick one car for another, the two show up here side by side.</p>')}
        ${statBlock('garage', 'By body type', `<div class="garage">${shown.map(g => garageRow(g.label, g.cars.map(c => ({ id: c.id, label: c.name, photo: c, status: statusOf(c.id) })), { act: 'car', attrs: e => `data-id="${esc(e.id)}"`,
            head: `<button type="button" class="garage__open" data-act="lib-group" data-group="${esc(g.id)}">${esc(g.label)}${icon('next')}</button>` })).join('')}</div>
          <p class="legend"><span><i class="lg lg--known"></i>In your library</span><span><i class="lg lg--met"></i>Met, not yet named</span></p>
          ${types.length > shown.length ? button('more', `Show all ${types.length} body types`, { kind: 'skip', attrs: 'data-block="types"' }) : ''}`)}`;
    } },
    { id: 'games', name: 'Games', body({ session, app }) {
      const log = session.state.log, recent = log.slice(app.showAll.recent ? -40 : -8);
      const words = session.mixups().filter(p => !p.solved && !pictured(p)).slice(0, 5);
      return `${statBlock('modes', 'Every game', `<ul class="rows rows-grid">${Shift.modes.map(m => {
          const x = session.modeStats(m);
          return listRow({ label: m.name, part: partOf(m), share: x.named / x.total, value: figure(x.named, 'of ' + num(x.total)),
            note: x.answered ? [`${percent(x.right, x.answered)}% right`, x.rounds.length && count(x.rounds.length, ['round', 'rounds']), x.best && `best ${x.best.score} of ${x.best.total}`].filter(Boolean).join(', ') : 'Not tried yet' });
        }).join('')}</ul>`)}
        ${statBlock('recent', 'Recent rounds', log.length ? `<ul class="rows rows-grid">${recent.map((r, i) => { const m = Shift.byId(r.mode); return listRow({ label: m?.name || r.mode, part: m ? partOf(m) : 'facts',
          note: `Round ${log.length - recent.length + i + 1}${r.set && r.set !== 'all' ? `, ${Shift.setById(r.set).name}` : ''}`, value: figure(r.score, 'of ' + r.total), share: r.score / r.total }); }).reverse().join('')}</ul>
          ${log.length > recent.length && !app.showAll.recent ? button('more', 'Show more rounds', { kind: 'skip', attrs: 'data-block="recent"' }) : ''}` : '<p class="block__note">Your rounds show up here once you have played one.</p>')}
        ${words.length ? statBlock('words', 'Answers you mix up', `<ul class="rows rows-grid">${words.map(p => listRow({ label: pairName(p), note: `${Shift.byId(p.mode).name}. ${times(p)}` })).join('')}</ul>`) : ''}`;
    } }
  ];

  function stats(app) {
    const tab = tabs.find(t => t.id === app.statTab) || tabs[0];
    return `${head('Stats')}
      <div class="tabs"><div class="seg" role="tablist" aria-label="Stats">${tabs.map(t => `<button type="button" role="tab" id="tab-${t.id}" aria-controls="tab-panel" aria-selected="${t === tab}" tabindex="${t === tab ? 0 : -1}" data-act="stat-tab" data-tab="${t.id}">${t.name}</button>`).join('')}</div></div>
      <div class="page page-stats page-stats--${tab.id}" id="tab-panel" role="tabpanel" aria-labelledby="tab-${tab.id}">${tab.body({ app, session: app.session, lib: app.session.library() })}</div>`;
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
        <label class="field"><span>Display name</span><input type="text" maxlength="24" data-input="name" value="${esc(app.session.state.name)}" placeholder="Long Garage player"></label>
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
    write('Long Garage', 130, 90, 36, '--ink', '--display', 600);
    write(session.state.name || 'Long Garage player', 60, 165, 34, '--ink-2');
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
    canvas.setAttribute('aria-label', `${session.state.name || 'Long Garage player'}, ${rank.name}, ${session.named(main.id)} ${main.noun[1]} ${main.can}`);
  }

  Shift.pages = { head, stats, pair, library, libraryList, filterLabel, model, review, credits, card, drawCard, standing };
})(window);
