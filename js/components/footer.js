import { esc } from '../dom.js';
import { ICONS } from '../icons.js';
import { pick, t } from '../i18n.js';

const linkList = (links) => `<ul class="link-list">${links.map((link) => `
  <li><a href="${esc(link.url)}"${link.url.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : ''}>
    ${ICONS[link.icon] ?? ICONS.globe}${esc(link.name)}</a></li>`).join('')}</ul>`;

export function renderFooter(element, info) {
  const { business, social, company } = info.contact;
  element.innerHTML = `
    <section class="wrap contact" id="contact" aria-labelledby="contact-title">
      <div class="contact-main">
        <h2 id="contact-title">${t('contactTitle')}</h2>
        <p>${esc(pick(business.titles))}</p>
        <a class="contact-mail" href="mailto:${esc(business.email)}">${esc(business.email)}</a>
      </div>
      <div><h3>${t('profiles')}</h3>${linkList(social.links)}</div>
      <div><h3>${t('company')}</h3>${linkList(company.links)}</div>
    </section>
    <div class="wrap footer-end"><span>© ${Math.max(2027, new Date().getFullYear())} ${esc(info.name)}</span><a href="#">${t('top')}</a></div>`;
}
