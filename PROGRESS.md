# Alpkar Enerji: Proje Günlüğü

## Durum

Alpkar Enerji için şablondan başlandı. Header, layout, sayfa geçişi, sayfa başlıklı hero, bölüm rayı, çok dil altyapısı, özel imleç ve scrollbar hazır. Bilgi merkezi sayfası örnek içerikle hazır, diğer sayfaların içerikleri yok.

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

- Rota bazlı code splitting.
- Dil ve sayfa bazlı meta açıklamaları, `canonical` ve `hreflang`.

## Açık Kararlar

- [ ] Kurumsal renkler, logo, içerik ve görsel kaynakları
- [ ] SEO ve render: saf SPA mı, build sırasında prerender mı? (Öneri: `vite-react-ssg` veya eşdeğeri ile prerender)
- [ ] İçerik yönetimi: çeviri dosyaları ve tipli veriyle devam mı, headless CMS mi?
- [ ] İletişim formunun gönderileceği servis
- [ ] Yayın ortamı
