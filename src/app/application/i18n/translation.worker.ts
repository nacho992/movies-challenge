import { createFallbackTranslationEngine } from './transformers-fallback';
import { createTranslationWorkerHandler } from './translation-worker-handler';
import type {
  TranslationWorkerRequest,
  TranslationWorkerResponse,
} from './translation.worker.protocol';

interface WorkerScope {
  onmessage: ((event: MessageEvent<TranslationWorkerRequest>) => void) | null;
  postMessage(message: TranslationWorkerResponse): void;
}

const scope = globalThis as unknown as WorkerScope;

const engine = createFallbackTranslationEngine(undefined, (pair, status, progress) => {
  scope.postMessage({ type: 'status', pair, status });
  if (typeof progress === 'number') {
    scope.postMessage({ type: 'progress', pair, progress });
  }
});

const handle = createTranslationWorkerHandler({
  engine,
  postMessage: (response) => scope.postMessage(response),
});

scope.onmessage = (event) => {
  void handle(event.data);
};
