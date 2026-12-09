import { GRID_PHASES } from '../../../content/footer';
import styles from './Footer.module.css';

// Bir periyodun SVG birimi, şeritte görünen periyot sayısı ve periyot başına örnek nokta sayısı.
const PERIOD = 100;
const HEIGHT = 100;
// Genlik yüksekliğin yarısından küçüktür: girişteki taşma ve çizgi kalınlığı için pay.
const AMPLITUDE = 34;
const VISIBLE_PERIODS = 6;
const SAMPLES = 24;

/**
 * Bir fazın dalgası. Şeridin iki katı uzunluktadır: yarısı kadar kayıp başa dönünce desen aynı yere oturur.
 * Fazlar arasında 120° (periyodun üçte biri) fark vardır.
 */
function wavePath(phaseIndex: number): string {
  const shift = (phaseIndex * 2 * Math.PI) / GRID_PHASES.length;
  const points: string[] = [];
  for (let index = 0; index <= VISIBLE_PERIODS * 2 * SAMPLES; index += 1) {
    const x = (index * PERIOD) / SAMPLES;
    const y = HEIGHT / 2 - AMPLITUDE * Math.sin((x / PERIOD) * 2 * Math.PI - shift);
    points.push(`${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return `M${points.join('L')}`;
}

const WAVES = GRID_PHASES.map((phase, index) => ({ phase, d: wavePath(index) }));
const VIEW_BOX = `0 0 ${PERIOD * VISIBLE_PERIODS * 2} ${HEIGHT}`;

/** Üç faz dalgası ve girişte dalgalardan önce çekilen düz "Akım" hattı. Süstür, anlamı şeridin etiketindedir. */
export function PhaseWave() {
  return (
    <div className={styles.wave} aria-hidden="true">
      <span className={styles.waveLine} data-wave-line />
      <div className={styles.waveAmplitude} data-wave-amplitude>
        <svg className={styles.waveTrack} viewBox={VIEW_BOX} preserveAspectRatio="none" data-wave-track>
          {/* L3 en altta, vurgu renkli L1 en üstte çizilir. */}
          {[...WAVES].reverse().map(({ phase, d }) => (
            <path key={phase} className={styles.wavePath} d={d} data-phase={phase} vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
      </div>
    </div>
  );
}
