// Arayüz metinleri ve dil seçimi. İçerik metinleri JSON dosyalarında durur.
const TEXT = {
  tr: {
    skip: 'İçeriğe geç', menu: 'Menü', work: 'Projeler', services: 'Uzmanlık', experience: 'Deneyim', contact: 'İletişim',
    switchLang: 'Switch to English', seeWork: 'Projeleri incele', getInTouch: 'İletişime geç',
    pause: 'Duraklat', play: 'Oynat',
    logos: 'Birlikte çalışılan şirket ve kurumlar',
    places: 'Kurumlar ve mekânlar', servicesTitle: 'Uzmanlık alanları ve projeler',
    seeAll: (n) => `Tüm projeler (${n})`, about: 'Hakkımda', present: (d) => `${d}`,
    contactTitle: 'Bir projeniz mi var?', company: 'RigidPoly Fab', profiles: 'Profiller',
    allWork: 'Tüm projeler', all: 'Tümü', search: 'Proje ara', searchHint: 'Proje, kurum veya araç adı',
    results: (n) => `${n} proje`, none: 'Bu seçimle eşleşen proje yok.', clear: 'Filtreleri temizle',
    client: 'Kurum', type: 'Tür', field: 'Alan', year: 'Yıl', role: 'Rol', tools: 'Yazılım ve araçlar', tech: 'Teknolojiler ve donanım', gallery: 'Galeri',
    external: 'Projenin bağlantısını aç', next: 'Sıradaki proje', original: 'Tam boy aç', close: 'Kapat',
    previousImage: 'Önceki görsel', nextImage: 'Sonraki görsel',
    error: 'İçerik yüklenemedi. Sayfayı yenileyin.', years: 'yıl', months: 'ay', top: 'Yukarı dön',
  },
  en: {
    skip: 'Skip to content', menu: 'Menu', work: 'Projects', services: 'Expertise', experience: 'Experience', contact: 'Contact',
    switchLang: 'Türkçeye geç', seeWork: 'View projects', getInTouch: 'Get in touch',
    pause: 'Pause', play: 'Play',
    logos: 'Companies and institutions worked with',
    places: 'Institutions and venues', servicesTitle: 'Expertise and projects',
    seeAll: (n) => `All projects (${n})`, about: 'About', present: (d) => `${d}`,
    contactTitle: 'Have a project in mind?', company: 'RigidPoly Fab', profiles: 'Profiles',
    allWork: 'All projects', all: 'All', search: 'Search projects', searchHint: 'Project, institution or tool',
    results: (n) => `${n} ${n === 1 ? 'project' : 'projects'}`, none: 'No projects match this selection.', clear: 'Clear filters',
    client: 'Institution', type: 'Type', field: 'Field', year: 'Year', role: 'Role', tools: 'Software and tools', tech: 'Technologies and hardware', gallery: 'Gallery',
    external: 'Open project link', next: 'Next project', original: 'Open full size', close: 'Close',
    previousImage: 'Previous image', nextImage: 'Next image',
    error: 'The content could not be loaded. Please refresh the page.', years: 'yr', months: 'mo', top: 'Back to top',
  },
};

// Sayfanın dilini yalnızca adres belirler: varsayılan İngilizce kökte, Türkçe tr/ altında.
const lang = document.documentElement.lang in TEXT ? document.documentElement.lang : 'en';
export const getLang = () => lang;

export const t = (key, ...args) => {
  const value = TEXT[lang][key];
  return typeof value === 'function' ? value(...args) : value;
};

// JSON alanı düz metin de olabilir, { tr, en } de.
export const pick = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value[lang] ?? value.en : value) ?? '';
