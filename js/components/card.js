import { esc, projectUrl, reducedMotion } from '../dom.js';
import { pick } from '../i18n.js';
import { mediaPath, picture } from '../media.js';

export function card(project, { sizes = '(min-width: 1000px) 33vw, (min-width: 640px) 50vw, 100vw', wide = false, level = 3 } = {}) {
  const meta = [pick(project.client), pick(project.subtitle)].filter(Boolean).map(esc).join(', ');
  return `<article class="card${wide ? ' card-wide' : ''}"${project.preview ? ` data-preview="${esc(mediaPath(project.slug, project.preview))}"` : ''}>
    <div class="card-media">${picture(project.slug, project.cover, { sizes, focus: project.focus })}</div>
    <h${level}><a href="${projectUrl(project.slug)}">${esc(pick(project.title))}</a></h${level}>
    <p>${meta}</p>
  </article>`;
}

// Fareyle üzerine gelince veya klavyeyle odaklanınca kısa önizleme oynar.
export function mountCards(root) {
  if (reducedMotion.matches) return;
  root.querySelectorAll('.card[data-preview]').forEach((element) => {
    let video;
    const start = () => {
      if (!video) {
        video = document.createElement('video');
        Object.assign(video, { muted: true, loop: true, playsInline: true, src: element.dataset.preview });
        video.setAttribute('aria-hidden', 'true');
        video.tabIndex = -1;
        video.style.objectPosition = element.querySelector('img').style.objectPosition;
        video.addEventListener('playing', () => element.classList.add('playing'));
        element.querySelector('.card-media').append(video);
      }
      video.play().catch(() => {});
    };
    const stop = () => { element.classList.remove('playing'); video?.pause(); };
    element.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && start());
    element.addEventListener('pointerleave', stop);
    element.addEventListener('focusin', (event) => event.target.matches(':focus-visible') && start());
    element.addEventListener('focusout', stop);
  });
}
