// Bir alanın bütün projeleri raftaki kutular gibi yan yana durur: sırtında adı yazar, üzerine gelince açılır.
import { esc, projectUrl, reducedMotion } from '../dom.js';
import { pick } from '../i18n.js';
import { mediaPath, picture } from '../media.js';

const PER_ROW = 6;

export function spines(projects, level = 4) {
  const rows = Math.ceil(projects.length / PER_ROW);
  const size = Math.ceil(projects.length / rows);
  return Array.from({ length: rows }, (_, r) => projects.slice(r * size, (r + 1) * size)).map((row) => `<div class="spines">
    ${row.map((p) => `<article class="spine"${p.preview ? ` data-preview="${esc(mediaPath(p.slug, p.preview))}"` : ''}>
      <a href="${projectUrl(p.slug)}" data-lead>
        <div class="spine-text"><h${level}>${esc(pick(p.title))}</h${level}><p>${esc(pick(p.client) || pick(p.subtitle))}</p></div>
        <div class="spine-media">${picture(p.slug, p.cover, { sizes: '(min-width: 760px) 60vw, 80vw', focus: p.focus })}</div>
      </a></article>`).join('')}</div>`).join('');
}

export function mountSpines(root) {
  root.querySelectorAll('.spines').forEach((row) => {
    const items = [...row.children];
    const play = (item) => {
      if (reducedMotion.matches || !item.dataset.preview) return;
      let video = item.querySelector('video');
      if (!video) {
        video = document.createElement('video');
        Object.assign(video, { muted: true, loop: true, playsInline: true, src: item.dataset.preview });
        video.style.objectPosition = item.querySelector('img').style.objectPosition;
        video.addEventListener('playing', () => video.classList.add('ready'));
        item.querySelector('.spine-media').append(video);
      }
      video.play().catch(() => {});
    };
    const open = (item) => items.forEach((other) => {
      other.classList.toggle('open', other === item);
      if (other !== item) { const v = other.querySelector('video'); v?.pause(); v?.classList.remove('ready'); }
    });
    // Fare raftan çıkınca bütün projeler yeniden eşitlenir.
    row.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && open(null));
    items.forEach((item) => {
      let timer;
      item.addEventListener('pointerenter', (event) => {
        if (event.pointerType !== 'mouse') return;
        open(item); timer = setTimeout(() => play(item), 250);
      });
      item.addEventListener('pointerleave', () => { clearTimeout(timer); item.querySelector('video')?.pause(); });
      item.addEventListener('focusin', (event) => { if (event.target.matches(':focus-visible')) { open(item); play(item); } });
      // Geniş dokunmatik ekranda ilk dokunuş açar, ikincisi projeye gider.
      let touched = false;
      item.addEventListener('pointerdown', (event) => { touched = event.pointerType === 'touch' && !item.classList.contains('open') && innerWidth > 760; });
      item.addEventListener('click', (event) => { if (touched) { event.preventDefault(); event.stopPropagation(); touched = false; open(item); play(item); } });
    });
  });
}
