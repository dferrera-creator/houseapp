import { getRequestConfig } from 'next-intl/server';

export const LOCALE = 'es-MX';
export const TIME_ZONE = 'America/Mexico_City';

export default getRequestConfig(async () => ({
  locale: LOCALE,
  timeZone: TIME_ZONE,
  messages: (await import(`../../messages/${LOCALE}.json`)).default,
}));
