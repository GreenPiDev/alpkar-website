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
} as const;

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
  flat: { x0: -52, x1: 48, z0: -64, z1: 40 },
  rise: 80,
  height: { base: 7, perMeter: 0.085 },
  wavelength: 95,
  corridor: 16,
};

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
  fogNear: 95,
  fogFar: 250,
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
const FLOOD_RANGE = 34;
const FLOOD_HEIGHT = 9.2;

export const LIGHTS: readonly BakedLight[] = [
  // Şalt sahası.
  { position: [-21, FLOOD_HEIGHT, -1], target: [-9, 0, -9], color: FLOOD_COLOR, intensity: FLOOD_INTENSITY, range: FLOOD_RANGE, outer: 52, inner: 22, tower: true },
  // Trafo ve şalt binası.
  { position: [10, FLOOD_HEIGHT, 3], target: [2, 0, -6], color: FLOOD_COLOR, intensity: FLOOD_INTENSITY, range: FLOOD_RANGE, outer: 52, inner: 22, tower: true },
  // Kablo kanalı ve ekskavatör.
  { position: [-17, FLOOD_HEIGHT, 21], target: [-7, 0, 12], color: FLOOD_COLOR, intensity: FLOOD_INTENSITY, range: FLOOD_RANGE, outer: 50, inner: 20, tower: true },
  // Güneş tarlası.
  { position: [31, FLOOD_HEIGHT, 21], target: [20, 0, 8], color: FLOOD_COLOR, intensity: FLOOD_INTENSITY, range: FLOOD_RANGE, outer: 50, inner: 20, tower: true },
  // Vinç tabanı ve kanat taşıyıcı.
  { position: [24, FLOOD_HEIGHT, -14], target: [14, 0, -20], color: FLOOD_COLOR, intensity: FLOOD_INTENSITY * 0.85, range: FLOOD_RANGE, outer: 52, inner: 22, tower: true },
  // Konteyner kapı lambaları (sıcak, kısa menzilli).
  { position: [-25.65, 2.35, 5.6], color: '#ffb46a', intensity: 9, range: 10 },
  { position: [-25.65, 4.95, 5.6], color: '#ffb46a', intensity: 6, range: 9 },
  // Şalt binasının kapı lambası.
  { position: [6, 2.8, -0.6], color: '#ffc98a', intensity: 8, range: 9 },
  // Kamyonetin farları: kapıdan içeri bakar.
  { position: [-2.6, 0.9, 25.2], target: [-2.6, 0, 12], color: '#fff2dc', intensity: 110, range: 22, outer: 26, inner: 10 },
];

/** Yerleşim. Değiştirirken kablo ve hat güzergâhları da bu değerlerden türer. */
export const LAYOUT = {
  /** Çit: x ve z sınırları, ön kenardaki kapı aralığı (x). */
  fence: { x0: -38, x1: 38, z0: -30, z1: 26, gate: [-7, 2] as const },
  /** Şalt sahasının çakıl zemini. */
  yard: { x0: -18, x1: 10, z0: -16, z1: -3 },
  /** Enerji nakil direği (kafes kule) ve uzaktaki ikincisi. */
  pylon: [-32, 0, -10] as Vec3,
  /**
   * Uzak direk açılış kadrajında görünsün diye geride, türbinin solunda (kullanıcı isteği, Aralık 2026). Hat bu yüzden
   * çaprazlama geriye gider: direk hatta dik dursun diye döndürülür (derece), hat ondan sonra `lineOut` yönünde ufka uzar.
   */
  farPylon: [-75, 0, -50] as Vec3,
  farPylonYaw: -43,
  lineOut: [-0.73, -0.68] as const,
  /** Hattın girdiği portal (iki kafes sütun ve kiriş, z boyunca). */
  gantry: [-14, 0, -10] as Vec3,
  /** Fazların z konumları (portal ve direk), teçhizat sırasındaki daralmış konumları. */
  phaseZ: [-14.5, -10, -5.5] as const,
  busZ: [-12.5, -10, -7.5] as const,
  /** Teçhizat sırası (x): parafudr, ayırıcı, kesici. */
  equipmentX: [-11, -8, -5] as const,
  /** Güç trafosunun gövde merkezi (taban y=0). */
  transformer: [1.2, 0, -10] as Vec3,
  /** Şalt binası. */
  switchgear: [6, 0, -3] as Vec3,
  /** Kule vinç. */
  crane: [15, 0, -18] as Vec3,
  /** Rüzgâr türbini (çitin dışında, arkada). */
  turbine: [-40, 0, -48] as Vec3,
  /** Güneş tarlası: tabla sıraları x boyunca, panel sayısı, sıraların z konumları; son sıra yarım kurulu. */
  solar: { x0: 12, columns: 7, moduleWidth: 2.2, rows: [-1, 5, 11, 17] as const, installedInLastRow: 3 },
  /** Kablo kanalı güzergâhı (şalt binasından ekskavatöre). */
  trench: [
    [8.5, 0, 0.5],
    [6, 0, 6],
    [-1, 0, 10.5],
    [-8, 0, 12.5],
  ] as readonly Vec3[],
  /** Kanalda kablonun döşendiği kısım: güzergâhın bu oranına kadar. */
  cableLaid: 0.62,
  excavator: [-12.2, 0, 13.4] as Vec3,
  containers: [-28, 0, 4] as Vec3,
  pickup: [-2.6, 0, 27.5] as Vec3,
  bladeTruck: [22, 0, -25.5] as Vec3,
} as const;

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
  target: [-1, 6, -5] as Vec3,
  /** Sahnenin sağdan bakış açısı (y ekseni etrafında). */
  yaw: 24,
  /**
   * Ufka göre aşağı bakış: [yatay ekran, dik ekran]. Açılış görüntüsü, fareyle yukarı sürüklenebilen en alçak
   * bakıştır (kullanıcı isteği, Aralık 2026: ufuk ve tepeler görünsün); sürükleme yalnızca daha dik bakışa açar.
   */
  pitch: [7.5, 16] as const,
  /** Dikey görüş açısı: [yatay ekran, dik ekran]. */
  fov: [30, 44] as const,
  /** Hedef noktasında ekrana sığması istenen yarım genişlik: [yatay ekran, dik ekran]. */
  halfWidth: [37, 17] as const,
  /** Hedef noktasında ekrana sığması istenen yarım yükseklik (çok geniş ekranda direklerin tepesi kesilmesin). */
  halfHeight: [19.5, 0] as const,
  distance: { min: 48, max: 118 },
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

/** Akım: hat boyunca darbelerin hızı (m/sn), aralığı (m), olağan ve trafo devreye girerken parlaklığı. */
export const CURRENT = {
  speed: 9,
  spacing: 15,
  energy: 0.75,
  surge: 1.3,
  radius: 0.16,
};

/** Ton eşleme pozlaması (ACES). Sahne genel olarak koyu ya da parlak bulunursa buradan ayarlanır. */
export const EXPOSURE = 0.9;

/** Kare hızı: boşta (yalnızca küçük döngüler) ve etkileşimde. */
export const FRAME_RATE = { idle: 30, active: 60 };
