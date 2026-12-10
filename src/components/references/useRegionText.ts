import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { HEADQUARTERS_PROVINCE, isCountryKey, isProvinceKey, type RegionKey } from '../../content/references';

/**
 * Bölgenin adı ve (varsa) kısa notu: Ankara'da "merkez ofisimizin bulunduğu il", ülkelerde "yurt dışı", konumu
 * belirtilmeyenlerde açıklama. Diğer illerde not yoktur. Haritanın penceresi ve düğmeleri aynı metni kullanır.
 */
export function useRegionText() {
  const { t } = useTranslation('references');

  const name = useCallback(
    (key: RegionKey) => (isCountryKey(key) ? t(`countries.${key}.name`) : t(`regions.${key}`)),
    [t],
  );

  const meta = useCallback(
    (key: RegionKey): string | null => {
      if (isCountryKey(key)) return t('map.abroad');
      if (!isProvinceKey(key)) return t('map.unlocated');
      if (key === HEADQUARTERS_PROVINCE) return t('map.headquarters');
      return null;
    },
    [t],
  );

  return { name, meta };
}
