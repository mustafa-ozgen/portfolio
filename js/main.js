// Giriş noktası: sayfa türünü <html data-page> belirler.
import { renderFooter } from './components/footer.js';
import { renderHeader } from './components/header.js';
import { getLang, t } from './i18n.js';
import { renderHome } from './pages/home.js';
import { renderProject } from './pages/project.js';
import { renderWork } from './pages/work.js';
import { loadInfo } from './store.js';

const PAGES = { home: renderHome, work: renderWork, project: renderProject };
const { page, alt } = document.documentElement.dataset;
const header = document.getElementById('site-header');
const main = document.getElementById('main');

// Aynı sayfanın diğer dildeki adresi; filtre ve bölüm korunur.
function otherLanguage() {
  const url = new URL(alt, location.href);
  url.search = location.search;
  url.searchParams.delete('lang');
  url.hash = location.hash;
  return url.href;
}

async function render() {
  try {
    const info = await loadInfo();
    renderHeader(header, info, page);
    renderFooter(document.getElementById('site-footer'), info);
    await window.pageShown; // sayfa geçişi sürerken içeriği değiştirmek geçişi iptal eder
    await PAGES[page](main, info);
    document.documentElement.classList.add('rendered');
  } catch (error) {
    console.error(error);
    main.insertAdjacentHTML('afterbegin', `<p class="wrap load-error" role="alert">${t('error')}</p>`);
  }
  // İçerik sonradan oluştuğu için #services gibi bağlantılara burada gidilir.
  if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
}

// Tıklanan görsel, açılan proje sayfasının ana görseline dönüşür.
main.addEventListener('click', (event) => {
  let source = event.target.closest('[data-lead]');
  if (event.target.closest('[data-lead-for]')) source = main.querySelector('.tile.active');
  if (!source || event.defaultPrevented) return;
  (source.querySelector('.spine-media') ?? source).style.viewTransitionName = 'lead';
});
addEventListener('pageshow', (event) => {
  if (event.persisted) main.querySelectorAll('[style*="view-transition-name"]').forEach((el) => { el.style.viewTransitionName = ''; });
});

header.addEventListener('click', (event) => {
  const link = event.target.closest('.lang');
  if (link) link.href = otherLanguage();
});

// Eski ?lang=tr bağlantıları kendi adresine gider.
const asked = new URLSearchParams(location.search).get('lang');
if (['tr', 'en'].includes(asked) && asked !== getLang()) location.replace(otherLanguage());
else render();
