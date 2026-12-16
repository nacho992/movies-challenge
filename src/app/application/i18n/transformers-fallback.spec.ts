import { describe, expect, it, vi } from 'vitest';

import {
  TRANSLATION_MODELS,
  createFallbackTranslationEngine,
  type FallbackTranslationEngine,
  type TransformersModule,
  type TranslationPipeline,
} from './transformers-fallback';
import { createTranslationWorkerHandler } from './translation-worker-handler';
import type {
  TranslationWorkerRequest,
  TranslationWorkerResponse,
} from './translation.worker.protocol';

async function flushMicrotasks(): Promise<void> {
  for (let index = 0; index < 12; index++) {
    await Promise.resolve();
  }
}

function createFakeTransformers() {
  const calls: Array<{
    task: string;
    model: string;
    options: {
      dtype: string;
      device: string;
      revision: string;
      progress_callback?: (info: { status?: string; progress?: number }) => void;
    };
  }> = [];
  const pipeline = vi.fn(
    async (task: string, model: string, options: (typeof calls)[number]['options']) => {
      calls.push({ task, model, options });
      const translate: TranslationPipeline = vi.fn(async (text: string) => [
        { translation_text: `${model}::${text}` },
      ]);
      return translate;
    },
  );

  return {
    module: { pipeline } as unknown as TransformersModule,
    pipeline,
    calls,
  };
}

describe('createFallbackTranslationEngine', () => {
  it('pins exact model revisions and q8/wasm settings, loading es-en only when used', async () => {
    const fake = createFakeTransformers();
    const statuses: Array<{ pair: string; status: string; progress?: number | null }> = [];
    const engine = createFallbackTranslationEngine(
      async () => fake.module,
      (pair, status, progress) => statuses.push({ pair, status, progress }),
    );

    expect(TRANSLATION_MODELS['en-es']).toEqual({
      modelId: 'Xenova/opus-mt-en-es',
      revision: '4b002a4c7edd54a7ced58877258b87f7efd3f892',
    });
    expect(TRANSLATION_MODELS['es-en']).toEqual({
      modelId: 'Xenova/opus-mt-es-en',
      revision: 'eadfd7c658a9d8929ac3b8e996b68a68e2c7d480',
    });

    expect(await engine.translate('Hello', 'en', 'es')).toBe('Xenova/opus-mt-en-es::Hello');
    expect(fake.pipeline).toHaveBeenCalledTimes(1);
    expect(fake.pipeline).toHaveBeenCalledWith(
      'translation',
      'Xenova/opus-mt-en-es',
      expect.objectContaining({
        dtype: 'q8',
        device: 'wasm',
        revision: '4b002a4c7edd54a7ced58877258b87f7efd3f892',
      }),
    );

    fake.calls[0].options.progress_callback?.({ status: 'progress_total', progress: 55 });
    expect(statuses).toContainEqual({ pair: 'en-es', status: 'loading', progress: 0.55 });
    expect(statuses).toContainEqual({ pair: 'en-es', status: 'ready', progress: null });

    expect(await engine.translate('World', 'en', 'es')).toBe('Xenova/opus-mt-en-es::World');
    expect(fake.pipeline).toHaveBeenCalledTimes(1);
    expect(fake.calls.map((call) => call.model)).toEqual(['Xenova/opus-mt-en-es']);

    expect(await engine.translate('Hola', 'es', 'en')).toBe('Xenova/opus-mt-es-en::Hola');
    expect(fake.pipeline).toHaveBeenCalledTimes(2);
    expect(fake.pipeline).toHaveBeenLastCalledWith(
      'translation',
      'Xenova/opus-mt-es-en',
      expect.objectContaining({
        dtype: 'q8',
        device: 'wasm',
        revision: 'eadfd7c658a9d8929ac3b8e996b68a68e2c7d480',
      }),
    );
  });

  it('clears a failed pipeline initialization so the next call can retry', async () => {
    const pipeline = vi
      .fn()
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce(vi.fn(async () => [{ translation_text: 'Hola' }]));
    const engine = createFallbackTranslationEngine(
      async () => ({ pipeline }) as unknown as TransformersModule,
    );

    await expect(engine.translate('Hello', 'en', 'es')).rejects.toThrow('network unavailable');
    expect(await engine.translate('Hello', 'en', 'es')).toBe('Hola');
    expect(pipeline).toHaveBeenCalledTimes(2);
  });

  it('rejects an empty pipeline result so callers can fall back to the original text', async () => {
    const engine = createFallbackTranslationEngine(
      async () =>
        ({
          pipeline: vi.fn(async () => vi.fn(async () => [{ translation_text: '' }])),
        }) as unknown as TransformersModule,
    );

    await expect(engine.translate('Hello', 'en', 'es')).rejects.toThrow('empty result');
  });
});

describe('createTranslationWorkerHandler', () => {
  it('serializes requests and posts result and error messages', async () => {
    const calls: string[] = [];
    let releaseFirst!: () => void;
    const engine: FallbackTranslationEngine = {
      translate: vi.fn(async (text) => {
        calls.push(`start:${text}`);
        if (text === 'first') {
          await new Promise<void>((resolve) => {
            releaseFirst = resolve;
          });
        }
        if (text === 'bad') {
          throw new Error('boom');
        }
        calls.push(`end:${text}`);
        return `T:${text}`;
      }),
    };
    const messages: TranslationWorkerResponse[] = [];
    const handle = createTranslationWorkerHandler({
      engine,
      postMessage: (message) => messages.push(message),
    });

    const first = handle({ id: 1, type: 'translate', text: 'first', from: 'en', to: 'es' });
    const second = handle({ id: 2, type: 'translate', text: 'second', from: 'en', to: 'es' });
    await flushMicrotasks();

    expect(calls).toEqual(['start:first']);
    releaseFirst();
    await Promise.all([first, second]);

    expect(calls).toEqual(['start:first', 'end:first', 'start:second', 'end:second']);
    expect(messages).toEqual([
      { type: 'result', id: 1, text: 'T:first' },
      { type: 'result', id: 2, text: 'T:second' },
    ]);

    await handle({ id: 3, type: 'translate', text: 'bad', from: 'en', to: 'es' });
    expect(messages.at(-1)).toEqual({ type: 'error', id: 3, message: 'boom' });
  });

  it('accepts worker requests with the expected protocol shape', () => {
    const request: TranslationWorkerRequest = {
      id: 7,
      type: 'translate',
      text: 'Hello',
      from: 'en',
      to: 'es',
    };
    expect(request.from).toBe('en');
  });
});
