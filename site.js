(() => {
  const all = (q, e = document) => [...e.querySelectorAll(q)], one = (q, e = document) => e.querySelector(q);
  const press = (list, test) => list.forEach((b) => b.setAttribute('aria-pressed', test(b)));
  const setHash = (h) => { try { history.replaceState(null, '', h || location.pathname + location.search); } catch { /* not available in some previews */ } };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // smooth scrolling only once the page has opened, so that a page never opens by gliding down
  addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('ready'), 100));

  // phone menu
  const burger = one('.burger'), menu = one('#menu');
  const openMenu = (on) => { menu.classList.toggle('open', on); burger.setAttribute('aria-expanded', on); };
  burger.addEventListener('click', () => openMenu(!menu.classList.contains('open')));
  menu.addEventListener('click', () => openMenu(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('open')) { openMenu(false); burger.focus(); } });

  // section list starts closed on small screens
  const toc = one('.toc details');
  if (toc && matchMedia('(max-width: 1000px)').matches) {
    toc.open = false;
    toc.addEventListener('click', (e) => { if (e.target.closest('a')) toc.open = false; });
  }

  // ---------------------------------------------------------------- front page
  if (document.body.classList.contains('front')) {
    const tiles = all('.tile'), panels = all('.panel');
    const choose = (k) => {
      tiles.forEach((t) => t.dataset.task === k ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current'));
      panels.forEach((p) => p.classList.toggle('on', p.id === k));
      stairs();
    };
    const show = (p, i) => {
      const cards = all('.card', p), n = (i + cards.length) % cards.length;
      p.dataset.at = n;
      cards.forEach((c, j) => { c.hidden = j !== n; });
      all('.strip i', p).forEach((m, j) => m.classList.toggle('on', j === n));
      press(all('.tab', p), (b) => +b.dataset.card === n);
    };
    const known = (h) => panels.some((p) => p.id === h);
    // nothing is open at first. Choosing a task opens it below the six; choosing it again, or Close, puts it away
    const reveal = (p) => p.scrollIntoView({ block: 'nearest' });
    const close = () => { const t = one('.tile[aria-current]'); choose(''); setHash(''); fit(); const all6 = one('#tasks'); if (t && all6.getBoundingClientRect().top < 72) all6.scrollIntoView(); };
    // the six tasks rise like gentle stairs on the first screen, and level out once they are used as a menu
    const stairs = () => one('#tasks').classList.toggle('stairs', !one('.tile[aria-current]') && one('.row').getBoundingClientRect().top > 130);
    addEventListener('scroll', stairs, { passive: true });
    addEventListener('resize', stairs);
    // with no task open, the first screen ends after the six tasks
    const hint = one('.hint');
    const fit = () => {
      one('#tasks').style.setProperty('--row', one('.row').offsetHeight + 'px');
      if (!hint.offsetParent) return;
      hint.style.minHeight = innerWidth > 1000 ? Math.min(innerHeight, 1170) - hint.getBoundingClientRect().top - scrollY + 'px' : '';
    };
    addEventListener('resize', fit);
    if (document.fonts) document.fonts.ready.then(fit);
    tiles.forEach((t) => t.addEventListener('click', (e) => {
      e.preventDefault();
      if (t.hasAttribute('aria-current')) return close();
      choose(t.dataset.task); setHash('#' + t.dataset.task); reveal(one('.panel.on'));
    }));
    panels.forEach((p) => one('.shut', p).addEventListener('click', () => {
      const t = tiles.find((x) => x.dataset.task === p.id);
      t.focus({ preventScroll: true }); close();
    }));
    panels.forEach((p) => {
      show(p, +p.dataset.at);
      all('[data-step]', p).forEach((b) => b.addEventListener('click', () => show(p, +p.dataset.at + +b.dataset.step)));
      all('.tab', p).forEach((b) => b.addEventListener('click', () => show(p, +b.dataset.card)));
    });
    const start = location.hash.slice(1);
    choose(known(start) ? start : '');
    fit();
    if (known(start)) reveal(one('.panel.on'));
    addEventListener('hashchange', () => { const h = location.hash.slice(1); if (known(h)) choose(h); });

    // ---- the reader places the tasks, and the grid is drawn from the answers
    const TASKS = ['review', 'literature', 'arguments', 'style'];
    const FIXED = { typos: [6, 8], question: [94, 94] };
    const KEY = 'placing-the-tasks', lanes = all('.lane'), plot = one('.plot'), todo = one('.todo');
    let mine = {};
    try { mine = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { mine = {}; }
    const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(mine)); } catch { /* fine without */ } };
    const id = (l) => l.dataset.task + l.dataset.q, at = (v) => 4 + v * .92;

    const paint = (l) => {
      const placed = id(l) in mine, v = placed ? mine[id(l)] : 50;
      l.style.setProperty('--at', at(v) + '%');
      l.classList.toggle('set', placed);
      const W = l.clientWidth, x = at(v) / 100 * W, w = one('span', l).offsetWidth + 16;
      l.classList.toggle('left', (v > 50 && x > w) || x + w > W);
      const ends = all('.wends span', l.closest('.wg')).map((s) => s.textContent);
      l.setAttribute('aria-valuenow', Math.round(v));
      l.setAttribute('aria-valuetext', placed ? `${Math.round(v)} out of 100, from “${ends[0]}” to “${ends[1]}”` : 'Not placed yet');
    };
    const put = (l, v) => { mine[id(l)] = Math.max(0, Math.min(100, v)); paint(l); grid(); };
    lanes.forEach((l) => {
      const move = (e) => { const r = l.getBoundingClientRect(); put(l, ((e.clientX - r.left) / r.width * 100 - 4) / .92); };
      let down = null;
      l.addEventListener('pointerdown', (e) => { if (e.button) return; down = { x: e.clientX, touch: e.pointerType !== 'mouse' }; if (!down.touch) { l.setPointerCapture(e.pointerId); move(e); } });
      l.addEventListener('pointermove', (e) => {
        if (!down) return;
        if (down.touch && Math.abs(e.clientX - down.x) < 4) return;
        if (!l.hasPointerCapture(e.pointerId)) l.setPointerCapture(e.pointerId);
        down.touch = false;
        move(e);
      });
      l.addEventListener('pointerup', (e) => { if (down) { if (down.touch) move(e); down = null; save(); } });
      l.addEventListener('pointercancel', () => { down = null; save(); }); // the page was scrolled instead
      l.addEventListener('keydown', (e) => {
        const v = mine[id(l)] ?? 50, to = { ArrowRight: v + 4, ArrowUp: v + 4, ArrowLeft: v - 4, ArrowDown: v - 4, Home: 0, End: 100, Enter: v, ' ': v }[e.key];
        if (to === undefined) return;
        e.preventDefault(); put(l, to); save();
      });
    });

    // ------------------------------------------------------------------ the grid
    const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    const grid = () => {
      const W = plot.clientWidth, H = plot.clientHeight, spots = {}, wait = [];
      if (!W) return;
      for (const [k, p] of Object.entries(FIXED)) spots[k] = p;
      for (const k of TASKS) {
        const a = mine[k + 2], b = mine[k + 3];
        if (a === undefined || b === undefined) wait.push(k); else spots[k] = [at(a), at(b)];
      }
      // question 1 sets how far the shading reaches; no answer, no shading
      const v = mine.paper1, reach = v === undefined ? 0 : v < 50 ? 45 + v * 1.1 : 100 + (v - 50) * 1.3;
      one('.shade').style.cssText = `width:${reach}%;height:${reach}%`;
      const pos = {};
      for (const k in spots) { // two tasks on the same spot sit side by side
        let x = spots[k][0] / 100 * W, y = H - spots[k][1] / 100 * H;
        for (let n = 0; n < 8 && Object.values(pos).some((q) => Math.hypot(q[0] - x, q[1] - y) < 22); n++) x += x > W / 2 ? -23 : 23;
        pos[k] = [x, y];
      }
      const taken = Object.values(pos).map(([x, y]) => [x - 12, y - 12, x + 12, y + 12]);
      // give each label the first free place around its dot
      const label = (x, y, w, h, gap) => {
        const c = [[x + gap, y - h / 2], [x - gap - w, y - h / 2], [x - w / 2, y - gap - h], [x - w / 2, y + gap], [x + gap - 6, y + gap - 6], [x - gap + 6 - w, y + gap - 6], [x + gap - 6, y - gap + 6 - h], [x - gap + 6 - w, y - gap + 6 - h]];
        if (x > W / 2) [c[0], c[1]] = [c[1], c[0]];
        const inside = c.filter(([l, t]) => l > 2 && l + w < W - 2 && t > 2 && t + h < H - 2);
        const best = inside.find(([l, t]) => !taken.some((b) => hit([l, t, l + w, t + h], b))) || inside[0] || c[0];
        taken.push([best[0], best[1], best[0] + w, best[1] + h]);
        return best;
      };
      all('.gd').forEach((g) => {
        const k = g.dataset.dot, p = pos[k];
        g.hidden = !p;
        if (!p) return;
        g.style.left = p[0] + 'px'; g.style.top = p[1] + 'px'; g.style.margin = '-22px 0 0 -22px';
        const s = one('span', g), [l, t] = label(p[0], p[1], s.offsetWidth, s.offsetHeight, 16);
        s.style.setProperty('--lx', l - p[0] + 22 + 'px'); s.style.setProperty('--ly', t - p[1] + 22 + 'px');
      });
      const names = wait.map((k) => one(`[data-dot=${k}] span`).textContent);
      const need = [v === undefined && '1', wait.length === 4 ? '2 and 3' : wait.length && `2 and 3 (${names.join(', ')})`].filter(Boolean);
      const text = need.length ? `${todo.dataset.missing} ${wait.length ? 'questions' : 'question'} ${need.join(', ')}.` : todo.dataset.done;
      if (todo.textContent !== text) todo.textContent = text;
    };
    one('#again').addEventListener('click', () => { mine = {}; save(); lanes.forEach(paint); grid(); one('.lane').closest('.wq').scrollIntoView(); });
    lanes.forEach(paint); grid();
    addEventListener('resize', () => { lanes.forEach(paint); grid(); });
    if (document.fonts) document.fonts.ready.then(() => { lanes.forEach(paint); grid(); });

    const here = one('[data-nav=argue]'), hand = one('#framework'), home = one('.home');
    const spy = () => {
      const low = hand.getBoundingClientRect().top < innerHeight * .4;
      low ? here.setAttribute('aria-current', 'location') : here.removeAttribute('aria-current');
      low ? home.removeAttribute('aria-current') : home.setAttribute('aria-current', 'page');
    };
    addEventListener('scroll', spy, { passive: true });
    spy();

    // each question joins the bar at the top once its heading has scrolled up to it
    const recall = one('.recall'), names = all('.recall a'), heads = all('.wq .wt h2');
    const gather = () => {
      const edge = one('.top').getBoundingClientRect().bottom + one('nav', recall).offsetHeight - 4;
      names.forEach((a, i) => a.classList.toggle('in', heads[i].getBoundingClientRect().bottom < edge));
      recall.classList.toggle('in', names[0].classList.contains('in'));
    };
    addEventListener('scroll', gather, { passive: true });
    addEventListener('resize', gather);
    gather();
  }

  // ------------- the notes stand in the margin on a wide screen, each at the height of its number in the text
  const notes = all('.notes li'), wide = matchMedia('(min-width: 1200px)');
  const place = () => {
    if (!notes.length || !wide.matches) return;
    const top = one('.text').getBoundingClientRect().top;
    let free = 0;
    const ys = notes.map((n) => { // read everything first, then move
      const y = Math.max(one('#ref-' + n.dataset.n).getBoundingClientRect().top - top - 4, free);
      free = y + n.offsetHeight + 18;
      return y;
    });
    notes.forEach((n, i) => n.style.setProperty('--y', ys[i] + 'px'));
  };
  if (notes.length) {
    place();
    new ResizeObserver(place).observe(one('.text'));
    addEventListener('resize', place);
    if (document.fonts) document.fonts.ready.then(place);
    const light = (k) => all('.notes li,.text sup a').forEach((e) => e.classList.toggle('lit', !!k && (e.dataset.n || e.hash.slice(6)) === k));
    notes.forEach((n) => { n.addEventListener('mouseenter', () => light(n.dataset.n)); n.addEventListener('mouseleave', () => light('')); });
    all('.text sup a').forEach((a) => {
      const k = a.hash.slice(6);
      ['mouseenter', 'focus'].forEach((t) => a.addEventListener(t, () => light(k)));
      ['mouseleave', 'blur'].forEach((t) => a.addEventListener(t, () => light('')));
      // the note is already beside the text, so the page moves only if it is out of view
      a.addEventListener('click', (e) => { if (!wide.matches) return; e.preventDefault(); light(k); one('#note-' + k).scrollIntoView({ block: 'nearest' }); });
    });
    const link = one('.toc [href="#notes"]');
    if (link) link.addEventListener('click', (e) => { if (wide.matches) { e.preventDefault(); notes[0].scrollIntoView({ block: 'center' }); } });
  }

  // ---------------------------------------------------------- the AI revisions
  if (document.body.classList.contains('paper')) {
    const body = document.body, names = ['original', 'typos', 'literature', 'arguments'], text = one('.text');
    const total = names.map((s) => s === 'original' ? 0 : all(`.anchor[id^="${s}-"]`).length);
    let stage = 1, cur = 0; // 0 is the top of the page, before the first change
    const line = () => Math.max(190, innerHeight * .4);
    const mark = () => {
      const id = `${names[stage]}-${cur}`;
      all('.cur').forEach((e) => e.classList.remove('cur'));
      if (cur) all(`[data-an="${id}"],[data-rn="${id}"]`).forEach((e) => e.classList.add('cur'));
      all('.no').forEach((e) => e.classList.toggle('on', e.hash === '#' + id));
      one('#count').textContent = stage ? `${cur} of ${total[stage]}` : '';
      one('.track [data-step="-1"]').disabled = !cur;
    };
    const draw = () => { body.dataset.stage = stage; press(all('[data-set]'), (b) => +b.dataset.set === stage); place(); mark(); };
    const spot = () => one('.text .cur') || document.getElementById(`${names[stage]}-${cur}`);
    const go = (smooth) => {
      const r = spot().getBoundingClientRect();
      scrollTo({ top: scrollY + r.top - Math.max(190, Math.min(innerHeight * .4, innerHeight / 2 - r.height / 2)), behavior: smooth && !still && Math.abs(r.top) < innerHeight * 2 ? 'smooth' : 'instant' });
    };
    const change = (s, n, smooth) => { stage = s; cur = n; draw(); setHash(`#${names[s]}-${n}`); go(smooth); };

    // each version starts at the top of the page, with no change chosen yet
    const start = (s) => { stage = s; cur = 0; draw(); setHash('#' + names[s]); scrollTo({ top: 0, behavior: 'instant' }); };
    all('[data-set]').forEach((b) => b.addEventListener('click', () => start(+b.dataset.set)));
    all('.track [data-step]').forEach((b) => b.addEventListener('click', () => change(stage, (cur - 1 + +b.dataset.step + total[stage]) % total[stage] + 1, true)));
    all('.no').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); change(stage, +a.textContent, true); }));
    const read = () => {
      const m = location.hash.match(/^#(typos|literature|arguments)(?:-(\d+))?$/);
      if (!m) return !location.hash && start(1);
      const s = names.indexOf(m[1]);
      if (+m[2]) change(s, Math.min(+m[2], total[s]), false); else start(s);
    };
    draw();
    read();
    if (document.fonts && !/^#(note|ref|section|notes|references)/.test(location.hash)) document.fonts.ready.then(() => cur && go(false));
    addEventListener('hashchange', read);
  }

  // ------------- reading pages: highlight the section being read in the side menu
  const spied = one('.toc');
  if (spied) {
    const rows = all('li', spied), at = rows.map((r) => document.getElementById(one('a', r).hash.slice(1)));
    let last = -1;
    const spy = () => {
      const edge = (one('.bar') || one('.top')).getBoundingClientRect().bottom + 60;
      let k = 0;
      at.forEach((e, j) => { if (e.offsetParent && e.getBoundingClientRect().top <= edge) k = j; });
      if (k === last) return;
      last = k;
      rows.forEach((r, j) => r.classList.toggle('on', j === k));
      // a long side menu scrolls along, so the highlighted row stays in view
      const box = spied.getBoundingClientRect(), row = rows[k].getBoundingClientRect();
      if (row.bottom > box.bottom - 20) spied.scrollTop += row.bottom - box.bottom + 60;
      else if (row.top < box.top + 30) spied.scrollTop += row.top - box.top - 60;
      at.forEach((e, j) => e.classList.toggle('on', j === k));
    };
    addEventListener('scroll', spy, { passive: true });
    addEventListener('resize', spy);
    spy();
  }
})();
