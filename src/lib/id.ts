import * as Crypto from 'expo-crypto';

export const uid = (): string => Crypto.randomUUID();
