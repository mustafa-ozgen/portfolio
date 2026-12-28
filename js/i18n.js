// Arayüz metinleri ve dil seçimi. İçerik metinleri JSON dosyalarında durur.
const TEXT = {
  tr: {
    skip: 'İçeriğe geç', menu: 'Menü', work: 'Projeler', services: 'Hizmetler', experience: 'Deneyim', contact: 'İletişim',
    switchLang: 'Switch to English', seeWork: 'Projeleri incele', getInTouch: 'İletişime geç',
    featured: 'Öne çıkan projeler', viewProject: 'Projeyi incele', pause: 'Duraklat', play: 'Oynat',
    places: 'Kurumlar ve mekânlar', servicesTitle: 'Hizmetler ve projeler',
    seeAll: (n) => `Tüm projeler (${n})`, about: 'Hakkımda', present: (d) => `${d}`,
    contactTitle: 'Bir projeniz mi var?', company: 'RigidPoly Fab', profiles: 'Profiller',
    allWork: 'Tüm projeler', all: 'Tümü', search: 'Proje ara', searchHint: 'Proje, kurum veya araç adı',
    results: (n) => `${n} proje`, none: 'Bu seçimle eşleşen proje yok.', clear: 'Filtreleri temizle',
    client: 'Kurum', type: 'Tür', field: 'Alan', year: 'Yıl', role: 'Rol', tools: 'Kullanılan araçlar', gallery: 'Galeri',
    external: 'Projenin bağlantısını aç', next: 'Sıradaki proje', quality: 'Kalite', original: 'Tam boy aç', close: 'Kapat',
    error: 'İçerik yüklenemedi. Sayfayı yenileyin.', years: 'yıl', months: 'ay', top: 'Yukarı dön',
  },
  en: {
    skip: 'Skip to content', menu: 'Menu', work: 'Projects', services: 'Services', experience: 'Experience', contact: 'Contact',
    switchLang: 'Türkçeye geç', seeWork: 'View projects', getInTouch: 'Get in touch',
    featured: 'Featured projects', viewProject: 'View project', pause: 'Pause', play: 'Play',
    places: 'Institutions and venues', servicesTitle: 'Services and projects',
    seeAll: (n) => `All projects (${n})`, about: 'About', present: (d) => `${d}`,
    contactTitle: 'Have a project in mind?', company: 'RigidPoly Fab', profiles: 'Profiles',
    allWork: 'All projects', all: 'All', search: 'Search projects', searchHint: 'Project, institution or tool',
    results: (n) => `${n} ${n === 1 ? 'project' : 'projects'}`, none: 'No projects match this selection.', clear: 'Clear filters',
    client: 'Institution', type: 'Type', field: 'Field', year: 'Year', role: 'Role', tools: 'Tools used', gallery: 'Gallery',
    external: 'Open project link', next: 'Next project', quality: 'Quality', original: 'Open full size', close: 'Close',
    error: 'The content could not be loaded. Please refresh the page.', years: 'yr', months: 'mo', top: 'Back to top',
  },
};

// Sayfanın dilini adresi belirler: İngilizce kökte, Türkçe tr/ altında.
const lang = document.documentElement.lang in TEXT ? document.documentElement.lang : 'en';
export const getLang = () => lang;

export function rememberLang(next) {
  try { localStorage.setItem('lang', next); } catch { /* depolama kapalı olabilir */ }
}

// Ziyaretçi başka dildeki sayfaya gitmeliyse o dili döndürür.
export function wantedLang(page) {
  const asked = new URLSearchParams(location.search).get('lang');
  if (asked in TEXT) return asked;
  if (page !== 'home' || lang !== 'en') return lang;
  try {
    const saved = localStorage.getItem('lang');
    if (saved in TEXT) return saved;
  } catch { /* yok say */ }
  return navigator.language?.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export const t = (key, ...args) => {
  const value = TEXT[lang][key];
  return typeof value === 'function' ? value(...args) : value;
};

// JSON alanı düz metin de olabilir, { tr, en } de.
export const pick = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value[lang] ?? value.en : value) ?? '';
