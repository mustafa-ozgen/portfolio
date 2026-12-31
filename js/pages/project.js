import { arrow, esc, groupUrl, projectUrl, reducedMotion } from '../dom.js';
import { mountSpines, spines } from '../components/spines.js';
import { pick, t } from '../i18n.js';
import { loadGroups, loadProject, loadProjects } from '../store.js';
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

// İsteğe bağlı teknik sayılar: project.json içinde "specs". Boşsa görünmez.
function specs(project) {
  const list = project.specs ?? [];
  return list.length ? `<ul class="specs">${list.map((s) => `<li><strong>${esc(pick(s.value))}</strong><span>${esc(pick(s.label))}</span></li>`).join('')}</ul>` : '';
}

function zoomable(slug, item, name, inner) {
  const big = item.files[item.files.length - 1];
  return `<a class="zoom" data-type="${item.type}" href="${esc(mediaPath(slug, big.file))}" aria-label="${t('original')}: ${esc(name)}">${inner}</a>`;
}

function figure(slug, { item, ratio }, project) {
  const caption = pick(project.captions?.[item.src]);
  const name = caption || pick(project.title);
  const { w } = item.files[item.files.length - 1];
  let body;
  if (item.type === 'video') body = videoPlayer(slug, item, name);
  else if (item.type === 'loop') body = zoomable(slug, item, name, loopVideo(slug, item, name));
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

function mountZoom(main) {
  const dialog = main.querySelector('dialog');
  main.querySelectorAll('.zoom').forEach((link) => link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const loop = link.dataset.type === 'loop';
    const view = document.createElement(loop ? 'video' : 'img');
    if (loop) Object.assign(view, { muted: true, loop: true, playsInline: true, controls: true, autoplay: !reducedMotion.matches });
    else view.alt = link.querySelector('img').alt;
    view.src = link.href;
    dialog.querySelector('.lightbox-view').replaceChildren(view);
    dialog.showModal();
  }));
  dialog.addEventListener('click', (event) => event.target.tagName !== 'VIDEO' && dialog.close());
  dialog.addEventListener('close', () => dialog.querySelector('.lightbox-view').replaceChildren());
}

export async function renderProject(main) {
  const { slug } = document.documentElement.dataset;
  const [[project, media], projects, groups] = await Promise.all([loadProject(slug), loadProjects(), loadGroups()]);
  const index = projects.findIndex((p) => p.slug === slug);
  const next = projects[(index + 1) % projects.length];
  const group = groups.find((g) => project.category in g.categories);
  const title = pick(project.title);
  const siblings = projects.filter((p) => p.group === group?.id && p.slug !== slug);

  const lead = chooseLead(media.items);
  const rest = media.items.filter((i) => i !== lead && !(i.type === 'image' && COVER.test(i.src)));
  const cover = media.items.find((i) => i.type === 'image' && COVER.test(i.src));
  const poster = cover?.files.find((f) => f.w >= 1280)?.file;
  const tools = project.tools ?? [];

  main.innerHTML = `<article class="project">
    <header class="project-top"><div class="wrap">
      <h1>${esc(title)}</h1>
      <div class="project-lead">${lead.type === 'video' ? videoPlayer(slug, lead, title, poster)
        : zoomable(slug, lead, title, lead.type === 'loop' ? loopVideo(slug, lead, title)
          : picture(slug, lead.files, { alt: title, eager: true, focus: project.focus }))}</div>
      ${facts(project, group)}
    </div></header>
    <div class="wrap project-body">
      <div class="project-side">${specs(project)}</div>
      <div class="project-text">
        ${pick(project.summary).split('\n\n').filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('')}
        ${project.link ? `<a class="button" href="${esc(project.link)}" target="_blank" rel="noopener noreferrer">${t('external')}</a>` : ''}
        ${tools.length ? `<h2>${t('tools')}</h2><ul class="tools">${tools.map((tool) => `<li><strong>${esc(pick(tool.name))}</strong>${tool.use ? `<span>${esc(pick(tool.use))}</span>` : ''}</li>`).join('')}</ul>` : ''}
      </div>
    </div>
    ${rest.length ? `<section class="wrap gallery" aria-label="${t('gallery')}">${galleryRows(rest).map((row) => `<div class="row">${row.map((cell) => figure(slug, cell, project)).join('')}</div>`).join('')}</section>` : ''}
    ${siblings.length ? `<section class="wrap more"><h2>${esc(pick(group.title))}</h2>${spines(siblings, 3)}</section>` : ''}
    ${next && next.slug !== slug ? `<a class="next" href="${projectUrl(next.slug)}"><div class="wrap">
      <div><span>${t('next')}</span><strong>${esc(pick(next.title))}${arrow}</strong></div>
      ${picture(next.slug, next.cover, { sizes: '400px', focus: next.focus })}</div></a>` : ''}
    <dialog class="lightbox" aria-label="${t('gallery')}"><button type="button">${t('close')}</button><div class="lightbox-view"></div></dialog>
  </article>`;

  if (lead.type === 'video') mountPlayer(main.querySelector('.project-lead .player'), slug, lead);
  main.querySelectorAll('.gallery figure[data-type="video"]').forEach((element) => {
    mountPlayer(element.querySelector('.player'), slug, rest.find((i) => i.src === element.dataset.src));
  });
  playInView(main);
  mountSpines(main);
  mountZoom(main);
}
