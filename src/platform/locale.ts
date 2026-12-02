import { getLocales } from 'expo-localization';

/** The device region code (for example "GB"), or null when the device gives none. */
export function getDeviceRegion(): string | null {
  const region = getLocales()[0]?.regionCode;
  return typeof region === 'string' && region !== '' ? region : null;
}
