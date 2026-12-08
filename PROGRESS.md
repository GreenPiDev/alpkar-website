# Alpkar Enerji: Proje Günlüğü

## Durum

Alpkar Enerji için şablondan başlandı. Header, layout, sayfa geçişi, sayfa başlıklı hero, bölüm rayı, çok dil altyapısı, özel imleç ve scrollbar hazır. Bilgi merkezi sayfası örnek içerikle hazır. İletişim sayfası gerçek içerik ve çalışan formla hazır. Ürün sayfaları (menüdeki 20 ürün) kaynak siteden alınan içerikle, TR ve EN olarak hazır, görünümü geçici. Diğer sayfaların içerikleri yok.

## Yeni Projeye Başlarken

- [ ] `CLAUDE.md` ve bu dosyadaki köşeli parantezli alanları doldur.
- [x] `package.json` içindeki `name` alanını ve `index.html` başlığını değiştir.
- [ ] `pnpm install` çalıştır (workspace kökünden).
- [x] Logo ve favicon Alpkar Enerji logosuyla değiştirildi (`logo-for-*-surface.png`, `favicon.png`).
- [ ] `src/styles/tokens.css` içindeki renkleri kurumsal kimliğe göre güncelle.
- [ ] Sayfa geçişi perdesini kontrol et: rengi `--color-accent`, yazısı beyaz. Vurgu rengi açıksa `PageTransition.module.css` içindeki yazı rengini koyu yap. Yazı fontu `--font-curtain`, Türkçe harfleri kontrol et.
- [ ] `src/locales/{tr,en}/common.json` içindeki site başlığını ve menü metinlerini güncelle.
- [ ] Menü ve yolları `src/content/navigation.ts` içinden düzenle, çeviri anahtarlarını da eşle.
- [ ] Vurgu rengi koyuysa `tokens.css` içindeki `--rail-solid-color` değerini beyaz yap.
- [ ] `src/pages/DemoPage.tsx` ve `src/pages/SectionPage.tsx` geçici sayfalarını gerçek sayfalarla değiştir (`PageHero` kalır), `src/router.tsx` içindeki yolları güncelle.

## Örnek Sayfalar (geçici)

Şablondan kalan sayfalar `/sample` ön ekiyle (`/sample`, `/sample/about`, `/sample/services`, `/sample/projects`, `/sample/contact`, `/sample/knowledge-center`) duruyor, yeni sayfalara model olarak kullanılacak. Header'da "Tüm Butonlar" açılır listesinden (mobilde menü altından) erişilir. Yalnızca geliştirme ortamında görünür: `SHOW_SAMPLE_PAGES = import.meta.env.DEV` (`src/content/navigation.ts`). İşleri bitince silinecekler: `SAMPLE_NAV_ITEMS`, `SampleMenu` bileşeni, `nav.sampleItems` ve `nav.sampleMenu` çevirileri, `router.tsx` içindeki `sampleRoutes`, `KnowledgePage` ve `components/knowledge/`.

## Yapılanlar

### Ürün sayfaları ve Ürünlerimiz menüsü

- **Rotalar (kullanıcı kararı, Aralık 2026):** `/products` sayfası yoktur, header'daki "Ürünlerimiz" tıklanınca bir yere gitmez. Ürün adresleri `/products/:slug` ve alt ürünü olanlarda `/products/:slug/:childSlug` (EN: `/en/products/...`). Slug'lar her iki dilde İngilizce. Tek sayfa bileşeni `src/pages/ProductPage.tsx` (lazy), tanımsız slug ana sayfaya yönlenir. `/products` adresinin kendisi ana sayfaya yönlenir (`NAV_ITEMS` içinde yalnızca menü sırası ve adres kökü olarak durur, `router.tsx` bunu rotaya çevirmez).
- **Yapı (`src/content/products.ts`):** 11 grup, 9 alt ürün: transformatörler (dağıtım, dökme reçineli kuru tip), modüler hücreler (gaz yalıtımlı, hava yalıtımlı), köşkler (monoblok beton, prefabrik beton, sac), kablolar, kablo ekipmanları, panolar, OG ekipmanları, güvenlik & koruma (elektriksel güvenlik malzemeleri, topraklama ve yıldırımdan korunma ürünleri), iletkenler, akım ve gerilim transformatörleri, akü redresör grubu. Yardımcılar: `findProduct`, `getProductPath`, `getProductLabelKey` (sayfa geçişi perdesi ürün adını buradan alır). Menü etiketleri `nav.productsMenu.*` altında.
- **İçerik kaynağı:** https://alpkarenerji.com.tr/ (2026-12-08'de alındı). Kaynak sitede tek tek ürün, fiyat veya teknik tablo yok, 20 kategori sayfası var: gövde metni, başlıklar, listeler ve görseller alındı. Sayfa gövdeleri `src/locales/{tr,en}/products.json` içinde blok listesi olarak (`heading`, `paragraph`, `list`, `image`, `divider`), kalın yazı için `<strong>`, satır sonu için `<br>` kullanılır, `RichText` bunları HTML basmadan React öğesine çevirir. İngilizce çeviri tamam. Görseller `public/products/<grup>/[<alt-ürün>/]` altında WebP (kapaklar `cover.webp`, gövde görselleri kendi adlarıyla). Görseli olmayan iki sayfada (elektriksel güvenlik, topraklama) kapak `null`.
- **Ad değişikliği:** Menüdeki "Monoblok Metal Köşkler", kaynak sitedeki içerik beton olduğu için "Monoblok Beton Köşkler" oldu (slug `monoblock-concrete-kiosks`). "Mahfazlı" yazımı her yerde "mahfazalı" olarak düzeltildi.
- **`products` ad alanı tipsiz:** metinler `src/i18n/products.ts` ile lazy yüklenir ama `i18next.d.ts` içindeki tipli kaynaklara eklenmedi, çünkü blok listeleri `t` tür çıkarımını aşırı derinleştiriyor (TS2589). Ürün sayfası metni `i18n.getResource` ile okur.
- **Sayfa görünümü geçici:** `ProductPage.module.css` yalnızca okunabilir bir iskelet. Alt ürünü olan grup sayfalarında alt ürünlerin kapaklı listesi çıkar. Görsellerin `alt` metni kaynakta boş, şimdilik sayfa başlığı kullanılıyor.
- **Header:**
  - `ProductsMenu` (masaüstü): "Ürünlerimiz" artık link değil düğme. Fareyle üzerine gelince açılır (160 ms kapanma gecikmesi), tıklama ve klavyeyle de açılır, `Esc` ve dışarı tıklama kapatır. Grup satırları sırayla yükselir. Alt ürünü olanlar hover veya odakta sağa yan pencere açar (kapsayıcı yan pencerenin ve panelin arasına köprü boşluk koyar).
  - `MobileProducts` (hamburger menüsü): iki seviyeli akordeon. Ana satır düğme, grup satırı bağlantı, alt ürünü olanlarda ayrı ok düğmesi. Yükseklik `grid-template-rows` ile açılır, bu `transform`/`opacity` kuralının bilinçli istisnası (yüksekliği değiştirmeden akordeon yapılamıyor).
  - Mobil ve tablette hamburger ikonu logoyla aynı hizaya alındı (`Header.module.css`: `data-layout='inline'` iken ikon da `--logo-offset` kadar iner).
- **Sıradaki:** kaynak sitedeki PDF katalog (`index.php?route=extension/module/pdf_catalog/download&download_id=1`) alınacak. Ürün sayfalarının tasarımı yapılacak.
- Tip kontrolü, lint ve build temiz geçti. Tarayıcıda görsel kontrol yapılmadı: açılır menünün hover davranışı ve yan pencerenin 1024–1920 px arasındaki konumu, kompakt header'da panel konumu, mobil akordeon (360 px'te uzun adların kırılması, 44 px dokunma alanları, menü kapanınca akordeonun sıfırlanması), hamburger-logo hizası, ürün sayfalarının TR/EN yüklenmesi.

### İletişim sayfası (`/contact`, `/en/contact`)

- `src/pages/ContactPage.tsx`, rota lazy yükleniyor. Metinler ayrı `contact` çeviri paketinde (`src/locales/{tr,en}/contact.json`), sayfayla birlikte iniyor. Bilgiler `src/content/contact.ts` içinde, kaynak firmanın mevcut sitesi.
- **Sayfa en çok iki bölümdür (kullanıcı kararı, Aralık 2026):** hero'nun içeriği olarak kanallar ve harita, ardından form.
- **İlk bölüm (`ContactIntro`, hero içeriği):** `PageHero` tek kolon. Adres yalnızca haritadaki kartta (sağ altta, tıklayınca Google Haritalar yeni sekmede açılır). Yeterince yüksek masaüstü ve tablet yatayda hero, sol blok ve harita ilk ekrana sığar, form scroll'la gelir. Geniş ekranda solda çağrı cümlesi, telefon, e-posta (`info@alpkarenerji.com.tr`), sosyal medya (Instagram, LinkedIn) ve forma inen bağlantı; sağda sayfa kenarına yaslı, hero'nun altına kadar inen harita. Dar ekranda alt alta, harita kenardan kenara. Satırlar maskeden çıkar, ayırıcı çizgiler soldan çizilir, haritanın üstündeki örtü soldan sağa çekilir. Forma inen bağlantı Lenis ile kayar ve odağı formun başlığına taşır.
- **Harita (`ContactMap`):** ergu projesindeki yöntem (kullanıcı kararı, Aralık 2026): Google Haritalar'ın anahtarsız gömme adresi (`getMapEmbedUrl`, koordinat ve aktif dil), CSS filtresiyle kâğıt zemine uyan sıcak gri tonlar, Google'ın üstteki adres kartı kırpılır, alttaki atıf görünür kalır. Harita yalnızca görseldir (`pointer-events: none`, odak almaz), çünkü yumuşak scroll ve özel imleç iframe içinde çalışmaz. Konumda vurgu renginde atan halkalar, sağ altta koyu adres kartı (firma adı, adres; adrese tıklayınca Google Haritalar yeni sekmede açılır). Harita yüklenince belirir, giriş örtüsü soldan sağa çekilir. Not: Google iframe'i çerez bırakabilir, KVKK aydınlatma/çerez metninde belirtilmeli. İlk deneme MapLibre + OpenFreeMap idi, harita görünmediği için kaldırıldı.
- **Form (`ContactForm`, koyu zemin):** geniş ekranda solda yapışık başlık. Konu seçimi (isteğe bağlı; firmanın dört hizmet başlığı ve "Diğer"), ad soyad, firma (isteğe bağlı), e-posta, telefon (isteğe bağlı), mesaj (karakter sayacı, aktif dile göre sayı biçimi), KVKK onayı ve açılır aydınlatma metni. Hatalar alandan çıkınca gösterilir, `aria-invalid` ve `aria-describedby` bağlı. Gönderirken ilerleme çizgisi, hata durumunda telefona yönlendiren uyarı, başarıda teşekkür ekranı ve odak yönetimi var. Bot tuzağı alanı var.
- **Sunucu:** `api/contact.ts` (Vercel fonksiyonu, Web `fetch` imzası). İsteği `src/forms/contactSchema.ts` içindeki ortak şemayla yeniden doğrular, Resend REST API ile firmaya düz metin e-posta gönderir (SDK yok). "Yanıtla" düğmesi formu dolduran kişiye gider, `Idempotency-Key` ile aynı gönderim iki kez e-posta olmaz. Veri saklanmaz. Fonksiyonun tip kontrolü `tsconfig.api.json` ile yapılır. `vercel.json` yönlendirmesi `/api/` yolunu dışarıda bırakır.
- **Ortam değişkenleri (Vercel'de tanımlanmalı):** `RESEND_API_KEY`, `CONTACT_TO_EMAIL` (virgülle birden fazla), `CONTACT_FROM_EMAIL` (Resend'de doğrulanmış alan adından, örn. `Alpkar Enerji <form@alanadi.com.tr>`). Tanımlı değilken form "gönderilemedi" uyarısı verir.
- **Bağımlılıklar:** `react-hook-form`, `zod` (yalnızca `zod/mini`, sayfa paketi 45 KB yerine 28 KB gzip), `@hookform/resolvers`.
- **Ortak değişiklikler:** `GenericCheckbox` artık `ref` alıyor (react-hook-form `register` doğrudan verilebilir) ve `size="compact"` boyutu var. `revealWordsOnScroll` `src/animations/reveal.ts`'e taşındı, yanına `revealFromMask` ve `drawLines` eklendi. `--text-contact-*` boyutları ve `--duration-pulse` token'ları eklendi.
- **KVKK aydınlatma metni:** standart bölümlerle yazıldı (`form.kvkk.sections.*`: veri sorumlusu, işlenen veriler, amaç ve hukuki sebep, aktarım, saklama, haklar). Firmanın ticari unvanı, MERSİS/vergi bilgisi, gerçek saklama süresi ve başvuru kanalı bilinmediği için genel ifadeler kullanıldı. Yayından önce firma ve hukuk danışmanı onayından geçmeli, Türkçe ve İngilizce metin birlikte.
- **Doğrulanacaklar:** harita koordinatı mevcut sitedeki gömülü haritanın merkezinden alındı, pinin binaya tam oturduğu firmayla kontrol edilmeli. Mevcut sitedeki adres "1440. Cadde", Google'daki kayıt "1440. Sokak" diyor, doğru yazım firmaya sorulmalı. LinkedIn bağlantısı firma sayfası değil, firma yetkilisinin kişisel profili; firmanın bir şirket sayfası varsa o kullanılmalı.
- Tip kontrolü, lint ve build temiz geçti. Sunucu fonksiyonu sahte Resend ile doğrudan çağrılarak test edildi: eksik ayar, yanlış metot, geçerli istek, geçersiz alanlar, satır sonu eklenmiş ad ve bot tuzağı beklendiği gibi. Tarayıcıda görsel kontrol yapılmadı, Vercel'de canlı gönderim denenmedi. İlk preview deploy'da kontrol edilecekler: fonksiyonun `.js` uzantılı ortak şema ve JSON içe aktarmalarını çözmesi, gerçek e-postanın ulaşması, haritanın 360 px'ten 1920 px'e kadar düzeni ve kartın işareti örtmemesi, atan işaretin Google'ın işaretiyle çakışması, 360 px'te telefon numarasının tek satıra sığması, 1024 px civarında hero ve form düzeni, yatay telefonda hero, Safari'de otomatik doldurma görünümü.

### Vercel yayını

- Vercel projesi: `alpkar-website` (takım `green-pi1`), canlı adres https://alpkar-website.vercel.app. GitHub reposu bağlı, `main` dalına her push production deploy'u tetikler, diğer dallar preview alır.
- `vercel.json`: framework Vite, tüm yollar `index.html`'e yeniden yazılıyor (React Router'ın `/about`, `/en/about` gibi doğrudan açılan yolları için).
- Özel alan adı henüz bağlanmadı.

### Ana sayfa hero'su ve marka bandı

- Ana sayfa artık geçici `DemoPage` değil, `HomePage` (`src/pages/HomePage.tsx`). Şimdilik tek bölümden oluşuyor: açık zeminli, ekranı kaplayan hero (`100svh`). Hero'nun alt kenarında, tabana yakın marka bandı duruyor (görünür başlığı yok, bölüm adı ekran okuyucuya `aria-label` ile verilir), üst kısmı hero içeriği için boş. Hero'da henüz `h1` yok, içerik gelince eklenmeli. `/sample` örnek sayfası `DemoPage` ile model olarak kalıyor.
- `BrandMarquee` (`src/components/home/BrandMarquee/`) zemini kendisi belirlemiyor, içinde durduğu bölümden alıyor. Logolar `public/brands/*.webp` dosyalarında beyaz tek renk. `--surface-logo-filter` ile açık zeminde siyah, koyu zeminde beyaz çiziliyor. Ayırıcı çizgiler `--surface-hairline` rengini kullanıyor. Kare dosyaların boş üst ve alt payı kırpılıyor (`--brand-cell-ratio: 0.45`, en yüksek logo HES'e göre).
- Logolar 512×512, saydam, görsel ağırlıkları dosyanın içinde eşitlenmiş. HES, Elko, ATS ve inotel'de iç detaylar boşluk olarak oyuldu. Resmî tek renk logolar gelirse onlarla değiştirilmeli. Renkli kaynak PNG'ler kullanıcının onayıyla silindi.
- Marka listesi `src/content/brands.ts` içinde, metinler `brands.*` çeviri anahtarlarında. Logolar %55 opaklıkta duruyor, fareyle üzerine gelince tam opak oluyor ve bant yumuşakça duruyor (`MOTION.brandMarqueeSpeed`, `brandMarqueeSettle`). Ekran dışındayken bant çalışmıyor. Hareket azaltma tercihinde sabit, sarmalanan dizilime dönüyor.
- Açık zeminde, fareyle üzerine gelinen logo marka renkleriyle renkleniyor (`public/brands/color/*.webp`, `Brand.logoColor`). Renkli dosyalar tek renkli logonun birebir aynı çizimi, şekil değişmiyor, yalnızca parçalar boyanıyor. Renkler `design-assets/brands/color-source/` altındaki orijinal logolardan parça parça örneklendi (orijinalde beyaz olan parçalar açık zeminde koyu). Geçiş yalnızca opaklıkla. Renkli dosyalar yalnızca fareli cihazlarda indiriliyor, koyu zeminde hover tek renk kalıyor. Renk referanslarının resmi kaynaklarla (firma marka kitleri) uyumu yayından önce kontrol edilmeli.
- Bant fareyle tutulup ya da parmakla basılıp yatayda sürüklenebiliyor (pointer olayları, ek kütüphane yok). Bırakınca son hızıyla süzülüp sürtünmeyle yavaşlıyor, sonra akışına dönüyor (`MOTION.brandMarqueeFriction`, `brandMarqueeMinVelocity`, `brandMarqueeFlingWindow`). `touch-action: pan-y` ile dikey parmak hareketi sayfayı kaydırmaya devam ediyor. Hareket azaltma tercihinde bant sabit olduğu için sürükleme yok.
- Tip kontrolü, lint ve build temiz geçti. Tarayıcıda görsel kontrol yapılmadı. Kontrol edilecekler: 360 px'ten 1920 px'e hücre boyu, yatay telefonda hero yüksekliği ve band, çentikli cihazlarda alt güvenli alan, döngünün sıçramasız olması.

### Sayfa geçişi baştan yazıldı: "Akım"

- `PageTransition` yeni geçişle çalışıyor: ortadan vurgu renkli hat çekilir (`--curtain-line`), üst/alt yarı hattan büyüyüp kaplar, sayfa adı harf harf ortadan dışa yükselir, sonra yarılar kapı gibi ayrılır. Ek yeri görünen ekranın ortasıdır (`50dvh`).
- Harfler React içinde kelime ve harf maskelerine ayrılıyor, SplitText kullanılmadı (etiket her gezinmede değiştiği için DOM çakışması olmasın). Kırılma yalnızca kelime aralarında olur.
- Süreler `MOTION.curtain*` sabitlerinde, `curtainReveal` yeni sayfa girişini açılmaya denk getirir. Gezinme mantığı, dil değişiminde çalışmama ve `prefers-reduced-motion` solması aynı kaldı.
- Ana sayfaya gidişte sayfa adı yerine logo (`logo-for-dark-surface.png`) maskesinden yükselir. Kartal perdede kaybolmasın diye CSS `filter` ile tamamen beyaz çiziliyor, firmadan beyaz SVG gelince değiştirilecek, genişliği `--curtain-logo-width`. Logo yolları `src/content/brand.ts` içinde, Header da buradan alır.
- Perde yazısı küçültüldü (`--text-page-transition`, en çok 8rem). Büyük harflerin ortası ekranın ortasına oturur: fontun üst/alt pay farkı açılışta canvas ile ölçülüp `--curtain-label-shift` olarak yazıya uygulanır.
- Tip kontrolü, lint ve build temiz geçti. Tarayıcıda görsel kontrol yapılmadı: yazının ortalanması, tempo, 360 px'te uzun sayfa adlarının kırılması ve mobilde ek yerinin konumu kontrol edilmeli.

### Şablon: Bilgi merkezi sayfası (Adanex projesinden genelleştirildi)

- `/sample/knowledge-center` hazır bir başvuru sayfası olarak geliyor (`src/pages/KnowledgePage.tsx`, `src/components/knowledge/`), rota lazy yükleniyor. İçerik örnektir, her maddenin hangi düzen özelliğini gösterdiğini anlatır. Gerçek içerik yoksa `[YER TUTUCU]` yazar.
- **Hero:** `PageHero` içinde büyük arama satırı ve bölüm dizini. Yazmaya başlayınca bölüm satırlarının yerini sonuçlar alır, arama büyük harf ve aksan farkını yok sayar. Altta "Kaydır" belirteci (`src/components/ui/ScrollCue/`).
- **Bölümler:** 1024 px ve üstünde solda yapışık bölüm başlığı ve okunan maddeyi gösteren madde dizini, sağda akan maddeler. Daha dar ekranda tek sütun, dizin yerine sağdaki ray (`SectionRail`, mobilde alt şerit) kullanılır.
- **Madde yapıları:** öne çıkan tanım, kısa yanıt etiketi, paragraflar, numaralı/akış/numarasız liste, adımlar, fosforlu kalem vurgusu, dar ekranda karta dönen tablo, "Bkz." bağlantıları ve metin içi dış bağlantılar (`EXTERNAL_LINKS`). Her maddenin paylaşılabilir adresi var (`#comparison` gibi), atlanınca vurgu renkli bir çizgi yanıp söner.
- **Görseller:** dört boyut tipi (`mark`, `wide`, `poster`, `document`), tıklanınca tam ekran açılır (`src/components/ui/Lightbox/`). `imageInAside: true` verilen maddenin görseli geniş ekranda madde dizininin altına geçer ve yalnızca o madde okunurken görünür.
- **Kontrol listesi bölümü:** vurgu renkli zeminde `GenericCheckbox` ile işaretlenen liste, sol sütunda sayaç. Hepsi işaretlenince iletişim sayfasına yönlendiren pencere açılır (`ChecklistCompleteDialog`, telefonda altta, geniş ekranda ortada).
- **Ortak eklemeler:** `--font-display` ve `--weight-display` (şimdilik Geist), `--text-kb-*` boyutları, `--z-lightbox`, `--selection-bg` desteği (`base.css`), `RollText`/`RollArrow` (`src/components/ui/RollText/`), "Kaydır" hareket sabitleri (`MOTION`). Özel imleç `data-tone="accent"` taşıyan bölümlerde tıklanabilir alanda `--rail-solid-color` ile çizilir.
- **Yeni projede:** bölüm ve maddeleri `src/content/knowledge.ts` içinden, metinleri `src/locales/{tr,en}/knowledge.json` içinden düzenle, örnek görselleri (`public/knowledge-*.svg`) gerçek görsellerle değiştir ve ölçülerini `KNOWLEDGE_IMAGES` içinde güncelle. Kullanılmayacaksa sayfa, rota ve `components/knowledge/` silinebilir.
- **Font:** Adanex'te büyük başlıklar Barlow Semi Condensed ile yazılıyor. Dar bir font istenirse paket eklenip `--font-display` değiştirilir, `--text-kb-chapter-side` gibi boyutlar büyütülebilir.
- Tip kontrolü, lint ve build temiz geçti. Tarayıcıda görsel kontrol yapılmadı.

## Sıradaki Teknik İşler

- Rota bazlı code splitting (iletişim, bilgi merkezi ve ürün sayfaları lazy, diğerleri henüz değil).
- Dil ve sayfa bazlı meta açıklamaları, `canonical` ve `hreflang`.

## Açık Kararlar

- [ ] Kurumsal renkler, logo, içerik ve görsel kaynakları
- [ ] SEO ve render: saf SPA mı, build sırasında prerender mı? (Öneri: `vite-react-ssg` veya eşdeğeri ile prerender)
- [ ] İçerik yönetimi: çeviri dosyaları ve tipli veriyle devam mı, headless CMS mi?
- [x] İletişim formunun gönderileceği servis: Vercel fonksiyonu + Resend (kullanıcı kararı, Aralık 2026)
- [ ] İletişim formu: Resend hesabı, gönderen alan adı doğrulaması ve alıcı adres(ler)i
- [ ] KVKK aydınlatma metninin firma ve hukuk danışmanı onayı (taslak yazıldı, unvan ve saklama süresi netleşmeli)
- [x] Yayın ortamı: Vercel
