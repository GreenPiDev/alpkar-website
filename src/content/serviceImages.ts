import type { ImageCredit } from '../components/ui/Lightbox/Lightbox';

/**
 * Hizmet sayfalarının görselleri: her hizmetin kapağı ve iş kolu başına bir görsel (sıra `services` çevirisindeki
 * `scope` dizisiyle aynıdır). Görseller Wikimedia Commons'tan serbest lisanslı gerçek fotoğraflardır (Aralık 2026),
 * temsilîdir, Alpkar'ın kendi işleri değildir. Kapaklar en çok 1920 px, iş kolu görselleri 1440 px, WebP.
 * `width`/`height` yerleşim kaymasın (CLS) diye verilir: `sips -g pixelWidth -g pixelHeight <dosya>`.
 * `credit`: CC BY / CC BY-SA lisanslarının istediği atıf, tam ekran görünümde gösterilir. CC0 ve kamu malı görsellerde yoktur.
 * `position`: kırpılan görselde konunun kaybolmaması için `object-position` (dikey fotoğraflar).
 */
export type ServiceImage = {
  src: string;
  width: number;
  height: number;
  credit?: ImageCredit;
  position?: string;
};

export type ServiceImageSet = {
  cover: ServiceImage;
  scope: readonly ServiceImage[];
};

const COMMONS = 'https://commons.wikimedia.org/wiki/File:';

export const SERVICE_IMAGES: Readonly<Record<string, ServiceImageSet>> = {
  materialSupply: {
    cover: { src: '/services/material-supply/cover.webp', width: 1600, height: 1200, credit: { author: 'GT1976', license: 'CC BY-SA 4.0', source: `${COMMONS}2018-02-13_(620)_Cable_drums_at_Bahnhof_Mauthausen.jpg` } },
    scope: [
      { src: '/services/material-supply/scope-1.webp', width: 1440, height: 1080, credit: { author: 'Balurbala', license: 'CC BY-SA 3.0', source: `${COMMONS}RCCB_and_Miniature_Circuit_Breaker..jpg` } },
      { src: '/services/material-supply/scope-2.webp', width: 1440, height: 960, credit: { author: 'Elmschrat Coaching-Blog', license: 'CC BY-SA 3.0', source: `${COMMONS}BMA_Automation_Allen_Bradley_PLC_3.JPG` } },
      { src: '/services/material-supply/scope-3.webp', width: 1440, height: 988, credit: { author: 'Achim Hering', license: 'CC BY 3.0', source: `${COMMONS}Mcc_room.jpg` } },
      { src: '/services/material-supply/scope-4.webp', width: 1440, height: 977, credit: { author: 'High Contrast', license: 'CC BY 3.0 DE', source: `${COMMONS}Electric_insulators_on_top_of_a_transformer_(2).JPG` } },
    ],
  },
  contracting: {
    cover: { src: '/services/contracting/cover.webp', width: 1920, height: 1440, credit: { author: 'Kreuzschnabel', license: 'CC BY-SA 3.0', source: `${COMMONS}2013_Transmission_tower_Long_Bennington.jpg` } },
    scope: [
      { src: '/services/contracting/scope-1.webp', width: 1440, height: 908, credit: { author: 'MTA Capital Construction Mega Projects', license: 'CC BY 2.0', source: `${COMMONS}Installation_of_control_wires_that_connect_to_transformers_and_switchgears_in_the_2nd_floor_switchgear_room_of_a_power_substation_located_in_Queens._(CS179,09-04-18)_(29599147407).jpg` } },
      { src: '/services/contracting/scope-2.webp', width: 1007, height: 1440, position: '50% 22%', credit: { author: '5snake5', license: 'CC BY-SA 4.0', source: `${COMMONS}High-voltage_power_line_construction_2012a.jpg` } },
      { src: '/services/contracting/scope-3.webp', width: 1440, height: 960 },
      { src: '/services/contracting/scope-4.webp', width: 1440, height: 1095, credit: { author: 'Andy Steele', license: 'CC BY-SA 2.0', source: `${COMMONS}LED_Street_Light_Stevenage_-_geograph.org.uk_-_7619593.jpg` } },
      { src: '/services/contracting/scope-5.webp', width: 1440, height: 960, credit: { author: 'Diego Delso', license: 'CC BY-SA 4.0', source: `${COMMONS}Paneles_solares_en_Cari%C3%B1ena,_Espa%C3%B1a,_2015-01-08,_DD_08.JPG` } },
    ],
  },
  maintenanceRepair: {
    cover: { src: '/services/maintenance-and-repair/cover.webp', width: 1920, height: 1181, credit: { author: 'MTA Capital Construction Mega Projects', license: 'CC BY 2.0', source: `${COMMONS}Performing_relay_trip_check_and_setting_on_a_switchgear_cabinet_at_a_power_facility_in_Queens._10-01-2019_(48843694488).jpg` } },
    scope: [
      { src: '/services/maintenance-and-repair/scope-1.webp', width: 1432, height: 1440, credit: { author: 'Megger Ltd.', license: 'CC BY 3.0', source: `${COMMONS}Insulation_testers_by_Megger.jpg` } },
      { src: '/services/maintenance-and-repair/scope-2.webp', width: 1440, height: 1080, credit: { author: 'Yoshieslunchbox', license: 'CC BY-SA 4.0', source: `${COMMONS}Substation_Power_Transformer_1.jpg` } },
      { src: '/services/maintenance-and-repair/scope-3.webp', width: 1440, height: 1080, credit: { author: 'Gregsedits', license: 'CC BY-SA 3.0', source: `${COMMONS}Caterpillar_(Olympian)_Generator_Set.jpg` } },
      { src: '/services/maintenance-and-repair/scope-4.webp', width: 1440, height: 1080 },
      { src: '/services/maintenance-and-repair/scope-5.webp', width: 1057, height: 1440, position: '50% 30%', credit: { author: 'Dilshan Jayakody', license: 'CC BY-SA 2.0', source: `${COMMONS}Conventional_Lightning_Rod_(46429374125).jpg` } },
    ],
  },
  engineering: {
    cover: { src: '/services/engineering/cover.webp', width: 1600, height: 900, credit: { author: 'Christian David', license: 'CC BY-SA 4.0', source: `${COMMONS}Glen_Canyon_Substation,_Page,_Arizona_-_April_2026.jpg` } },
    scope: [
      { src: '/services/engineering/scope-1.webp', width: 1440, height: 908 },
      { src: '/services/engineering/scope-2.webp', width: 1440, height: 1080, credit: { author: 'Matti Blume', license: 'CC BY-SA 4.0', source: `${COMMONS}Vogelgrun_substation,_Vogelgrun_(P1090738).jpg` } },
      { src: '/services/engineering/scope-3.webp', width: 1440, height: 1049, credit: { author: 'Kim Hansen, Richard Bartz', license: 'CC BY-SA 3.0', source: `${COMMONS}Middelgrunden_wind_farm_2009-07-01_edit_filtered.jpg` } },
      { src: '/services/engineering/scope-4.webp', width: 1440, height: 959, credit: { author: 'Dpysh w', license: 'CC BY 3.0', source: `${COMMONS}ERCOTOperator_2.jpg` } },
      { src: '/services/engineering/scope-5.webp', width: 1440, height: 1080, credit: { author: 'Asurnipal', license: 'CC BY-SA 4.0', source: `${COMMONS}Dornbirn-modern_main_earthing_busbar_(copper)-01ASD_-_Kopie.jpg` } },
    ],
  },
};
