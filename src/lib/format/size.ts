import type { TFunction } from 'i18next'

/** Étiquette de la taille unique (foulards, casquettes) dans le référentiel des tailles. */
const ONE_SIZE = 'UNIQUE'

/** « S », « M »… ne se traduisent pas ; la taille unique, si (« Unique » / « One size »). */
export function sizeName(label: string, t: TFunction): string {
  return label === ONE_SIZE ? t('product.oneSize') : label
}
