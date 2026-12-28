// Giriş noktası: sayfa türünü <html data-page> belirler.
import { renderFooter } from './components/footer.js';
import { renderHeader } from './components/header.js';
import { getLang, setLang, t } from './i18n.js';
import { renderHome } from './pages/home.js';
import { renderProject } from './pages/project.js';
import { renderWork } from './pages/work.js';
import { loadInfo } from './store.js';

const PAGES = { home: renderHome, work: renderWork, project: renderProject };
const page = document.documentElement.dataset.page;
const main = document.getElementById('main');
let cleanup;

async function render() {
  cleanup?.();
  cleanup = undefined;
  try {
    const info = await loadInfo();
    renderHeader(document.getElementById('site-header'), info, page);
    renderFooter(document.getElementById('site-footer'), info);
    cleanup = await PAGES[page](main, info);
    document.documentElement.classList.add('rendered');
  } catch (error) {
    console.error(error);
    main.insertAdjacentHTML('afterbegin', `<p class="wrap load-error" role="alert">${t('error')}</p>`);
  }
}

document.getElementById('site-header').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-lang]');
  if (!button) return;
  const { scrollY } = window;
  setLang(button.dataset.lang);
  await render();
  scrollTo({ top: scrollY, behavior: 'instant' });
  document.querySelector('.lang')?.focus({ preventScroll: true });
});

setLang(getLang());
await render();
// İçerik sonradan oluştuğu için #services gibi bağlantılara burada gidilir.
if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
