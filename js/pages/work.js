// Proje listesi: hizmet, alt kategori ve arama. Seçim adres çubuğunda saklanır.
import { esc } from '../dom.js';
import { getLang, pick, t } from '../i18n.js';
import { loadGroups, loadProjects } from '../store.js';
import { card, mountCards } from '../components/card.js';

const both = (value) => (value && typeof value === 'object' ? Object.values(value).join(' ') : value ?? '');

export async function renderWork(main, info) {
  const [groups, projects] = await Promise.all([loadGroups(), loadProjects()]);
  const locale = getLang();
  const fold = (text) => text.toLocaleLowerCase(locale).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
  const haystack = new Map(projects.map((p) => [p.slug,
    fold([p.title, p.subtitle, p.client, ...p.tools].map(both).join(' '))]));
  const params = new URLSearchParams(location.search);
  const state = { service: params.get('service') ?? '', category: params.get('category') ?? '', q: params.get('q') ?? '' };
  if (!groups.some((g) => g.id === state.service)) { state.service = ''; state.category = ''; }

  main.innerHTML = `<section class="wrap work">
    <div class="work-head"><h1>${t('allWork')}</h1>
      <label class="search"><span>${t('search')}</span><input type="search" placeholder="${t('searchHint')}" value="${esc(state.q)}"></label></div>
    <div class="filters" role="group" aria-label="${t('services')}"></div>
    <div class="filters filters-sub" role="group" aria-label="${t('field')}"></div>
    <p class="count" role="status"></p>
    <div class="grid"></div></section>`;
  const [serviceBar, categoryBar] = main.querySelectorAll('.filters');
  const grid = main.querySelector('.grid');
  const input = main.querySelector('input');

  const chip = (key, value, text, count) => `<button type="button" data-key="${key}" data-value="${esc(value)}"
    aria-pressed="${state[key] === value}">${esc(text)}<span>${count}</span></button>`;

  function update() {
    const group = groups.find((g) => g.id === state.service);
    const inGroup = projects.filter((p) => !group || p.group === group.id);
    serviceBar.innerHTML = chip('service', '', t('all'), projects.length)
      + groups.map((g) => [g, projects.filter((p) => p.group === g.id).length]).filter(([, n]) => n)
        .map(([g, n]) => chip('service', g.id, pick(g.title), n)).join('');
    const subs = group ? Object.entries(group.categories)
      .map(([id, name]) => [id, name, inGroup.filter((p) => p.category === id).length]).filter(([, , n]) => n) : [];
    if (!subs.some(([id]) => id === state.category)) state.category = '';
    categoryBar.hidden = subs.length < 2;
    categoryBar.innerHTML = chip('category', '', t('all'), inGroup.length)
      + subs.map(([id, name, n]) => chip('category', id, pick(name), n)).join('');
    const words = fold(state.q).split(/\s+/).filter(Boolean);
    const list = inGroup.filter((p) => (!state.category || p.category === state.category)
      && words.every((w) => haystack.get(p.slug).includes(w)));
    main.querySelector('.count').textContent = t('results', list.length);
    grid.innerHTML = list.map((p) => card(p, { level: 2 })).join('')
      || `<div class="empty"><p>${t('none')}</p><button class="button" type="button" data-clear>${t('clear')}</button></div>`;
    mountCards(grid);
    const query = new URLSearchParams(Object.entries(state).filter(([, v]) => v));
    history.replaceState(null, '', query.size ? `?${query}` : location.pathname);
  }

  main.onclick = (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if ('clear' in button.dataset) {
      Object.assign(state, { service: '', category: '', q: '' });
      input.value = '';
      update();
      input.focus();
    } else if (button.dataset.key) {
      const { key, value } = button.dataset;
      state[key] = value;
      if (key === 'service') state.category = '';
      update();
      main.querySelector(`[data-key="${key}"][data-value="${value}"]`)?.focus();
    }
  };
  input.addEventListener('input', () => { state.q = input.value; update(); });
  update();
  document.title = `${t('allWork')} | ${info.name}`;
}
