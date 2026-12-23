/**
 * Gece şantiyesi sahnesinin ayarlanabilir değerleri. Birimler metre, açılar derecedir.
 * Eksenler: x sağa, y yukarı, z kameraya doğru. Şantiyenin ortası (0, 0, 0).
 *
 * Hikâye: güneş tarlası ve rüzgâr türbininden gelen enerji kablo kanalından şalt binasına, oradan trafoya, şalt
 * sahasının portalından enerji nakil hattına ve şebekeye akar ("Akım", vurgu renginde). Şantiye gece çalışıyor:
 * projektör kuleleri, konteyner pencereleri ve araç farları sahneyi aydınlatır. Işıklar açılışta bir kez pişirilir.
 */

export type Vec3 = readonly [number, number, number];

/** Malzeme renkleri (sRGB). Gece sahnesi olduğu için ışık almayan yüzeyler bunların çok koyusu görünür. */
export const PALETTE = {
  concrete: '#a9a59c',
  concreteDark: '#7d7a73',
  steel: '#98a0a8',
  steelDark: '#565d64',
  galvanized: '#b9bec2',
  craneYellow: '#e9ad2a',
  craneCab: '#d9d6cc',
  excavator: '#e3992a',
  transformer: '#7c8b84',
  porcelain: '#8f4a32',
  containerBlue: '#3e5d80',
  containerWhite: '#d9d6ce',
  solarCell: '#1c2b4f',
  solarFrame: '#b6bbc0',
  turbine: '#e8e8e4',
  wood: '#93693f',
  woodDark: '#6a4a2c',
  cable: '#24262a',
  hiVis: '#ff7a1a',
  hiVisYellow: '#d8e83a',
  helmet: '#f1f0ea',
  skin: '#b98665',
  trousers: '#2c3440',
  dark: '#2a2c30',
  tire: '#19191b',
  cone: '#ff5b1e',
  white: '#ebeae5',
  barrierRed: '#c9362a',
  toilet: '#2f6fb3',
  glass: '#1a2230',
  dirt: '#5d4b3a',
  gravel: '#8a867e',
  /** Pano ve hücre gövdesi (açık gri), kapak ve kaide tonları. */
  cabinet: '#d4d3cc',
  cabinetDoor: '#c2c1b9',
  cabinetDark: '#5f656b',
  copper: '#b8733a',
  /** Kuru tip trafonun döküm reçine sargıları. */
  resin: '#5b6770',
  plaster: '#c9c4b8',
  brick: '#9c5e45',
  kiosk: '#bab5a9',
  kioskDoor: '#5d656d',
  sheetMetal: '#7f8c86',
  canopy: '#d6a12e',
  signYellow: '#f2c21b',
  cardboard: '#a9875a',
  battery: '#3b3f44',
  terminalRed: '#a8392a',
  /** Yalıtkan eldiven, mat ve fiberglas istaka. */
  glove: '#e2a91d',
  gloveOrange: '#d66a1f',
  mat: '#2c2f33',
  hotStick: '#e39a1c',
  firstAid: '#2f8f5b',
  roofPanel: '#9aa3a8',
  forklift: '#e2b02e',
} as const;

/**
 * Yüzey türleri (malzeme yanıtı). Renk ve ışık köşeye pişer; yansıma ise ekran kartında, bakış yönüne göre hesaplanır
 * (`siteSurface.ts`): kamera dönünce metal parlar, cam göğü yansıtır, beton mat kalır.
 * reflect: dik bakışta yansıtma (boya ve plastik ≈0.04, metal yüksek), gloss: parlaklık (0 mat, 1 ayna gibi),
 * wear: yakından görülen kenar aşınması ve kırıkların şiddeti.
 */
export const FINISHES = {
  paint: { reflect: 0.045, gloss: 0.5, wear: 0.55 },
  metal: { reflect: 0.3, gloss: 0.42, wear: 0.15 },
  darkMetal: { reflect: 0.16, gloss: 0.38, wear: 0.35 },
  concrete: { reflect: 0.02, gloss: 0.12, wear: 0.45 },
  glass: { reflect: 0.06, gloss: 0.9, wear: 0 },
  glaze: { reflect: 0.05, gloss: 0.8, wear: 0.05 },
  plastic: { reflect: 0.04, gloss: 0.56, wear: 0.15 },
  rubber: { reflect: 0.03, gloss: 0.3, wear: 0 },
  wood: { reflect: 0.02, gloss: 0.14, wear: 0.35 },
  copper: { reflect: 0.42, gloss: 0.5, wear: 0.1 },
  matte: { reflect: 0.015, gloss: 0.04, wear: 0 },
} as const;
export type Finish = keyof typeof FINISHES;

/**
 * Yansımanın genel ayarları. specular: genel yansıma şiddeti, clamp: bir pikseldeki yansımanın üst sınırı (parlama
 * patlamasın), edgeWidth: yakın plandaki kenar pahı (m), grime: yüzlerin dibindeki kir (koyulaşma oranı), bounce:
 * projektör havuzundan yapıların alt ve yan yüzlerine sıçrayan ışık (zeminin yansıtma oranı).
 * env: gökyüzünün (üst), ufuk pusunun ve aydınlık zeminin (alt) yansımadaki rengi (sRGB).
 */
export const SHEEN = {
  specular: 0.85,
  clamp: 2.5,
  edgeWidth: 0.018,
  grime: 0.22,
  bounce: 0.14,
  env: { sky: '#1d2433', horizon: '#4a3a30', ground: '#2a2520' },
};

/**
 * Ayrıntı katmanı (LOD): cıvata, menteşe, kaldırma kulağı gibi küçük parçalar bölge bölge (cell m'lik kareler) ayrı
 * ağlarda durur, kamera bölgeye distance m'den yakınken çizilir. Açılış bakışında (≈150 m) hiçbiri çizilmez.
 */
export const DETAIL = { cell: 24, distance: 80 };

/**
 * Islak zemin: su birikintileri ve tekerlek izleri projektörleri yansıtır. darken: ıslak toprağın koyulaşması,
 * glint: lamba yansımasının şiddeti, ripple: su yüzeyindeki kırışıklığın yansımayı kırma oranı.
 */
export const WET = { darken: 0.45, glint: 0.9, ripple: 0.035 };

/** Zemin dokusunun renkleri (sRGB). */
export const GROUND_COLORS = {
  earth: '#66584a',
  earthDark: '#54483c',
  grass: '#4a5440',
  gravel: '#9c978e',
  asphalt: '#3a3c40',
  concrete: '#b0aca3',
  trench: '#1d1812',
  spoil: '#75614c',
  track: '#4f463d',
  puddle: '#252b35',
  /** Çimenin açık ve koyu tutamları, kuru ot. */
  grassLight: '#5e6a4a',
  grassDark: '#3b4534',
  straw: '#6f6a4c',
  /** Taşlar ve ıslak toprak. */
  stone: '#8f8a80',
  wet: '#3d342b',
} as const;

/** Bitki örtüsü ve kayalar (sRGB): birkaç ton, her örnek bunlardan biriyle boyanır. */
export const NATURE = {
  conifer: ['#2c4537', '#334d3c', '#28402f'],
  broadleaf: ['#3e5634', '#4a5d37', '#37502f'],
  bush: ['#42553a', '#4d5a3a', '#3a4c34'],
  trunk: '#4a3a2c',
  tuft: ['#5f6c44', '#6c6f48', '#556340'],
  rock: ['#7f7a72', '#6e665c', '#8a8378'],
} as const;

/**
 * Arazi: şantiyenin çevresi düz, uzaklaştıkça hafif tepelere döner. flat: düz kalan dikdörtgen (x0, x1, z0, z1),
 * rise: dikdörtgenden bu uzaklığa kadar yumuşakça yükselir, height: tepelerin uzaklığa göre boyu (taban + metre
 * başına), wavelength: tepelerin genişliği (m). corridor: enerji hattının altı düz kalır (yarım genişlik).
 */
export const TERRAIN = {
  flat: { x0: -86, x1: 80, z0: -126, z1: 54 },
  rise: 90,
  height: { base: 8, perMeter: 0.08 },
  wavelength: 110,
  corridor: 16,
};

/**
 * Boya renginden yüzey türü: modellerdeki yüzlerce parça ayrı ayrı işaretlenmez, rengi hangi malzemeyi anlatıyorsa o
 * türle yansır. Listede olmayan renk boyalı yüzeydir; parça kendi türünü `finish` ile ayrıca verebilir.
 */
const FINISH_BY_PAINT: ReadonlyMap<string, Finish> = new Map<string, Finish>([
  ...([PALETTE.galvanized, PALETTE.steel, PALETTE.solarFrame] as const).map((paint) => [paint, 'metal'] as const),
  ...([PALETTE.steelDark, PALETTE.cabinetDark, PALETTE.dark] as const).map((paint) => [paint, 'darkMetal'] as const),
  ...([PALETTE.concrete, PALETTE.concreteDark, PALETTE.plaster, PALETTE.kiosk, PALETTE.gravel, PALETTE.brick, '#a9a498', ...NATURE.rock] as const).map(
    (paint) => [paint, 'concrete'] as const,
  ),
  ...([PALETTE.glass, PALETTE.solarCell, '#33497a'] as const).map((paint) => [paint, 'glass'] as const),
  ...([PALETTE.porcelain, PALETTE.resin, '#7f3a28', '#46525a'] as const).map((paint) => [paint, 'glaze'] as const),
  ...([PALETTE.tire, PALETTE.mat, PALETTE.cable, PALETTE.glove, PALETTE.gloveOrange, '#2b2d31'] as const).map((paint) => [paint, 'rubber'] as const),
  ...([PALETTE.wood, PALETTE.woodDark, PALETTE.cardboard] as const).map((paint) => [paint, 'wood'] as const),
  [PALETTE.copper, 'copper'],
  ...([PALETTE.cone, PALETTE.barrierRed, PALETTE.toilet, PALETTE.helmet, PALETTE.white, PALETTE.hotStick] as const).map(
    (paint) => [paint, 'plastic'] as const,
  ),
  ...(
    [
      PALETTE.dirt,
      PALETTE.trousers,
      PALETTE.skin,
      PALETTE.hiVis,
      PALETTE.hiVisYellow,
      PALETTE.canopy,
      '#c08f24',
      NATURE.trunk,
      ...NATURE.conifer,
      ...NATURE.broadleaf,
      ...NATURE.bush,
      ...NATURE.tuft,
    ] as const
  ).map((paint) => [paint, 'matte'] as const),
]);

export function finishOf(paint: unknown): Finish {
  return (typeof paint === 'string' && FINISH_BY_PAINT.get(paint.toLowerCase())) || 'paint';
}

/** Kendinden ışıklı yüzeyler: renk ve parlaklık çarpanı (1'in üstü ton eşlemede yumuşakça doyar). */
export const EMISSIVE = {
  window: { color: '#ffc98a', strength: 2.4 },
  lampFace: { color: '#fff0d4', strength: 9 },
  headlight: { color: '#fff4e0', strength: 7 },
  tailLight: { color: '#ff2a12', strength: 3 },
  screen: { color: '#9fd0ff', strength: 1.6 },
} as const;

/** Vurgu rengi (tokens.css --color-accent ile aynı): yalnızca akım. */
export const ACCENT = '#e24532';

/** Ortam ışığı: gökyüzü ve yer yansıması (doğrusal renk), ay ışığının yönü ve rengi. */
export const AMBIENT = {
  sky: [0.05, 0.062, 0.1] as Vec3,
  ground: [0.018, 0.016, 0.014] as Vec3,
  moonColor: [0.11, 0.13, 0.19] as Vec3,
  // Ay sol arkadan: gölgeler kameraya doğru, sağ öne düşer.
  moonDirection: [-0.55, 0.72, -0.42] as Vec3,
};

/** Arka plan ve sis rengi: ufukta şehir ışıklarının pusu. */
export const SKY = {
  fog: '#10141b',
  fogNear: 200,
  fogFar: 460,
  horizonGlow: '#3a2a22',
};

/**
 * Pişirilen ışıklar. Projektör kuleleri (`tower: true`) sahneye bir de model ve görünür ışık konisi olarak girer.
 * position: lambanın yeri, target: baktığı nokta (yoksa her yöne yayan nokta ışık), outer/inner: koninin yarı açıları.
 */
export type BakedLight = {
  position: Vec3;
  target?: Vec3;
  color: string;
  intensity: number;
  range: number;
  outer?: number;
  inner?: number;
  tower?: boolean;
};

const FLOOD_COLOR = '#ffd6a0';
const FLOOD_INTENSITY = 300;
const FLOOD_RANGE = 36;
const FLOOD_HEIGHT = 9.2;

/** Projektör kulesi: lambanın yeri (yükseklik ortak), baktığı nokta, koninin açıları ve şiddet çarpanı. */
function flood(x: number, z: number, target: Vec3, scale = 1, outer = 52, inner = 22): BakedLight {
  return { position: [x, FLOOD_HEIGHT, z], target, color: FLOOD_COLOR, intensity: FLOOD_INTENSITY * scale, range: FLOOD_RANGE, outer, inner, tower: true };
}

export const LIGHTS: readonly BakedLight[] = [
  // Şalt sahası (OG ekipmanları) ve güç trafosu.
  flood(-47, -38, [-32, 0, -49]),
  flood(-13, -34.2, [-18, 0, -46], 0.9),
  // Dağıtım transformatörleri.
  flood(-4, -45, [-4, 0, -53], 0.8, 50, 20),
  // Trafo merkezi binasının önü (hücreler ve akü odası içeriden de aydınlanır).
  flood(7, -8, [4, 0, -24], 0.9),
  // Köşkler ve vincin indirdiği köşkün temeli.
  flood(31, -18, [32, 0, -29], 0.9),
  // Panolar.
  flood(11, 8, [8, 0, 1], 0.85, 50, 20),
  // Kablo makarası sahası.
  flood(37, 21, [27, 0, 8], 0.9, 50, 20),
  // Güneş tarlası: ön ve arka sıralar.
  flood(45, 31, [54, 0, 13], 0.9, 50, 20),
  flood(44.5, -2, [54, 0, -12], 0.9, 50, 20),
  // Kablo kanalı, ek çadırı ve ekskavatör.
  flood(-15, 17, [-12, 0, 4], 1, 54, 24),
  // Kamp ve güvenlik istasyonu.
  flood(-32, 15, [-37, 0, 2], 0.95, 50, 20),
  // Vinç tabanı.
  flood(9, -51, [18, 0, -47], 0.7, 50, 20),
  // Arka saha: kanat taşıyan tır.
  flood(20, -59, [27, 0, -68], 0.8, 50, 20),
  // Trafo merkezi binasının içi: tavan lambaları (sıcak beyaz, kısa menzilli).
  { position: [0, 3.4, -24], color: '#ffe6c4', intensity: 34, range: 11 },
  { position: [11, 3.4, -24], color: '#ffe6c4', intensity: 26, range: 8 },
  // Konteyner kapı lambaları (sıcak, kısa menzilli).
  { position: [-43.65, 2.35, -8.4], color: '#ffb46a', intensity: 9, range: 10 },
  { position: [-43.65, 4.95, -8.4], color: '#ffb46a', intensity: 6, range: 9 },
  // Köşk kapı lambası.
  { position: [33, 2.6, -27.4], color: '#ffc98a', intensity: 6, range: 8 },
  // Kamyonetin farları: kapıdan içeri bakar.
  { position: [-2.6, 0.9, 27.7], target: [-2.6, 0, 14], color: '#fff2dc', intensity: 110, range: 22, outer: 26, inner: 10 },
];

/** Yerleşim. Değiştirirken kablo ve hat güzergâhları da bu değerlerden türer. */
export const LAYOUT = {
  /**
   * Çit: x ve z sınırları, ön kenardaki kapı aralığı (x). Arka kenar -44'ten -76'ya çekildi (kullanıcı isteği,
   * 23 Aralık 2026: şantiye arkaya doğru genişlesin), bölgeler yeni derinliğe dağıtıldı.
   */
  fence: { x0: -66, x1: 62, z0: -76, z1: 34, gate: [-7, 2] as const },
  /** Şalt sahasının çakıl zemini. */
  yard: { x0: -44, x1: -9, z0: -60, z1: -36 },
  /** Enerji nakil direği (kafes kule) ve uzaktaki ikincisi. */
  pylon: [-58, 0, -51] as Vec3,
  /**
   * Uzak direk açılış kadrajında görünsün diye geride, türbinin solunda (kullanıcı isteği, Aralık 2026). Hat bu yüzden
   * çaprazlama geriye gider: direk hatta dik dursun diye döndürülür (derece), hat ondan sonra `lineOut` yönünde ufka uzar.
   */
  farPylon: [-104, 0, -94] as Vec3,
  farPylonYaw: -43,
  lineOut: [-0.73, -0.68] as const,
  /** Hattın girdiği portal (iki kafes sütun ve kiriş, z boyunca). */
  gantry: [-40, 0, -51] as Vec3,
  /** Fazların z konumları (portal ve direk), teçhizat sırasındaki daralmış konumları. */
  phaseZ: [-55.5, -51, -46.5] as const,
  busZ: [-53.5, -51, -48.5] as const,
  /** Kurulmakta olan ikinci fider: fazların z konumları (iletkenleri henüz çekilmedi). */
  busZ2: [-43.5, -41, -38.5] as const,
  /** Teçhizat sırası (x): parafudr, ayırıcı, kesici. */
  equipmentX: [-35, -31, -27] as const,
  /** Güç trafosunun gövde merkezi (taban y=0); ikinci fiderin boş temeli bunun önünde. */
  transformer: [-18, 0, -51] as Vec3,
  secondPlinth: [-18, 0, -41] as Vec3,
  /** Teslim alınmış dağıtım transformatörleri (kızaklarda): hermetik, genleşme depolu, kuru tip. */
  distribution: [-4, 0, -53] as Vec3,
  /** Trafo merkezi binası (çatısı henüz kapanmamış): merkez, iç ölçüler (x, z), OG odası ile kontrol odası arası (x). */
  substation: { center: [4, 0, -24] as Vec3, width: 20, depth: 10, partition: 8 },
  /** Köşk sahası: bitmiş beton köşk, sac köşk ve vincin indirdiği prefabrik köşkün temeli. */
  kiosks: { monoblock: [33, 0, -29] as Vec3, sheetMetal: [41.5, 0, -29] as Vec3, plinth: [24.5, 0, -29] as Vec3 },
  /** Kule vinç. */
  crane: [18, 0, -47] as Vec3,
  /** Rüzgâr türbini (çitin dışında, arkada). */
  turbine: [-66, 0, -110] as Vec3,
  /** Güneş tarlası: tabla sıraları x boyunca, panel sayısı, sıraların z konumları; son sıra yarım kurulu. */
  solar: { x0: 47, columns: 6, moduleWidth: 2.2, rows: [-17, -7, 3, 13, 23] as const, installedInLastRow: 3 },
  /** Kablo kanalı güzergâhı (trafo merkezinden ekskavatöre). */
  trench: [
    [-4, 0, -18.5],
    [-5, 0, -3],
    [-9, 0, 3],
    [-15, 0, 7.5],
    [-22, 0, 9],
  ] as readonly Vec3[],
  /** Kanalda kablonun döşendiği kısım: güzergâhın bu oranına kadar. */
  cableLaid: 0.7,
  excavator: [-26.2, 0, 9.9] as Vec3,
  /** Kablo ek çadırı (kanalın üstünde) ve kablo başlığı sehpası. */
  jointTent: [-7.2, 0, 0.2] as Vec3,
  terminationStand: [-14, 0, -1] as Vec3,
  /** Kablo makarası sahası (sol ön köşe, makaralar x ve z boyunca dizilir). */
  drumYard: [19, 0, 1] as Vec3,
  /** Panolar: paletteki dizi (sol ucu) ve forkliftin yeri. */
  panels: [4.5, 0, 2.5] as Vec3,
  forklift: [15, 0, 4.5] as Vec3,
  /** Elektriksel güvenlik istasyonu (kampın yanında). */
  safety: [-36, 0, 6] as Vec3,
  containers: [-46, 0, -10] as Vec3,
  pickup: [-2.6, 0, 30] as Vec3,
  bladeTruck: [28, 0, -68] as Vec3,
} as const;

/**
 * Çitin dışında şantiyeyi dolaşan toprak yol (kullanıcı isteği, 14 Aralık 2026: "yaşayan bir ortam"): çitten bu
 * uzaklıkta (m), köşeleri yuvarlatılmış kapalı halka; genişliği. Üstünde arazi araçları gezer (`siteVehicles.ts`).
 */
export const PERIMETER_ROAD = { margin: 11, radius: 10, width: 6 };

/** Vincin kancasındaki prefabrik köşkün tabanı, kanca pivotunun altında (m). */
export const KIOSK_LOAD_DROP = 5.8;

/** Şantiyedeki ürün grupları: dilden bağımsız tek kaynak `content/siteProducts.ts`. */
export { SITE_PRODUCTS, type SiteProduct } from '../../../../content/siteProducts';

/**
 * Sahnedeki işler: tıklanmaz, kendiliğinden olur (kullanıcı isteği, Aralık 2026). Her iş kendi saatiyle, ötekilerden
 * bağımsız döner, bu yüzden zaman zaman ikisi üst üste gelir (örtüşmeli, kullanıcı kararı). first: açılıştan sonra ilk
 * başlayışı (sn), gap: bitişinden sonraki bekleme aralığı (sn, her seferinde bu aralıkta rastgele). maxConcurrent: aynı
 * anda en çok kaç iş; dolunca sırası gelen iş bekler. Hareketler gerçek hızına yakın ve ölçülüdür.
 */
export const ACTIONS = {
  maxConcurrent: 2,
  items: {
    crane: { first: 4, gap: [14, 24] },
    excavator: { first: 9, gap: [10, 18] },
    solar: { first: 14, gap: [18, 30] },
    transformer: { first: 20, gap: [20, 32] },
    turbine: { first: 26, gap: [16, 28] },
    pylon: { first: 32, gap: [18, 30] },
  },
} as const;
export type SiteAction = keyof typeof ACTIONS.items;

/** Kamera. Ekran oranına göre yatay ekrandaki değerlerle dik telefondaki değerler arasında karıştırılır. */
export const CAMERA = {
  /** Bakılan nokta. Yüksekte: arkadaki enerji nakil direkleri tepeleriyle birlikte kadraja girer. */
  target: [-2, 6, -10] as Vec3,
  /** Sahnenin sağdan bakış açısı (y ekseni etrafında). */
  yaw: 22,
  /**
   * Ufka göre aşağı bakış: [yatay ekran, dik ekran]. Açılış görüntüsü, fareyle yukarı sürüklenebilen en alçak
   * bakıştır (kullanıcı isteği, Aralık 2026: ufuk ve tepeler görünsün); sürükleme yalnızca daha dik bakışa açar.
   * Şantiye büyüyünce (Aralık 2026) yükseltildi, ardından kullanıcı isteğiyle (14 Aralık 2026: "daha yukarıdan ve
   * daha geniş") kuşbakışına yaklaştı: ön sıradaki yapılar arkadakileri örtmez, bölgeler ayrı ayrı okunur.
   */
  pitch: [21, 27] as const,
  /** Dikey görüş açısı: [yatay ekran, dik ekran]. */
  fov: [30, 44] as const,
  /** Hedef noktasında ekrana sığması istenen yarım genişlik: [yatay ekran, dik ekran]. */
  halfWidth: [66, 33] as const,
  /** Hedef noktasında ekrana sığması istenen yarım yükseklik (çok geniş ekranda direklerin tepesi kesilmesin). */
  halfHeight: [33, 0] as const,
  distance: { min: 70, max: 240 },
  /** Sürükleme: piksel başına dönüş, sınır (yumuşak), açılış bakışından aşağı doğru en çok ek eğim (yalnızca fare). */
  dragYaw: 0.22,
  yawLimit: 70,
  pitchLimit: 18,
  /** İmleçle küçük bakış kayması. */
  parallaxYaw: 2.2,
  parallaxPitch: 1.4,
  /** Boşta yavaş salınım: genlik ve periyot (sn), kullanıcı bıraktıktan sonra bekleme (sn). */
  idleSway: 5,
  idlePeriod: 46,
  idleResume: 4,
  /** Açılışta kameranın geldiği uzaklık çarpanı ve ek eğim; süresi (sn). */
  introDistance: 1.32,
  introPitch: 9,
  introDuration: 2.6,
} as const;

/**
 * Ürün grubuna yaklaşma. pitch: yaklaşınca aşağı bakış (çatısız binanın içi görünsün), fill: grubun kapladığı
 * çerçevenin ekranın boş kalan kısmına oranı, minDistance: en yakın mesafe (m), yawLimit: yaklaşırken açılış
 * yönünden en çok sapma (grubun arkası değil önü görünsün), smoothing: kameranın hedefe süzülme hızı (1/sn; büyük
 * olan hızlı), dim: seçim varken diğer her şeyin parlaklığı. Üstüne gelme vurgusu kullanıcı isteğiyle (14 Aralık 2026: "çok
 * belli olmuyor") güçlendi, köşe işaretleri kalınlaştı. Üstüne gelmede gerisi kararmaz, yalnızca grup aydınlanır
 * (23 Aralık 2026, kullanıcı kararı: sahne zaten karanlık).
 */
export const FOCUS = {
  pitch: 32,
  fill: 0.62,
  minDistance: 16,
  yawLimit: 38,
  smoothing: 2.6,
  dim: 0.42,
  /** Üstüne gelinen grubun parlaklık artışı: gerisi kararmadığı için ayrışma yalnızca bundan gelir. */
  hover: 1.1,
  selected: 0.18,
  /** Zemindeki köşe işaretlerinin kalınlığı ve en uzun kolu (m): kamera uzakta, ince çizgi kaybolur. */
  bracketWidth: 0.5,
  bracketLength: 4.5,
} as const;

/** Akım: hat boyunca darbelerin hızı (m/sn), aralığı (m), olağan ve trafo devreye girerken parlaklığı. */
export const CURRENT = {
  speed: 9,
  spacing: 15,
  energy: 0.75,
  surge: 1.3,
  radius: 0.16,
};

/**
 * Ton eşleme pozlaması (ACES). Sahne genel olarak koyu ya da parlak bulunursa buradan ayarlanır. 0.9'du, kullanıcı
 * isteğiyle (14 Aralık 2026: "genel aydınlık biraz artsın") 1.15.
 */
export const EXPOSURE = 1.15;

/** Kare hızı: boşta (yalnızca küçük döngüler) ve etkileşimde. */
export const FRAME_RATE = { idle: 30, active: 60 };
