import { ROOT, esc } from '../dom.js';
import { getLang, t } from '../i18n.js';

export function renderHeader(element, info, page) {
  const links = [
    [`${ROOT}work/`, t('work'), page !== 'home'],
    [`${ROOT}#services`, t('services')],
    [`${ROOT}#experience`, t('experience')],
    ['#contact', t('contact')],
  ];
  const next = getLang() === 'tr' ? 'en' : 'tr';
  element.classList.remove('open');
  element.innerHTML = `
    <a class="skip" href="#main">${t('skip')}</a>
    <div class="wrap header-row">
      <a class="brand" href="${ROOT}">${esc(info.name)}</a>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav">${t('menu')}</button>
      <nav id="site-nav" aria-label="${t('menu')}">
        ${links.map(([href, text, current]) => `<a href="${href}"${current ? ' aria-current="true"' : ''}>${text}</a>`).join('')}
        <button class="lang" type="button" data-lang="${next}" lang="${next}" aria-label="${t('switchLang')}">${next.toUpperCase()}</button>
      </nav>
    </div>`;
  const toggle = element.querySelector('.menu-toggle');
  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', open);
    element.classList.toggle('open', open);
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  element.querySelectorAll('nav a').forEach((link) => link.addEventListener('click', () => setOpen(false)));
  element.onkeydown = (event) => {
    if (event.key === 'Escape' && element.classList.contains('open')) { setOpen(false); toggle.focus(); }
  };
}
