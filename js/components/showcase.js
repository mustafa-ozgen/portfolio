// Ana sayfa vitrini: öne çıkan projeler arasında geçiş yapan sahne.
import { arrow, esc, projectUrl, reducedMotion } from '../dom.js';
import { pick, t } from '../i18n.js';
import { mediaPath, picture } from '../media.js';

const SECONDS = 7;

export function showcase(projects) {
  return `<section class="showcase wrap" aria-label="${t('featured')}">
    <div class="stage">
      ${projects.map((p, i) => `<a class="slide" href="${projectUrl(p.slug)}" ${i ? 'hidden' : ''} tabindex="-1" aria-hidden="true">
        ${picture(p.slug, p.cover, { sizes: '(min-width: 1000px) 68vw, 100vw', eager: i === 0, focus: p.focus })}</a>`).join('')}
      <button class="stage-toggle" type="button"></button>
    </div>
    <ol class="stage-list">
      ${projects.map((p) => `<li><a href="${projectUrl(p.slug)}">
        <strong>${esc(pick(p.title))}</strong><span>${esc(pick(p.client) || pick(p.subtitle))}</span>${arrow}</a></li>`).join('')}
    </ol>
  </section>`;
}

export function mountShowcase(root, projects) {
  const slides = [...root.querySelectorAll('.slide')];
  const items = [...root.querySelectorAll('.stage-list li')];
  const toggle = root.querySelector('.stage-toggle');
  if (!slides.length) return () => {};
  let current = -1;
  let timer;
  let playing = !reducedMotion.matches;
  let visible = true;

  const videoOf = (index) => slides[index]?.querySelector('video');

  function schedule() {
    clearTimeout(timer);
    root.classList.toggle('running', playing && visible);
    if (playing && visible) {
      videoOf(current)?.play().catch(() => {});
      timer = setTimeout(() => show((current + 1) % slides.length), SECONDS * 1000);
    } else videoOf(current)?.pause();
  }

  function show(index) {
    if (index !== current) {
      videoOf(current)?.pause();
      slides.forEach((slide, i) => { slide.hidden = i !== index; });
      slides[index].classList.toggle('entering', current !== -1);
      items.forEach((item, i) => item.classList.toggle('active', i === index));
      current = index;
      const project = projects[index];
      if (playing && project.preview && !videoOf(index)) {
        const video = document.createElement('video');
        Object.assign(video, { muted: true, loop: true, playsInline: true, src: mediaPath(project.slug, project.preview) });
        video.style.objectPosition = project.focus;
        video.addEventListener('playing', () => video.classList.add('ready'), { once: true });
        slides[index].append(video);
      }
    }
    schedule();
  }

  const label = () => {
    toggle.setAttribute('aria-label', t(playing ? 'pause' : 'play'));
    toggle.innerHTML = playing
      ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3h3v10H4zM9 3h3v10H9z"/></svg>'
      : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z"/></svg>';
  };
  toggle.addEventListener('click', () => {
    playing = !playing;
    label();
    const index = current;
    if (playing) current = -1;
    show(index);
  });
  items.forEach((item, i) => {
    item.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && show(i));
    item.addEventListener('focusin', () => show(i));
  });
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); });
  observer.observe(root);
  root.style.setProperty('--slide-time', `${SECONDS}s`);
  label();
  show(0);
  return () => { clearTimeout(timer); observer.disconnect(); };
}
