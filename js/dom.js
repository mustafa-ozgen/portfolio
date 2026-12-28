const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

export const ROOT = document.documentElement.dataset.root || './';           // site kökü: medya, JSON
export const HOME = document.documentElement.dataset.home || './';           // bu dilin ana sayfası
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
export const projectUrl = (slug) => `${HOME}work/${slug}/`;
export const groupUrl = (id) => `${HOME}work/?service=${id}`;

export const arrow = '<svg class="arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
