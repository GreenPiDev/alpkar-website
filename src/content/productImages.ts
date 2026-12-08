import type { ImageCredit } from '../components/ui/Lightbox/Lightbox';

/**
 * Ürün görsellerinin piksel ölçüleri, türü ve atfı. Kaydırırken yerleşim kaymasın (CLS) diye `width`/`height` buradan verilir.
 * Görseller Wikimedia Commons'tan serbest lisanslı gerçek fotoğraflardır (Aralık 2026), en çok 1920 px, WebP.
 * `scene`: ortamında çekilmiş fotoğraf, bulunduğu bloğu kırpılarak kaplar ve renkleri kurumsal palete yaklaştırılır.
 * `cutout`: beyaz zeminli stüdyo ürün fotoğrafı (standart ürün görselleri gelirse).
 * `credit`: CC BY / CC BY-SA lisanslarının istediği atıf, tam ekran görünümde gösterilir. CC0 ve kamu malı görsellerde yoktur.
 * Yeni görsel eklenince buraya da eklenir: `sips -g pixelWidth -g pixelHeight <dosya>`.
 */
export type ProductImageKind = 'scene' | 'cutout';

export type ProductImageMeta = { width: number; height: number; kind: ProductImageKind; credit?: ImageCredit };

export const PRODUCT_IMAGES: Readonly<Record<string, ProductImageMeta>> = {
  '/products/battery-rectifier-group/aku-redresor-grubu.webp': { width: 1920, height: 1440, kind: 'scene' },
  '/products/battery-rectifier-group/cover.webp': { width: 1920, height: 1440, kind: 'scene' },
  '/products/cable-accessories/cover.webp': { width: 1920, height: 1755, kind: 'scene', credit: { author: 'Alistair1978', license: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Veam-PowerLock-Connectors-Inline-Male.jpg' } },
  '/products/cables/cover.webp': { width: 1600, height: 1600, kind: 'scene', credit: { author: 'Hannes Grobe', license: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Power-cable_hg.jpg' } },
  '/products/cables/kablolar-gorseller2.webp': { width: 1920, height: 1440, kind: 'scene', credit: { author: 'TubeTimeUS', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Cross_section_of_an_older_US_power_cable.jpg' } },
  '/products/conductors/cover.webp': { width: 1920, height: 1536, kind: 'scene', credit: { author: 'Dave Bryant', license: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:ACSR_and_ACCC.JPG' } },
  '/products/conductors/iletkenler-gorseller-1.webp': { width: 1600, height: 606, kind: 'scene', credit: { author: 'brewbooks from near Seattle, USA', license: 'CC BY-SA 2.0', source: 'https://commons.wikimedia.org/wiki/File:Aluminum_overhead_transmission_line_-_Flickr_-_brewbooks.jpg' } },
  '/products/current-and-voltage-transformers/akim-ve-gerilim-transformatorleri.webp': { width: 1797, height: 1865, kind: 'scene', credit: { author: 'Wordtwist', license: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Instrument_Transformer_HV_terminals.jpg' } },
  '/products/current-and-voltage-transformers/cover.webp': { width: 1920, height: 1440, kind: 'scene' },
  '/products/kiosks/cover.webp': { width: 1280, height: 960, kind: 'scene' },
  '/products/kiosks/monoblock-concrete-kiosks/cover.webp': { width: 1280, height: 960, kind: 'scene', credit: { author: 'Radiotrefoil', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:66kV_to_11kV_Kiosk_transformer.jpg' } },
  '/products/kiosks/monoblock-concrete-kiosks/img131-1.webp': { width: 1440, height: 1229, kind: 'scene', credit: { author: 'Simon-says-elkay', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Pad-mounted_Transformer_Photo_2024.jpg' } },
  '/products/kiosks/monoblock-concrete-kiosks/img133.webp': { width: 1920, height: 1440, kind: 'scene', credit: { author: 'Rotkaeppchen68', license: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Gie%C3%9Fharztransformator_400_kVA.jpg' } },
  '/products/kiosks/precast-concrete-kiosks/cover.webp': { width: 1280, height: 960, kind: 'scene', credit: { author: 'Oscar Taylor', license: 'CC BY-SA 2.0', source: 'https://commons.wikimedia.org/wiki/File:Prefabricated_substation_-_geograph.org.uk_-_8092837.jpg' } },
  '/products/kiosks/precast-concrete-kiosks/kosk2.webp': { width: 1280, height: 960, kind: 'scene', credit: { author: 'Oscar Taylor', license: 'CC BY-SA 2.0', source: 'https://commons.wikimedia.org/wiki/File:Prefabricated_substation_-_geograph.org.uk_-_8092837.jpg' } },
  '/products/kiosks/sheet-metal-kiosks/cover.webp': { width: 1280, height: 960, kind: 'scene', credit: { author: 'Radiotrefoil', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Essential_Energy_(NSW)_pad_mount_distribution_transformer.jpg' } },
  '/products/kiosks/sheet-metal-kiosks/sac-koskler3-1.webp': { width: 1280, height: 960, kind: 'scene', credit: { author: 'Radiotrefoil', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Essential_Energy_(NSW)_pad_mount_distribution_transformer.jpg' } },
  '/products/modular-cells/air-insulated-modular-cells/cover.webp': { width: 1920, height: 1278, kind: 'scene', credit: { author: 'Izma94', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:%D0%9A%D0%A0%D0%A3_%D0%9A-131_%D0%BD%D0%B0_20_%D0%BA%D0%92_%D0%BF%D1%80%D0%BE%D0%B8%D0%B7%D0%B2%D0%BE%D0%B4%D1%81%D1%82%D0%B2%D0%B0_%D0%90%D0%9E_%22%D0%9C%D0%BE%D1%81%D1%8D%D0%BB%D0%B5%D0%BA%D1%82%D1%80%D0%BE%22.jpg' } },
  '/products/modular-cells/air-insulated-modular-cells/img190.webp': { width: 1920, height: 1440, kind: 'scene' },
  '/products/modular-cells/air-insulated-modular-cells/img192.webp': { width: 1280, height: 1920, kind: 'scene', credit: { author: 'Braveheart', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Umspannwerk_Wienerberg_16.JPG' } },
  '/products/modular-cells/air-insulated-modular-cells/img194.webp': { width: 1600, height: 1200, kind: 'scene', credit: { author: 'Wtshymanski at en.wikipedia', license: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Protective_Relays_Hydroelectric_Station.JPG' } },
  '/products/modular-cells/air-insulated-modular-cells/img197.webp': { width: 1920, height: 1343, kind: 'scene', credit: { author: 'Areklodzpl', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:RPS_3kV_DC_z_automatyk%C4%85_CZAT.jpg' } },
  '/products/modular-cells/cover.webp': { width: 1920, height: 1440, kind: 'scene' },
  '/products/modular-cells/gas-insulated-modular-cells/cover.webp': { width: 1920, height: 1353, kind: 'scene', credit: { author: 'wdwd', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:SF6_Schaltanlage_Schnittmodel_Leistungsschalter.jpg' } },
  '/products/modular-cells/gas-insulated-modular-cells/img201.webp': { width: 1440, height: 1920, kind: 'scene', credit: { author: 'wdwd', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:SF6_Schaltanlage_Schnittmodel_Kabeleinlass.jpg' } },
  '/products/mv-equipment/cover.webp': { width: 1920, height: 1564, kind: 'scene' },
  '/products/panels/cover.webp': { width: 1920, height: 1280, kind: 'scene', credit: { author: 'Carl Lender from Sunrise, USA', license: 'CC BY 2.0', source: 'https://commons.wikimedia.org/wiki/File:Electrical_Distribution_(22789278665).jpg' } },
  '/products/safety-and-protection/cover.webp': { width: 1920, height: 1280, kind: 'scene' },
  '/products/safety-and-protection/earthing-and-lightning-protection/topraklama-ve-yildirimdan-koruma-urunleri.webp': { width: 1008, height: 1280, kind: 'scene', credit: { author: 'Anibal Maysonet', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Ground_rod_installation.jpg' } },
  '/products/transformers/cast-resin-dry-type-transformers/cover.webp': { width: 1440, height: 1920, kind: 'scene' },
  '/products/transformers/cast-resin-dry-type-transformers/img78.webp': { width: 1440, height: 1920, kind: 'scene' },
  '/products/transformers/cover.webp': { width: 1280, height: 960, kind: 'scene' },
  '/products/transformers/distribution-transformers/cover.webp': { width: 1600, height: 1473, kind: 'scene', credit: { author: 'Cjp24', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Power_transformer_decontaminated_in_France.jpg' } },
  '/products/transformers/distribution-transformers/img64-1.webp': { width: 1920, height: 1920, kind: 'scene', credit: { author: 'Tirupati Transformers Pvt Ltd', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Distribution_Transformer.png' } },
  '/products/transformers/distribution-transformers/img67.webp': { width: 1600, height: 1202, kind: 'scene' },
};
