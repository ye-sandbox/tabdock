export interface PasswordGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  digits: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export interface PasswordStrength {
  label: 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  tone: 'danger' | 'warning' | 'success';
  segments: 1 | 2 | 3 | 4;
  entropyBits: number;
}

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 64;
export const PASSWORD_LENGTH_PRESETS = [16, 24, 32] as const;

export const DEFAULT_PASSWORD_OPTIONS: PasswordGeneratorOptions = {
  length: 20,
  uppercase: true,
  lowercase: true,
  digits: true,
  symbols: true,
  excludeAmbiguous: false,
};

const UPPERCASE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWERCASE_CHARS = 'abcdefghijklmnopqrstuvwxyz';
const DIGIT_CHARS = '0123456789';
const SYMBOL_CHARS = '!@#$%^&*()-_=+[]{}<>?';
const AMBIGUOUS_SET = new Set(['0', 'O', 'o', '1', 'l', 'I', '|']);

function filterAmbiguous(chars: string, excludeAmbiguous: boolean): string {
  if (!excludeAmbiguous) return chars;
  return Array.from(chars)
    .filter((ch) => !AMBIGUOUS_SET.has(ch))
    .join('');
}

export function clampPasswordLength(length: number): number {
  if (!Number.isFinite(length)) return DEFAULT_PASSWORD_OPTIONS.length;
  return Math.min(PASSWORD_MAX_LENGTH, Math.max(PASSWORD_MIN_LENGTH, Math.round(length)));
}

export function countEnabledCharsetGroups(options: PasswordGeneratorOptions): number {
  return (
    Number(options.uppercase) +
    Number(options.lowercase) +
    Number(options.digits) +
    Number(options.symbols)
  );
}

export function getActiveCharacterPools(options: PasswordGeneratorOptions): string[] {
  const pools: string[] = [];
  if (options.uppercase) pools.push(filterAmbiguous(UPPERCASE_CHARS, options.excludeAmbiguous));
  if (options.lowercase) pools.push(filterAmbiguous(LOWERCASE_CHARS, options.excludeAmbiguous));
  if (options.digits) pools.push(filterAmbiguous(DIGIT_CHARS, options.excludeAmbiguous));
  if (options.symbols) pools.push(filterAmbiguous(SYMBOL_CHARS, options.excludeAmbiguous));
  return pools.filter((pool) => pool.length > 0);
}

export type RandomUint32Filler = (array: Uint32Array<ArrayBuffer>) => void;

const defaultRandomFiller: RandomUint32Filler = (arr) => {
  globalThis.crypto.getRandomValues(arr);
};

export function secureRandomInt(
  max: number,
  fillRandom: RandomUint32Filler = defaultRandomFiller
): number {
  if (!Number.isInteger(max) || max <= 0) {
    throw new RangeError('max must be a positive integer');
  }
  if (max === 1) return 0;

  const uint32Max = 0x1_0000_0000;
  const limit = uint32Max - (uint32Max % max);
  const buffer = new Uint32Array(1);

  while (true) {
    fillRandom(buffer);
    const value = buffer[0] ?? 0;
    if (value < limit) {
      return value % max;
    }
  }
}

export function generateSecurePassword(
  options: PasswordGeneratorOptions,
  fillRandom?: RandomUint32Filler
): string {
  const length = clampPasswordLength(options.length);
  const pools = getActiveCharacterPools(options);
  if (pools.length === 0) {
    throw new Error('At least one character set must be enabled.');
  }

  const combined = pools.join('');
  const chars: string[] = [];

  for (const pool of pools) {
    if (chars.length < length) {
      const ch = pool[secureRandomInt(pool.length, fillRandom)];
      if (ch !== undefined) chars.push(ch);
    }
  }

  while (chars.length < length) {
    const ch = combined[secureRandomInt(combined.length, fillRandom)];
    if (ch !== undefined) chars.push(ch);
  }

  // Cryptographically secure Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = secureRandomInt(i + 1, fillRandom);
    const tmp = chars[i];
    const swap = chars[j];
    if (tmp !== undefined && swap !== undefined) {
      chars[i] = swap;
      chars[j] = tmp;
    }
  }

  return chars.join('');
}

export function evaluatePasswordStrength(options: PasswordGeneratorOptions): PasswordStrength {
  const length = clampPasswordLength(options.length);
  const poolSize = getActiveCharacterPools(options).reduce((sum, pool) => sum + pool.length, 0);
  const entropyBits = length > 0 && poolSize > 1 ? Math.round(length * Math.log2(poolSize)) : 0;

  if (entropyBits < 45) {
    return { label: 'Weak', tone: 'danger', segments: 1, entropyBits };
  }
  if (entropyBits < 65) {
    return { label: 'Fair', tone: 'warning', segments: 2, entropyBits };
  }
  if (entropyBits < 90) {
    return { label: 'Strong', tone: 'success', segments: 3, entropyBits };
  }
  return { label: 'Very Strong', tone: 'success', segments: 4, entropyBits };
}
