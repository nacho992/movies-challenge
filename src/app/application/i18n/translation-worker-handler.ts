import type { FallbackTranslationEngine } from './transformers-fallback';
import type {
  TranslationWorkerRequest,
  TranslationWorkerResponse,
} from './translation.worker.protocol';

export interface TranslationWorkerHandlerOptions {
  engine: FallbackTranslationEngine;
  postMessage(response: TranslationWorkerResponse): void;
}

export type TranslationWorkerHandler = (request: TranslationWorkerRequest) => Promise<void>;

/** Serializes requests so one worker never runs two pipeline calls concurrently. */
export function createTranslationWorkerHandler(
  options: TranslationWorkerHandlerOptions,
): TranslationWorkerHandler {
  let queue: Promise<void> = Promise.resolve();

  return (request) => {
    queue = queue.then(async () => {
      try {
        const text = await options.engine.translate(request.text, request.from, request.to);
        options.postMessage({ type: 'result', id: request.id, text });
      } catch (error) {
        options.postMessage({
          type: 'error',
          id: request.id,
          message: error instanceof Error ? error.message : String(error),
        });
      }
    });
    return queue;
  };
}
