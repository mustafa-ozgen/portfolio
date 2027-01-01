import { ROOT, arrow, esc, groupUrl, projectUrl } from '../dom.js';
import { mountSpines, spines } from '../components/spines.js';
import { pick, t } from '../i18n.js';
import { loadGroups, loadProject, loadProjects, loadTools } from '../store.js';
import { galleryRows, loopVideo, mediaPath, mountPlayer, picture, playInView, videoPlayer } from '../media.js';

const COVER = /^(cover|kapak|thumbnail)\./i;

function facts(project, group) {
  const rows = [
    [t('client'), esc(pick(project.client))],
    [t('type'), esc(pick(project.subtitle))],
    [t('field'), group && `<a href="${groupUrl(group.id)}">${esc(pick(group.title))}</a>`],
    [t('role'), esc(pick(project.role))],
    [t('year'), esc(project.year)],
  ].filter(([, value]) => value);
  return `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

// Program adı, logosu ve tanımı bütün projelerde aynıdır: resources/tools.json.
function toolList(project, catalog) {
  const tools = (project.tools ?? []).map((key) => catalog[key]);
  const tech = project.tech ?? [];
  const icon = (tool) => (tool.icon
    ? `<img src="${ROOT}resources/tools/${esc(tool.icon)}" width="32" height="32" alt="" loading="lazy">`
    : `<i aria-hidden="true">${esc(tool.name[0])}</i>`);
  return (tools.length ? `<h2>${t('tools')}</h2><ul class="tools">${tools.map((tool) => `<li>${icon(tool)}<strong>${esc(tool.name)}</strong><span>${esc(pick(tool.about))}</span></li>`).join('')}</ul>` : '')
    + (tech.length ? `<h2>${t('tech')}</h2><ul class="tech">${tech.map((item) => `<li>${esc(pick(item))}</li>`).join('')}</ul>` : '');
}

// Yalnızca görseller büyütülür; GIF'ler yerinde oynar.
function zoomable(slug, item, name, inner) {
  const big = item.files[item.files.length - 1];
  return `<a class="zoom" href="${esc(mediaPath(slug, big.file))}" aria-label="${t('original')}: ${esc(name)}">${inner}</a>`;
}

function figure(slug, { item, ratio }, project) {
  const caption = pick(project.captions?.[item.src]);
  const name = caption || pick(project.title);
  const { w } = item.files[item.files.length - 1];
  let body;
  if (item.type === 'video') body = videoPlayer(slug, item, name);
  else if (item.type === 'loop') body = loopVideo(slug, item, name);
  else body = zoomable(slug, item, name, picture(slug, item.files, { alt: name, sizes: '(min-width: 760px) 60vw, 100vw' }));
  return `<figure data-type="${item.type}" data-src="${esc(item.src)}" style="--ratio:${ratio.toFixed(4)};--native:${w}px">
    <div class="frame">${body}</div>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
}

// Öncelik: video, sonra seçilen kapak, sonra ilk görsel, en son GIF.
function chooseLead(items) {
  return items.find((i) => i.type === 'video')
    ?? items.find((i) => i.type === 'image' && COVER.test(i.src))
    ?? items.find((i) => i.type === 'image') ?? items[0];
}

// Büyük görünüm: oklar, klavye okları veya kaydırma ile gezilir; görsele tıklayınca ya da Esc ile kapanır.
function mountZoom(main) {
  const dialog = main.querySelector('dialog');
  const view = dialog.querySelector('.lightbox-view');
  const image = view.querySelector('img');
  const links = [...main.querySelectorAll('.zoom')];
  let index = 0;
  let startX = null;
  let swiped = false;

  const at = (i) => links[(i + links.length) % links.length];
  const show = (i) => {
    index = (i + links.length) % links.length;
    image.src = links[index].href;
    image.alt = links[index].querySelector('img').alt;
    // Komşular önceden iner, geçişte boş ekran görünmez.
    [at(index + 1), at(index - 1)].forEach((link) => { new Image().src = link.href; });
  };
  const step = (by) => links.length > 1 && show(index + by);

  links.forEach((link, i) => link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    show(i);
    dialog.showModal();
  }));
  dialog.querySelectorAll('[data-step]').forEach((button) => {
    button.hidden = links.length < 2;
    button.addEventListener('click', () => step(Number(button.dataset.step)));
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') step(1);
    if (event.key === 'ArrowLeft') step(-1);
  });
  view.addEventListener('pointerdown', (event) => { startX = event.isPrimary ? event.clientX : null; swiped = false; });
  view.addEventListener('pointerup', (event) => {
    if (startX === null) return;
    const moved = event.clientX - startX;
    startX = null;
    if (Math.abs(moved) < 40) return;
    swiped = true;
    step(moved < 0 ? 1 : -1);
  });
  view.addEventListener('pointercancel', () => { startX = null; });
  view.addEventListener('click', () => {
    if (!swiped) dialog.close();
    swiped = false;
  });
}

export async function renderProject(main) {
  const { slug } = document.documentElement.dataset;
  const [[project, media], projects, groups, catalog] = await Promise.all([loadProject(slug), loadProjects(), loadGroups(), loadTools()]);
  const index = projects.findIndex((p) => p.slug === slug);
  const next = projects[(index + 1) % projects.length];
  const group = groups.find((g) => project.category in g.categories);
  const title = pick(project.title);
  const siblings = projects.filter((p) => p.group === group?.id && p.slug !== slug);

  const lead = chooseLead(media.items);
  const rest = media.items.filter((i) => i !== lead && !(i.type === 'image' && COVER.test(i.src)));
  const cover = media.items.find((i) => i.type === 'image' && COVER.test(i.src));
  const poster = cover?.files.find((f) => f.w >= 1280)?.file;

  main.innerHTML = `<article class="project">
    <header class="project-top"><div class="wrap">
      <h1>${esc(title)}</h1>
      <div class="project-lead">${lead.type === 'video' ? videoPlayer(slug, lead, title, poster)
        : lead.type === 'loop' ? loopVideo(slug, lead, title)
          : zoomable(slug, lead, title, picture(slug, lead.files, { alt: title, eager: true, focus: project.focus }))}</div>
      ${facts(project, group)}
    </div></header>
    <div class="wrap project-body">
      <div class="project-text">
        ${pick(project.summary).split('\n\n').filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('')}
        ${project.link ? `<a class="button" href="${esc(project.link)}" target="_blank" rel="noopener noreferrer">${t('external')}</a>` : ''}
      </div>
      <div class="project-side">${toolList(project, catalog)}</div>
    </div>
    ${rest.length ? `<section class="wrap gallery" aria-label="${t('gallery')}">${galleryRows(rest).map((row) => `<div class="row" style="--sum:${row.reduce((sum, cell) => sum + cell.ratio, 0).toFixed(4)}">${row.map((cell) => figure(slug, cell, project)).join('')}</div>`).join('')}</section>` : ''}
    ${siblings.length ? `<section class="wrap more"><h2>${esc(pick(group.title))}</h2>${spines(siblings, 3)}</section>` : ''}
    ${next && next.slug !== slug ? `<a class="next" href="${projectUrl(next.slug)}"><div class="wrap">
      <div><span>${t('next')}</span><strong>${esc(pick(next.title))}${arrow}</strong></div>
      ${picture(next.slug, next.cover, { sizes: '400px', focus: next.focus })}</div></a>` : ''}
    <dialog class="lightbox" aria-label="${t('gallery')}">
      <button class="lightbox-view" type="button" aria-label="${t('close')}" autofocus><img alt="" draggable="false"></button>
      <button class="lightbox-step" type="button" data-step="-1" aria-label="${t('previousImage')}">${arrow}</button>
      <button class="lightbox-step" type="button" data-step="1" aria-label="${t('nextImage')}">${arrow}</button>
    </dialog>
  </article>`;

  if (lead.type === 'video') mountPlayer(main.querySelector('.project-lead .player'), slug, lead);
  main.querySelectorAll('.gallery figure[data-type="video"]').forEach((element) => {
    mountPlayer(element.querySelector('.player'), slug, rest.find((i) => i.src === element.dataset.src));
  });
  playInView(main);
  mountSpines(main);
  mountZoom(main);
}
