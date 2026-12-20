import { translatePreservingSpecialText } from './translation-text';
import {
  translationPairKey,
  type TranslationLanguage,
  type TranslationPairKey,
} from './translation.worker.protocol';

export interface OpusTranslationModel {
  readonly modelId: string;
  readonly revision: string;
}

/** T3 research: q8 is the minimum available quantization (~122 MB per direction). */
export const TRANSLATION_MODELS: Record<TranslationPairKey, OpusTranslationModel> = {
  'en-es': {
    modelId: 'Xenova/opus-mt-en-es',
    revision: '4b002a4c7edd54a7ced58877258b87f7efd3f892',
  },
  'es-en': {
    modelId: 'Xenova/opus-mt-es-en',
    revision: 'eadfd7c658a9d8929ac3b8e996b68a68e2c7d480',
  },
};

export interface TranslationOutputItem {
  translation_text: string;
}

export type TranslationPipeline = (
  text: string,
) => Promise<readonly TranslationOutputItem[] | TranslationOutputItem>;

export interface TranslationProgressInfo {
  status?: string;
  progress?: number;
}

export interface TransformersModule {
  pipeline(
    task: 'translation',
    model: string,
    options: {
      dtype: 'q8';
      device: 'wasm';
      revision: string;
      progress_callback?: (info: TranslationProgressInfo) => void;
    },
  ): Promise<TranslationPipeline>;
}

export type TransformersLoader = () => Promise<TransformersModule>;

export type FallbackStatusListener = (
  pair: TranslationPairKey,
  status: 'loading' | 'ready' | 'error',
  progress?: number | null,
) => void;

export interface FallbackTranslationEngine {
  translate(text: string, from: TranslationLanguage, to: TranslationLanguage): Promise<string>;
}

const defaultTransformersLoader: TransformersLoader = () =>
  import('@huggingface/transformers') as unknown as Promise<TransformersModule>;

function clampProgress(progress: number): number {
  return Math.min(Math.max(progress, 0), 1);
}

export function createFallbackTranslationEngine(
  loadTransformers: TransformersLoader = defaultTransformersLoader,
  onStatus?: FallbackStatusListener,
): FallbackTranslationEngine {
  const pipelines = new Map<TranslationPairKey, Promise<TranslationPipeline>>();

  function getPipeline(
    from: TranslationLanguage,
    to: TranslationLanguage,
  ): Promise<TranslationPipeline> {
    const pair = translationPairKey(from, to);
    const existing = pipelines.get(pair);
    if (existing) {
      return existing;
    }

    const model = TRANSLATION_MODELS[pair];
    if (!model) {
      return Promise.reject(new Error(`Unsupported translation pair: ${pair}`));
    }

    onStatus?.(pair, 'loading', null);

    const pending = loadTransformers()
      .then(({ pipeline }) =>
        pipeline('translation', model.modelId, {
          dtype: 'q8',
          device: 'wasm',
          revision: model.revision,
          progress_callback: (info) => {
            if (info.status === 'progress_total' && typeof info.progress === 'number') {
              onStatus?.(pair, 'loading', clampProgress(info.progress / 100));
            }
          },
        }),
      )
      .then((pipe) => {
        onStatus?.(pair, 'ready', null);
        return pipe;
      })
      .catch((error: unknown) => {
        pipelines.delete(pair);
        onStatus?.(pair, 'error', null);
        throw error;
      });

    pipelines.set(pair, pending);
    return pending;
  }

  return {
    async translate(text, from, to) {
      if (!isSupportedPair(from, to)) {
        throw new Error(`Unsupported translation pair: ${from}-${to}`);
      }

      const pipeline = await getPipeline(from, to);
      return translatePreservingSpecialText(text, async (chunk) => {
        const output = await pipeline(chunk);
        const item = Array.isArray(output) ? output[0] : output;
        const translated = item?.translation_text;

        if (typeof translated !== 'string' || translated.length === 0) {
          throw new Error('Translation pipeline returned an empty result');
        }

        return translated;
      });
    },
  };
}

function isSupportedPair(from: TranslationLanguage, to: TranslationLanguage): boolean {
  return (from === 'en' && to === 'es') || (from === 'es' && to === 'en');
}
