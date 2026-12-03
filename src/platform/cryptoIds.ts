import { randomUUID } from 'expo-crypto';

import { createIdAdapter } from './ids';

/** The app's IdAdapter, backed by the native secure random source. */
export const cryptoIds = createIdAdapter(() => randomUUID());
