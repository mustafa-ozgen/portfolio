// Görsel ve video işaretlemesi. Dosya listelerini tools/portfolio.py üretir.
import { ROOT, esc, reducedMotion } from './dom.js';
import { t } from './i18n.js';

export const mediaPath = (slug, file) => `${ROOT}projects/${slug}/media/${file}`;
const largest = (files) => files.reduce((a, b) => (b.w > a.w ? b : a));

export function picture(slug, files, { alt = '', sizes = '100vw', eager = false, focus = '' } = {}) {
  const big = largest(files);
  const fallback = files.find((f) => f.w >= 1280) ?? big;
  const srcset = files.map((f) => `${esc(mediaPath(slug, f.file))} ${f.w}w`).join(', ');
  return `<img src="${esc(mediaPath(slug, fallback.file))}" srcset="${srcset}" sizes="${sizes}"
    width="${big.w}" height="${big.h}" alt="${esc(alt)}" decoding="async"
    ${focus ? `style="object-position:${esc(focus)}"` : ''} ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>`;
}

const shortSide = (f) => Math.min(f.w, f.h);
const label = (f) => (shortSide(f) >= 2160 ? '4K' : shortSide(f) >= 1440 ? '2K' : `${shortSide(f)}p`);

// Ekrandaki alana yeten en küçük sürüm; kullanıcı isterse menüden değiştirir.
function bestFit(files, width) {
  const needed = width * Math.min(devicePixelRatio || 1, 2);
  return files.find((f) => f.w >= needed) ?? files[files.length - 1];
}

export function videoPlayer(slug, item, title, poster = item.poster.file) {
  const options = item.files.length > 1
    ? `<label class="quality">${t('quality')}
        <select>${item.files.map((f, i) => `<option value="${i}">${label(f)}</option>`).join('')}</select></label>`
    : '';
  const { w, h } = item.files[0];
  return `<div class="player" style="--ratio:${w / h}">
    <video controls playsinline preload="none" width="${w}" height="${h}" aria-label="${esc(title)}"
      poster="${esc(mediaPath(slug, poster))}"></video>${options}</div>`;
}

export function mountPlayer(element, slug, item) {
  const video = element.querySelector('video');
  const select = element.querySelector('select');
  const start = bestFit(item.files, element.clientWidth || innerWidth);
  video.src = mediaPath(slug, start.file);
  if (!select) return;
  select.value = item.files.indexOf(start);
  select.addEventListener('change', () => {
    const { currentTime, paused } = video;
    video.src = mediaPath(slug, item.files[select.value].file);
    video.addEventListener('loadedmetadata', () => {
      video.currentTime = currentTime;
      if (!paused) video.play().catch(() => {});
    }, { once: true });
    video.load();
  });
}

export function loopVideo(slug, item, title) {
  const file = largest(item.files);
  return `<video class="loop" muted loop playsinline preload="none" width="${file.w}" height="${file.h}"
    ${reducedMotion.matches ? 'controls' : ''} aria-label="${esc(title)}"
    poster="${esc(mediaPath(slug, item.poster.file))}" src="${esc(mediaPath(slug, file.file))}"></video>`;
}

// Döngüler yalnızca ekrandayken oynar.
export function playInView(root) {
  if (reducedMotion.matches) return;
  const observer = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    if (isIntersecting) target.play().catch(() => {});
    else target.pause();
  }), { threshold: 0.25 });
  root.querySelectorAll('video.loop').forEach((video) => observer.observe(video));
}

// Galeri satırları: her satır aynı yükseklikte biter, oranlar esnetilmeden korunur.
// Yalnızca aşırı dar veya geniş medya sınıra kadar kırpılır; tamamı büyütünce görünür.
const RATIO_LIMITS = { image: [0.75, 2.2], loop: [0.75, 2.2], video: [0.5625, 2.4] };
const ROW_TARGET = 2.75;

export function galleryRows(items) {
  const rows = [];
  let row = [];
  let sum = 0;
  const close = () => { rows.push(row); row = []; sum = 0; };
  for (const item of items) {
    const { w, h } = item.files[0];
    const [min, max] = RATIO_LIMITS[item.type];
    const ratio = Math.min(Math.max(w / h, min), max);
    // Medyayı eklemek satırı hedeften daha çok uzaklaştırıyorsa yeni satıra geç.
    if (row.length && Math.abs(sum + ratio - ROW_TARGET) > Math.abs(sum - ROW_TARGET)) close();
    row.push({ item, ratio });
    sum += ratio;
    if (sum >= ROW_TARGET) close();
  }
  if (row.length) {
    const previous = rows[rows.length - 1];
    // Son satırda tek başına kalan dar medyayı önceki satıra al.
    if (previous && sum < 1.4 && previous.length < 4) previous.push(...row);
    else rows.push(row);
  }
  return rows;
}
