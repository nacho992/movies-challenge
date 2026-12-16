export type TranslationLanguage = 'en' | 'es';
export type TranslationPairKey = 'en-es' | 'es-en';

export function translationPairKey(
  from: TranslationLanguage,
  to: TranslationLanguage,
): TranslationPairKey {
  return `${from}-${to}` as TranslationPairKey;
}

export function isSupportedTranslation(
  from: TranslationLanguage,
  to: TranslationLanguage,
): boolean {
  return (from === 'en' && to === 'es') || (from === 'es' && to === 'en');
}

export interface TranslationWorkerRequest {
  id: number;
  type: 'translate';
  text: string;
  from: TranslationLanguage;
  to: TranslationLanguage;
}

export type TranslationWorkerStatus = 'loading' | 'ready' | 'error';

export type TranslationWorkerResponse =
  | { type: 'result'; id: number; text: string }
  | { type: 'error'; id: number; message: string }
  | { type: 'status'; pair: TranslationPairKey; status: TranslationWorkerStatus }
  | { type: 'progress'; pair: TranslationPairKey; progress: number };
