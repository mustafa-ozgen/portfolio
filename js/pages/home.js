import { arrow, esc, groupUrl, HOME, ROOT } from '../dom.js';
import { getLang, pick, t } from '../i18n.js';
import { loadGroups, loadProjects, loadTools } from '../store.js';
import { mountSpines, spines } from '../components/spines.js';
import { toolIcon } from '../components/tools.js';
import { mountWall, wall } from '../components/wall.js';

function hero(info) {
  return `<section class="hero wrap">
    <h1>${esc(pick(info.headline))}</h1>
    <div class="hero-side">
      <p>${esc(pick(info.intro))}</p>
      <div class="actions"><a class="button" href="${HOME}work/">${t('seeWork')}</a><a class="button button-quiet" href="#contact">${t('getInTouch')}</a></div>
    </div>
  </section>`;
}

function places(projects) {
  const names = [...new Set(projects.map((p) => pick(p.client)).filter(Boolean))];
  return names.length ? `<section class="places wrap"><h2>${t('places')}</h2><ul>${names.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></section>` : '';
}

function service(group, projects) {
  return `<section class="service" id="${esc(group.id)}" aria-labelledby="${esc(group.id)}-title">
    <div class="service-text wrap">
      <h3 id="${esc(group.id)}-title">${esc(pick(group.title))}</h3>
      <div><p>${esc(pick(group.summary))}</p>
        <a class="text-link" href="${groupUrl(group.id)}">${t('seeAll', projects.length)}${arrow}</a></div>
      <ul>${pick(group.services).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    </div>
    <div class="wrap">${spines(projects)}</div>
  </section>`;
}

function duration(startDate, endDate) {
  // Ay metinden okunur; Date ile okumak ziyaretçinin saat dilimine göre ayı kaydırabilir.
  const month = (date) => { const [y, m] = date.split('-').map(Number); return y * 12 + m; };
  const now = new Date();
  const end = endDate ? month(endDate) : now.getFullYear() * 12 + now.getMonth() + 1;
  // LinkedIn gibi, başlangıç ve bitiş (sürüyorsa içinde bulunulan) ayı dahil sayılır.
  const total = Math.max(0, end - month(startDate) + 1);
  const parts = [[Math.floor(total / 12), t('years')], [total % 12, t('months')]];
  return parts.filter(([n]) => n).map(([n, unit]) => `${n} ${unit}`).join(' ');
}

// Gruplar ve sıra resources/info.json içindeki toolGroups listesinden gelir.
function toolbox(info, catalog) {
  const item = (tool) => `<li>${toolIcon(tool)}<span>${esc(tool.name)}</span></li>`;
  return `<h2 class="toolbox-title" id="tools-title">${t('tools')}</h2>
    <div class="toolbox" role="group" aria-labelledby="tools-title">${info.toolGroups.map((group) => `<div class="tool-group">
      <h3>${esc(pick(group.title))}</h3><ul>${group.tools.map((key) => item(catalog[key])).join('')}</ul></div>`).join('')}</div>`;
}

function experience(info, catalog) {
  return `<section class="experience wrap" id="experience" aria-labelledby="experience-title">
    <div class="experience-intro">
      <h2 id="experience-title">${t('experience')}</h2>
      ${pick(info.about).map((p) => `<p>${esc(p)}</p>`).join('')}
    </div>
    <ol class="jobs">${info.experience.map((job) => `<li>
      <div class="job-time">${esc(pick(job.period))}${job.startDate ? `<span>${duration(job.startDate, job.endDate)}</span>` : ''}</div>
      <div><h3>${esc(job.company)}</h3><p class="job-title">${esc(pick(job.title))}</p>
        <ul>${job.details[getLang()].map((d) => `<li>${esc(d)}</li>`).join('')}</ul></div>
    </li>`).join('')}</ol>
    ${toolbox(info, catalog)}
  </section>`;
}

// Deneyimdeki şirketler ve projelerdeki kurumlar; logosu olmayanın adı yazılır.
// info.json içindeki logos listesinde olup bunlarda geçmeyenler sona eklenir, değeri null olan şeritte görünmez.
// Kesintisiz akış için liste iki kez basılır, ikincisi ekran okuyucudan gizlidir.
function logos(info, projects) {
  const names = new Map([...info.experience.map((job) => job.company), ...projects.map((p) => p.client), ...Object.keys(info.logos)]
    .filter(Boolean).map((name) => [name.en ?? name, pick(name)]));
  const items = [...names].filter(([key]) => info.logos[key] !== null).map(([key, name]) => {
    const logo = info.logos[key];
    return `<li>${logo ? `<img src="${ROOT}resources/logos/${esc(logo.file)}" width="${logo.w}" height="${logo.h}" alt="${esc(name)}">` : esc(name)}</li>`;
  }).join('');
  return `<section class="logos" aria-label="${t('logos')}"><ul>${items}</ul><ul aria-hidden="true">${items}</ul></section>`;
}

export async function renderHome(main, info) {
  const [groups, projects, catalog] = await Promise.all([loadGroups(), loadProjects(), loadTools()]);
  main.innerHTML = `
    <div class="opening">${wall(projects, groups)}${hero(info)}${places(projects)}</div>
    <div class="services" id="services">
      <h2 class="wrap">${t('servicesTitle')}</h2>
      ${groups.map((g) => [g, projects.filter((p) => p.group === g.id)]).filter(([, list]) => list.length)
        .map(([g, list]) => service(g, list)).join('')}
    </div>
    ${experience(info, catalog)}
    ${logos(info, projects)}`;
  mountSpines(main);
  mountWall(main.querySelector('.wall-section'), projects);
}
