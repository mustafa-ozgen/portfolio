# Mustafa Özgen Portfolyo

Yayın adresi: https://mustafa-ozgen.github.io/portfolio/

İki dilli statik bir site: İngilizce ana adreste, Türkçe [`/tr/`](https://mustafa-ozgen.github.io/portfolio/tr/) altında. Paket kurulumu gerektirmez. Proje eklemeyi ve medya dönüştürmeyi `tools/portfolio.py` yapar.

## Yeni bilgisayarda kurulum

Python 3.10+ ve ffmpeg gerekir:

```powershell
winget install Gyan.FFmpeg
```

Siteyi yerelde açmak için (`index.html` dosyasına çift tıklamak çalışmaz):

```powershell
python tools/portfolio.py serve
```

## Yeni proje ekleme

1. Projeyi oluşturun. Ad ve kategori sorulur:

   ```powershell
   python tools/portfolio.py new
   ```

2. Ham dosyaları `projects/<proje>/source/` içine koyun. Ad, boyut ve oran serbesttir.
3. `projects/<proje>/project.json` metinlerini doldurun ve `"draft": false` yapın.
4. Dönüştürün:

   ```powershell
   python tools/portfolio.py build
   ```

5. `serve` ile bakın, sonra commit ve push yapın.

`new` kullanmadan `projects/yeni-proje/source/` klasörünü kendiniz açıp `build` çalıştırırsanız taslak `project.json` otomatik oluşur.

### Komutlar

| Komut | Ne yapar |
| --- | --- |
| `new` | Soru sorarak proje klasörü açar |
| `build` | Yalnızca yeni veya değişen medyayı dönüştürür; iki dildeki tüm sayfaları, sitemap ve llms.txt dosyalarını günceller |
| `build <proje>` | Yalnızca o projenin medyasını dönüştürür |
| `build --prune` | `source` içinden sildiğiniz dosyaların site sürümlerini de kaldırır |
| `build --force` | Her şeyi yeniden dönüştürür |
| `check` | Hiçbir şeyi değiştirmeden eksik ve hataları listeler |
| `serve` | Siteyi yerelde açar |

### Medya

Bir proje yalnızca resim, yalnızca video, yalnızca GIF ya da karışık olabilir.

| Kaynak | Siteye giden |
| --- | --- |
| PNG, JPG, WebP, BMP, TIFF, TGA, AVIF | WebP; uzun kenar 640, 1280, 1920, 2560, 3840 |
| MP4, MOV, MKV, AVI, WebM, M4V, WMV, MPG | H.264 MP4; 720p, 1080p, 2K, 4K ve kapak karesi |
| GIF | Sessiz, döngülü MP4 |

- Hiçbir dosya kendi çözünürlüğünün üzerine büyütülmez. 4K kalite için 4K kaynak gerekir.
- Dosyalar ada göre sıralanır: `1.png`, `2.mov`, `10.jpg`.
- Kapak için dosyayı `cover.png` (veya `kapak`, `thumbnail`) adıyla koyun. Yoksa ilk görsel, o da yoksa videodan bir kare kullanılır.
- Kartlarda medya esnetilmeden kırpılır. Önemli kısım kesiliyorsa `focus` değerini değiştirin.
- Animasyonlu WebP desteklenmez; GIF veya MP4 kullanın.

### project.json alanları

| Alan | Açıklama |
| --- | --- |
| `draft` | `true` ise sitede görünmez |
| `order` | Sıralama; küçük sayı önce gelir (aşağıda) |
| `category` | `resources/categories.json` içindeki bir alt kategori |
| `title`, `subtitle`, `summary` | `{ "tr": "", "en": "" }`; paragraf arası `\n\n` |
| `client`, `year`, `role` | İsteğe bağlı; boşsa sayfada görünmez |
| `specs` | İsteğe bağlı teknik sayılar: `[{ "value": "35", "label": { "tr": "temel mesh", "en": "base meshes" } }]`. Boşsa görünmez |
| `tools` | `[{ "name": "Unity", "use": { "tr": "", "en": "" } }]` |
| `link` | `https://` ile başlayan adres veya boş |
| `focus` | Kapak kırpma odağı, "yatay% dikey%". Üst kısım için `"50% 20%"` |
| `captions` | `{ "1.png": { "tr": "", "en": "" } }` |
| `preview` | İsteğe bağlı: `{ "file": "3.mp4", "start": 12 }` kart önizlemesinin kaynağı ve başlangıç saniyesi |

### Sıralama

Projeler her yerde `order` değerine göre sıralanır; küçük sayı önce gelir. Eşitlikte klasör adının alfabetik sırası geçerlidir. Yeni projede değer 100'dür.

- **Ana sayfadaki duvar ve raflar:** önce uzmanlık alanı (`resources/categories.json` içindeki sıra), alanın içinde `order`. Duvar her ziyarette rastgele bir noktadan başlar.
- **Proje listesi:** alan ayrımı olmadan yalnızca `order`.
- Araya proje koymak için aradaki bir sayıyı verin; örneğin 90 ile 120 arasına 95.
- `order` değeri en küçük olan projenin görseli, ana sayfa bağlantısı paylaşıldığında da görünür.

## Uzmanlık alanı ve kategori ekleme

`resources/categories.json` iki seviyelidir: üst grup uzmanlık alanıdır, altında proje kategorileri bulunur. Dosyaya yeni grup veya alt kategori ekleyip `build` çalıştırmak yeterlidir. İçinde yayınlanmış proje olmayan gruplar gizlenir.

Kişisel metinler, deneyim ve iletişim bilgileri `resources/info.json` içindedir. Bunları değiştirince de `build` çalıştırın.

## Ham dosyalar GitHub'a gitmez

`projects/*/source/` klasörleri `.gitignore` içindedir; 4K kaynaklar depo sınırlarını aşar. **Bu klasörleri ayrıca yedekleyin.** Başka bilgisayarda kaynaklar olmasa da site ve `build` çalışır, mevcut medya korunur. Eski bir medyayı yeniden dönüştürmek için kaynağını o bilgisayara kopyalayın.

GitHub sınırları: tek dosya 100 MB (araç videoları yaklaşık 90 MB altında tutar), yayınlanan site 1 GB. Uzun videoları YouTube bağlantısı olarak ekleyin.

## Google Search Console

Site, URL öneki mülkü olarak kayıtlıdır: `https://mustafa-ozgen.github.io/portfolio/`

- `google5148f8a55a8b9d21.html` doğrulama dosyasıdır; silmeyin ve değiştirmeyin.
- Gönderilen site haritası: `sitemap.xml`. `build` dosyayı günceller, yeniden göndermek gerekmez.
- Yeni proje yayınlayınca İngilizce ve Türkçe proje sayfası için "URL denetimi" bölümünden dizin isteği gönderebilirsiniz. Google sayfaları kendisi de bulur; istek yalnızca hızlandırabilir.
- Yeni gönderilen haritada "Getirilemedi" yazması `github.io` sitelerinde sık görülür. Dosya "Canlı URL'yi test et" ile açılıyorsa bekleyin.
- `robots.txt` alt klasörde yayınlanan sitede okunmaz; harita bu yüzden elle gönderildi.
