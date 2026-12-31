# Portfolyo: çalışma kuralları

Mustafa Özgen'in iki dilli (TR/EN) portfolyosu. GitHub Pages üzerinde `/portfolio/` altında yayınlanan statik site. Kullanımı README.md anlatır; bu dosya kod ve tasarım kurallarıdır. Kullanıcıyla Türkçe konuş.

## Amaç

Multidisipliner çalışan birinin uzmanlık alanlarını ve projelerini kurumsal müşterilere yüksek kalitede göstermek. İşler öne çıkar, arayüz geri durur. Proje ve kategori sayısı artacak: hiçbir şeyi sabit proje listesine göre yazma.

## Yapı

```
index.html, work/, tr/           ÜRETİLİR (tools/page.template.html, tools/pages.py)
llms.txt, sitemap.xml            ÜRETİLİR
css/base.css                     Renk ve yazı değişkenleri, temel öğeler
css/layout.css home.css work.css project.css
js/main.js                       Giriş; sayfayı <html data-page> seçer
js/pages/                        home, work, project
js/components/                   header, footer, card, wall (proje duvarı), spines (raf)
js/media.js                      Görsel, oynatıcı, galeri satırları
js/i18n.js                       Arayüz metinleri ve dil seçimi
resources/info.json              Kişisel metin, deneyim, iletişim
resources/categories.json        Uzmanlık alanları ve alt kategoriler
resources/projects.json          ÜRETİLİR
projects/<proje>/project.json    Proje metni ve ayarları
projects/<proje>/source/         Ham medya, git dışında
projects/<proje>/media/          ÜRETİLİR, git içinde
tools/portfolio.py, media.py     new, build, check, serve
tools/pages.py                   HTML, sitemap ve llms.txt üretimi
```

- "ÜRETİLİR" yazan dosyaları ve `sitemap.xml`'i elle düzenleme; kaynağını değiştirip `python tools/portfolio.py build` çalıştır.
- Framework, paket yöneticisi veya derleme adımı ekleme. JavaScript ES modülleri; Python yalnızca standart kütüphane ve ffmpeg.
- Sayfa içi adresler göreli olmalı; site alt klasörde yayınlanıyor. `ROOT` medya ve JSON, `HOME` o dilin sayfaları içindir.
- Varsayılan dil İngilizce'dir ve kökte açılır; Türkçe `tr/` altındadır. Tarayıcı diline göre yönlendirme yapma. Metin veya kategori değişince de `build` çalıştır.
- JSON'dan gelen her metni HTML'e `esc()` ile koy.
- `source/` içindeki dosyaları asla değiştirme veya silme; tek kopya olabilir.
- `source/` olmayan bilgisayarda `build --prune` ve `--force` ile eski medya yenilenmez; mevcut `media/` dosyalarını elle silme.
- Dönüştürme ayarları değişirse `tools/media.py` içindeki `RECIPE` sayısını artır.

## Tasarım dili

- **Karakter:** nötr, keskin, sergi salonu gibi. Renk projelerden gelir.
- **Renk:** açılış, proje üstü ve alt bölüm koyu (`--stage`); içerik açık soğuk gri (`--paper`). Tek vurgu mavi (`--accent`), yalnızca eylem ve bağlantılarda. Yeni renk ekleme, değişken kullan.
- **Yazı:** tek aile, Archivo. Başlıklar 600 ağırlık ve %112 genişlik, gövde normal genişlik.
- **Proje duvarı** (`wall.js`): ana sayfanın açılışı. Bütün projeler kavisli 3B duvarda eşit boyda durur, başlangıç noktası rastgeledir; hiçbir proje "en iyi" diye öne çıkarılmaz. Dönen bağlantıya (`.tile`) `overflow: hidden` verme, tıklama çalışmaz; kırpma `.tile-media` içindedir.
- **Raf** (`spines.js`): uzmanlık alanının bütün projeleri yan yana, adı sırtında. Hiçbiri baştan açık gelmez. Satır başına en fazla 6; aynı sayı `tools/pages.py` içinde de vardır.
- **Yerleşim:** bölümler boşluk ve gerektiğinde ince çizgiyle ayrılır, kutu içine alınmaz. Köşe yuvarlaması 4px.
- **Ad:** arayüzde "Hizmetler" değil "Uzmanlık / Expertise" yazar. Adreslerdeki `#services` ve `?service=` değişmez.
- **Hareket:** duvarın dönüşü, proje önizlemesi, raf açılması, sayfa geçişi ve küçük ok hareketi yeter. Duvarın durdurma düğmesi kalmalı. `prefers-reduced-motion` açıkken otomatik oynatma olmaz.
- **Kullanma:** gradyan zemin, cam/bulanıklık efekti, parlama, gölgeli kutu, emoji, bölüm üstü küçük etiketler, süs amaçlı numaralar.

## Medya kuralları

- Medya asla esnetilmez: `object-fit: cover` ile kırpılır, odak `project.json` içindeki `focus` ile ayarlanır.
- Galeri `galleryRows` ile gerçek oranlardan satır kurar; tıklayınca medyanın tamamı görünür. Galerideki ve detaydaki videolar kırpılmaz.
- Her düzen şu durumlarda çalışmalı: yalnızca resim, yalnızca video, yalnızca GIF, karışık; dikey, kare ve çok geniş oranlar.
- Kaynak çözünürlüğünün üzerine büyütme yapma.

## Metin kuralları

- Her metin hem `tr` hem `en` olmalı.
- Müşteri, yıl, rol, ödül veya sayı uydurma. Bilinmeyen alanı boş bırak, kullanıcıya sor.
- Unvan, şirket adı ve tarihlerde kaynak LinkedIn profilidir; portfolyo ve rigidpoly.com onunla aynı olmalı. Oyun ve paket bilgilerinde kaynak Steam ve Unity Asset Store sayfalarıdır.
- `client` ana sayfadaki kurum listesini besler; kendi stüdyomuzun (RigidPoly Fab) ürünlerinde boş bırak.
- Cümleler kısa ve somut; reklam dili yok.

## Arama motorları ve yapay zekâ

- Her sayfanın ham HTML'i JavaScript olmadan da tam içerik taşır. JS'te yeni içerik eklersen `tools/pages.py` içine de ekle; botlara farklı içerik gösterme.
- Her sayfada tek `h1`, kendi `canonical` adresi, `hreflang` (en, tr, x-default) ve JSON-LD bulunur. Yapısal veriye yalnızca doğrulanmış bilgi yaz.
- `summary` metninin ilk cümlesi arama sonucunda görünür: projenin ne olduğunu, kimin için ve neyle yapıldığını söylesin.
- `google5148f8a55a8b9d21.html` Google Search Console doğrulama dosyasıdır; silme, taşıma veya değiştirme. Sayfa adreslerini değiştirme; Google'da kayıtlıdırlar.

## Gizlilik

- Bu depo herkese açık. Belge, kod ve verilere parola, anahtar, telefon, adres veya bilgisayardaki klasör yolu yazma. Sitede zaten görünen iletişim bilgileri yeterlidir.

## Bitirmeden önce

1. `python tools/portfolio.py build` ve `check` hatasız olmalı.
2. `python tools/portfolio.py serve` ile 1440px ve 375px genişlikte bak: ana sayfa, proje listesi, bir proje sayfası, iki dil, konsolda hata yok, yatay taşma yok.
3. Commit ve push'u yalnızca kullanıcı isteyince yap.
