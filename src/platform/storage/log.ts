// Codes only (R-PV-12): no path, SQL value or record text ever reaches a log.

export type StorageLog = (code: string) => void;

export const devLog: StorageLog = (code) => {
  if (__DEV__) console.warn('[storage] ' + code);
};
