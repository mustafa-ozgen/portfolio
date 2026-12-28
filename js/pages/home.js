import { arrow, esc, groupUrl, ROOT } from '../dom.js';
import { getLang, pick, t } from '../i18n.js';
import { loadGroups, loadProjects } from '../store.js';
import { card, mountCards } from '../components/card.js';
import { mountShowcase, showcase } from '../components/showcase.js';

const CARDS_PER_SERVICE = 3;

function hero(info) {
  return `<section class="hero wrap">
    <h1>${esc(pick(info.headline))}</h1>
    <div class="hero-side">
      <p>${esc(pick(info.intro))}</p>
      <div class="actions"><a class="button" href="${ROOT}work/">${t('seeWork')}</a><a class="button button-quiet" href="#contact">${t('getInTouch')}</a></div>
    </div>
  </section>`;
}

function places(projects) {
  const names = [...new Set(projects.map((p) => pick(p.client)).filter(Boolean))];
  return names.length ? `<section class="places wrap"><h2>${t('places')}</h2><ul>${names.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></section>` : '';
}

function service(group, projects) {
  const shown = projects.slice(0, CARDS_PER_SERVICE);
  const oddLead = shown.length % 2 === 1;
  return `<section class="service" id="${esc(group.id)}" aria-labelledby="${esc(group.id)}-title">
    <div class="service-text">
      <h3 id="${esc(group.id)}-title">${esc(pick(group.title))}</h3>
      <p>${esc(pick(group.summary))}</p>
      <ul>${pick(group.services).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <a class="text-link" href="${groupUrl(group.id)}">${t('seeAll', projects.length)}${arrow}</a>
    </div>
    <div class="service-cards">
      ${shown.map((p, i) => card(p, { wide: oddLead && i === 0, level: 4,
        sizes: oddLead && i === 0 ? '(min-width: 1000px) 62vw, 100vw' : '(min-width: 640px) 32vw, 100vw' })).join('')}
    </div>
  </section>`;
}

function duration(startDate) {
  const start = new Date(startDate);
  const now = new Date();
  // LinkedIn gibi, başlangıç ve içinde bulunulan ay dahil sayılır.
  const total = Math.max(0, (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth() + 1);
  const parts = [[Math.floor(total / 12), t('years')], [total % 12, t('months')]];
  return parts.filter(([n]) => n).map(([n, unit]) => `${n} ${unit}`).join(' ');
}

function experience(info) {
  return `<section class="experience wrap" id="experience" aria-labelledby="experience-title">
    <div class="experience-intro">
      <h2 id="experience-title">${t('experience')}</h2>
      ${pick(info.about).map((p) => `<p>${esc(p)}</p>`).join('')}
    </div>
    <ol class="jobs">${info.experience.map((job) => `<li>
      <div class="job-time">${esc(pick(job.period))}${job.startDate ? `<span>${duration(job.startDate)}</span>` : ''}</div>
      <div><h3>${esc(job.company)}</h3><p class="job-title">${esc(pick(job.title))}</p>
        <ul>${job.details[getLang()].map((d) => `<li>${esc(d)}</li>`).join('')}</ul></div>
    </li>`).join('')}</ol>
  </section>`;
}

export async function renderHome(main, info) {
  const [groups, projects] = await Promise.all([loadGroups(), loadProjects()]);
  const featured = projects.filter((p) => p.featured).slice(0, 5);
  main.innerHTML = `
    <div class="opening">${hero(info)}${showcase(featured)}${places(projects)}</div>
    <div class="services wrap" id="services">
      <h2>${t('servicesTitle')}</h2>
      ${groups.map((g) => [g, projects.filter((p) => p.group === g.id)]).filter(([, list]) => list.length)
        .map(([g, list]) => service(g, list)).join('')}
    </div>
    ${experience(info)}`;
  document.title = `${info.name} | ${pick(info.role)}`;
  mountCards(main);
  return mountShowcase(main.querySelector('.showcase'), featured);
}
