// Proje duvarı: bütün projeler ziyaretçiyi çevreleyen kavisli bir duvarda eşit boyda durur.
// Sürükleyince döner; uzmanlık alanı seçilince o alanın bölümüne gider.
import { arrow, esc, projectUrl, reducedMotion } from '../dom.js';
import { pick, t } from '../i18n.js';
import { mediaPath, picture } from '../media.js';

const ROWS = 3;
const MIN_COLS = 12;
const GAP = 14;
const DRIFT = 1.6; // derece / saniye
const rad = Math.PI / 180;
const wrap = (deg) => ((deg % 360) + 540) % 360 - 180;

// Aynı proje yan yana gelmesin diye sütun sayısını proje sayısına göre seçer.
function columns(count) {
  const from = Math.max(MIN_COLS, Math.ceil(count / ROWS));
  const close = (cols) => {
    const at = (c, r) => (((c + cols) % cols) * ROWS + r) % count;
    for (let c = 0; c < cols; c += 1) for (let r = 0; r < ROWS; r += 1) for (let d = 1; d <= 2; d += 1) {
      for (let s = 0; s < ROWS; s += 1) if (at(c, r) === at(c + d, s)) return true;
    }
    return false;
  };
  for (let cols = from; cols < from + count; cols += 1) if (!close(cols)) return cols;
  return from;
}

export function wall(projects, groups) {
  const ordered = groups.flatMap((g) => projects.filter((p) => p.group === g.id));
  const cols = columns(ordered.length);
  const tiles = Array.from({ length: cols * ROWS }, (_, i) => {
    const p = ordered[i % ordered.length];
    return `<a class="tile" href="${projectUrl(p.slug)}" tabindex="-1" draggable="false" data-lead
      data-slug="${esc(p.slug)}" data-group="${esc(p.group)}" data-col="${Math.floor(i / ROWS)}" data-row="${i % ROWS}">
      <div class="tile-media">${picture(p.slug, p.cover, { sizes: '640px', eager: true, focus: p.focus })}<span class="tile-name">${esc(pick(p.title))}</span></div></a>`;
  }).join('');
  const used = groups.filter((g) => ordered.some((p) => p.group === g.id));
  return `<section class="wall-section" aria-label="${t('work')}">
    <div class="wall" tabindex="0" role="group" aria-label="${t('allWork')}" data-cols="${cols}"><div class="wall-ring" aria-hidden="true">${tiles}</div></div>
    <div class="wrap wall-bar">
      <a class="wall-now" data-lead-for href="#"><strong></strong><span></span>${arrow}</a>
      <div class="wall-filters" role="group" aria-label="${t('services')}">
        <button type="button" data-group="" aria-pressed="true">${t('all')}</button>
        ${used.map((g) => `<button type="button" data-group="${esc(g.id)}" aria-pressed="false">${esc(pick(g.title))}</button>`).join('')}
      </div>
      <button class="wall-toggle" type="button"></button>
    </div>
  </section>`;
}

export function mountWall(section, projects) {
  const view = section.querySelector('.wall');
  const ring = section.querySelector('.wall-ring');
  const now = section.querySelector('.wall-now');
  const toggle = section.querySelector('.wall-toggle');
  const buttons = [...section.querySelectorAll('.wall-filters button')];
  const bySlug = new Map(projects.map((p) => [p.slug, p]));
  const cols = Number(view.dataset.cols);
  const step = 360 / cols;
  const tiles = [...ring.children].map((el) => ({ el, col: +el.dataset.col, row: +el.dataset.row, group: el.dataset.group, slug: el.dataset.slug, shown: null }));

  let radius = 800;
  let depth = 640;
  let rot = Math.random() * 360; // her ziyaret başka bir noktadan başlar
  let speed = 0;
  let goal = null;
  let tilt = 0;
  let tiltGoal = 0;
  let group = '';
  let hovered = null;
  let active = null;
  let drag = null;
  let drifting = !reducedMotion.matches;
  let visible = true;
  let last = 0;
  let frame = 0;
  let previewTimer;

  function measure() {
    const height = view.clientHeight;
    const h = height * (view.clientWidth < 700 ? 0.4 : 0.5);
    const w = h * 1.6;
    radius = (w + GAP) / (2 * Math.tan(Math.PI / cols));
    depth = radius * 0.82;
    view.style.perspective = `${depth}px`;
    ring.style.setProperty('--w', `${w}px`);
    ring.style.setProperty('--h', `${h}px`);
    tiles.forEach((tile) => {
      tile.place = `rotateY(${-tile.col * step}deg) translate3d(0, ${(tile.row - (ROWS - 1) / 2) * (h + GAP)}px, ${-radius}px)`;
      tile.el.style.transform = tile.place;
    });
    wake();
  }

  function setActive(tile) {
    if (!tile || tile === active) return;
    active?.el.classList.remove('active');
    clearTimeout(previewTimer);
    ring.querySelectorAll('video').forEach((video) => video.remove());
    active = tile;
    tile.el.classList.add('active');
    const project = bySlug.get(tile.slug);
    now.href = projectUrl(tile.slug);
    now.querySelector('strong').textContent = pick(project.title);
    now.querySelector('span').textContent = [pick(project.client), pick(project.subtitle)].filter(Boolean).join(', ');
    if (!project.preview || !drifting) return;
    previewTimer = setTimeout(() => {
      const video = document.createElement('video');
      Object.assign(video, { muted: true, loop: true, playsInline: true, src: mediaPath(tile.slug, project.preview) });
      video.style.objectPosition = project.focus;
      video.addEventListener('playing', () => video.classList.add('ready'), { once: true });
      tile.el.firstElementChild.append(video);
      video.play().catch(() => {});
    }, 350);
  }

  const angleOf = (tile) => wrap(rot - tile.col * step);
  function nearest() {
    let best = null;
    let score = Infinity;
    for (const tile of tiles) {
      if (group && tile.group !== group) continue;
      const s = Math.abs(angleOf(tile)) + Math.abs(tile.row - 1) * step * 0.6 - (tile === active ? step * 0.15 : 0);
      if (s < score) { score = s; best = tile; }
    }
    return best;
  }

  function draw(time) {
    const dt = Math.min((time - (last || time)) / 1000, 0.05);
    last = time;
    if (drag) { /* konumu işaretçi belirler */ }
    else if (goal !== null) {
      const left = goal - rot;
      rot += reducedMotion.matches ? left : left * (1 - Math.exp(-dt * 4.5));
      if (Math.abs(left) < 0.05) goal = null;
    } else {
      rot += speed * dt;
      speed *= Math.exp(-dt * 2.6);
      if (drifting && !hovered && !group) rot += DRIFT * dt;
    }
    tilt += (tiltGoal - tilt) * (1 - Math.exp(-dt * 4));
    ring.style.transform = `translateZ(${radius}px) rotateX(${tilt}deg) rotateY(${rot}deg)`;
    const edge = (radius - depth + 60) / radius;
    for (const tile of tiles) {
      const shown = Math.cos(angleOf(tile) * rad) > edge;
      if (shown !== tile.shown) { tile.shown = shown; tile.el.style.visibility = shown ? 'visible' : 'hidden'; }
    }
    if (!drag) setActive(hovered ?? nearest());
    const moving = drag || goal !== null || Math.abs(speed) > 0.05 || Math.abs(tiltGoal - tilt) > 0.02 || (drifting && !hovered && !group);
    if (visible && moving) frame = requestAnimationFrame(draw);
    else { frame = 0; last = 0; }
  }
  function wake() { if (!frame && visible) frame = requestAnimationFrame(draw); }

  // Sürükleme; dokunmatikte dikey kaydırma sayfaya kalır.
  view.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    drag = { x: event.clientX, from: rot, moved: false, lastX: event.clientX, lastT: event.timeStamp };
    goal = null; speed = 0; wake();
  });
  addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; view.classList.add('dragging'); }
    if (!drag.moved) return;
    const k = 1.15 / (radius * rad);
    rot = drag.from - dx * k;
    const dt = event.timeStamp - drag.lastT;
    if (dt > 0) speed = Math.max(-160, Math.min(160, -(event.clientX - drag.lastX) * k / dt * 1000));
    drag.lastX = event.clientX; drag.lastT = event.timeStamp;
  });
  let suppress = false;
  const release = (event) => {
    if (!drag) return;
    suppress = drag.moved;
    if (event.timeStamp - drag.lastT > 90 || reducedMotion.matches) speed = 0;
    drag = null; view.classList.remove('dragging');
    setTimeout(() => { suppress = false; });
    wake();
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  view.addEventListener('click', (event) => { if (suppress) { event.preventDefault(); event.stopPropagation(); } }, true);
  view.addEventListener('dragstart', (event) => event.preventDefault());

  view.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const box = view.getBoundingClientRect();
    if (!reducedMotion.matches) tiltGoal = ((event.clientY - box.top) / box.height - 0.5) * -7;
    const el = event.target.closest('.tile');
    hovered = el && !drag ? tiles.find((tile) => tile.el === el) : null;
    wake();
  });
  view.addEventListener('pointerleave', () => { hovered = null; tiltGoal = 0; wake(); });
  view.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target === view) now.click();
    const by = { ArrowLeft: -step, ArrowRight: step }[event.key];
    if (!by) return;
    event.preventDefault();
    goal = Math.round(((goal ?? rot) + by) / step) * step;
    wake();
  });

  // Seçilen alanın kesintisiz bölümünün ortasına en kısa yoldan döner.
  function choose(id) {
    group = id;
    buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.group === id));
    tiles.forEach((tile) => tile.el.classList.toggle('dim', Boolean(id) && tile.group !== id));
    if (id) {
      const own = new Set(tiles.filter((tile) => tile.group === id).map((tile) => tile.col));
      const runs = [];
      for (const c of [...own].sort((a, b) => a - b)) {
        const run = runs[runs.length - 1];
        if (run && run[1] === c - 1) run[1] = c; else runs.push([c, c]);
      }
      const longest = Math.max(...runs.map(([a, b]) => b - a));
      const turns = runs.filter(([a, b]) => b - a === longest).map(([a, b]) => wrap(((a + b) / 2) * step - rot));
      goal = rot + turns.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a));
      speed = 0;
    } else goal = null;
    wake();
  }
  buttons.forEach((b) => b.addEventListener('click', () => choose(b.dataset.group)));

  const label = () => {
    toggle.setAttribute('aria-label', t(drifting ? 'pause' : 'play'));
    toggle.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${drifting ? 'M4 3h3v10H4zM9 3h3v10H9z' : 'M4 2.5v11l9-5.5z'}"/></svg>`;
  };
  toggle.addEventListener('click', () => {
    drifting = !drifting;
    if (!drifting) ring.querySelectorAll('video').forEach((video) => video.pause());
    label(); wake();
  });

  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    const video = ring.querySelector('video');
    if (visible) { if (drifting) video?.play().catch(() => {}); wake(); } else video?.pause();
  });
  seen.observe(view);
  new ResizeObserver(measure).observe(view);
  label();
  measure();
  if (!reducedMotion.matches) speed = 45; // açılışta duvar dönerek yerine oturur
  requestAnimationFrame(() => section.classList.add('ready'));
}
