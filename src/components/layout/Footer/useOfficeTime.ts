import { useEffect, useMemo, useState } from 'react';
import { OFFICE_TIME_ZONE } from '../../../content/footer';

const MINUTE = 60_000;

/**
 * Firmanın saat dilimindeki şimdiki saatin parçaları (aktif dilin biçimiyle: TR 14:32, EN 2:32 PM).
 * Dakika dönünce yenilenir. Telif satırındaki yıl da buradan gelir.
 */
export function useOfficeTime(locale: string): { parts: Intl.DateTimeFormatPart[]; iso: string; year: number } {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let interval: number | undefined;
    // İlk yenileme dakikanın başına hizalanır, sonra dakikada bir.
    const timeout = window.setTimeout(() => {
      setNow(new Date());
      interval = window.setInterval(() => setNow(new Date()), MINUTE);
    }, MINUTE - (Date.now() % MINUTE));

    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, []);

  const formatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: OFFICE_TIME_ZONE }),
    [locale],
  );

  return { parts: formatter.formatToParts(now), iso: now.toISOString(), year: now.getFullYear() };
}
