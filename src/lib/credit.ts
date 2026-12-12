import { t } from '../i18n';

/** Wie de foto maakte, zoals onder een recept getoond. */
export const creditText = (credit: string) => (credit === 'AI' ? t('Plaatje gemaakt door AI') : t('Foto: {wie}', { wie: credit }));
