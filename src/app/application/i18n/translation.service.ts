import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';

import { I18nService } from './i18n.service';
import { resolveTranslationSource, translatePreservingSpecialText } from './translation-text';
import {
  translationPairKey,
  type TranslationLanguage,
  type TranslationPairKey,
  type TranslationSourceLanguage,
  type TranslationWorkerRequest,
  type TranslationWorkerResponse,
} from './translation.worker.protocol';

export type TranslationEngine = 'idle' | 'native' | 'fallback';

export type NativeTranslatorAvailability =
  'available' | 'downloadable' | 'downloading' | 'unavailable';

export interface NativeTranslatorAvailabilityOptions {
  sourceLanguage: TranslationLanguage;
  targetLanguage: TranslationLanguage;
}

export interface NativeTranslatorDownloadEvent extends Event {
  readonly loaded?: number;
  readonly total?: number;
  readonly progress?: number;
}

export interface NativeTranslatorMonitor extends EventTarget {
  addEventListener(
    type: 'downloadprogress',
    listener: (event: NativeTranslatorDownloadEvent) => void,
  ): void;
}

export interface NativeTranslatorInstance {
  translate(text: string): Promise<string> | string;
  destroy?(): void;
}

export interface NativeTranslatorApi {
  availability(
    options: NativeTranslatorAvailabilityOptions,
  ): Promise<NativeTranslatorAvailability> | NativeTranslatorAvailability;
  create(
    options: NativeTranslatorAvailabilityOptions & {
      monitor?: (monitor: NativeTranslatorMonitor) => void;
    },
  ): Promise<NativeTranslatorInstance>;
}

export interface TranslationWorker {
  postMessage(message: TranslationWorkerRequest): void;
  onmessage: ((event: MessageEvent<TranslationWorkerResponse>) => void) | null;
  onerror: ((event: Event) => void) | null;
  terminate(): void;
}

export type TranslationWorkerFactory = () => TranslationWorker;

export const NATIVE_TRANSLATOR = new InjectionToken<NativeTranslatorApi | undefined>(
  'NATIVE_TRANSLATOR',
  {
    providedIn: 'root',
    factory: () => (globalThis as { Translator?: NativeTranslatorApi }).Translator,
  },
);

export const TRANSLATION_WORKER_FACTORY = new InjectionToken<TranslationWorkerFactory>(
  'TRANSLATION_WORKER_FACTORY',
  {
    providedIn: 'root',
    factory: () => () =>
      new Worker(new URL('./translation.worker', import.meta.url), {
        type: 'module',
      }) as unknown as TranslationWorker,
  },
);

export const TRANSLATION_TIMEOUT_MS = new InjectionToken<number>('TRANSLATION_TIMEOUT_MS', {
  providedIn: 'root',
  factory: () => 120_000,
});

interface PendingWorkerRequest {
  pair: TranslationPairKey;
  timer: ReturnType<typeof setTimeout>;
  resolve: (value: string | null) => void;
}

function clampProgress(progress: number): number {
  return Math.min(Math.max(progress, 0), 1);
}

@Injectable({ providedIn: 'root' })
export class TranslationService {
  private readonly i18n = inject(I18nService);
  private readonly nativeTranslatorApi = inject(NATIVE_TRANSLATOR);
  private readonly createWorker = inject(TRANSLATION_WORKER_FACTORY);
  private readonly timeoutMs = inject(TRANSLATION_TIMEOUT_MS);

  private readonly cache = new Map<string, string>();
  private readonly translationRevision = signal(0);
  private readonly inFlight = new Map<string, Promise<string>>();
  private readonly nativeTranslators = new Map<
    TranslationPairKey,
    Promise<NativeTranslatorInstance | null>
  >();
  private readonly preparingPairs = signal<ReadonlySet<string>>(new Set());
  private readonly progressByPair = signal<ReadonlyMap<string, number>>(new Map());
  private readonly activeEngine = signal<TranslationEngine>('idle');
  private readonly pendingKeys = signal<ReadonlySet<string>>(new Set());

  private readonly pendingWorkerRequests = new Map<number, PendingWorkerRequest>();
  private readonly readyFallbackPairs = new Set<TranslationPairKey>();
  private fallbackWorker: TranslationWorker | null = null;
  private nextRequestId = 0;
  private cancellationEpoch = 0;

  readonly preparing = computed(() => this.preparingPairs().size > 0);
  readonly downloadProgress = computed(() => {
    const values = [...this.progressByPair().values()];
    return values.length > 0 ? Math.max(...values) : null;
  });
  readonly engine = this.activeEngine.asReadonly();
  /** Bumped whenever a new translation enters the cache so UI signals can react. */
  readonly revision = this.translationRevision.asReadonly();
  /** True while the engine is preparing or any text translation is in flight. */
  readonly translating = computed(() => this.preparing() || this.pendingKeys().size > 0);

  async translate(
    text: string,
    from: TranslationSourceLanguage = 'en',
    to: TranslationLanguage = 'es',
  ): Promise<string> {
    if (!text || !text.trim()) {
      return text;
    }

    const source = resolveTranslationSource(text, from, to);
    if (source === null) {
      return text;
    }

    const key = `${to}|${text}`;
    const cached = this.cache.get(key);
    if (cached !== undefined) {
      return cached;
    }

    const pending = this.inFlight.get(key);
    if (pending) {
      return pending;
    }

    this.setPending(key, true);
    const epoch = this.cancellationEpoch;
    const promise = this.performTranslation(text, source, to, epoch)
      .then((translated) => {
        if (epoch !== this.cancellationEpoch) {
          return text;
        }
        if (typeof translated === 'string' && translated.trim().length > 0) {
          this.cache.set(key, translated);
          this.translationRevision.update((revision) => revision + 1);
          return translated;
        }
        return text;
      })
      .catch(() => text)
      .finally(() => {
        if (this.inFlight.get(key) === promise) {
          this.inFlight.delete(key);
        }
        if (epoch === this.cancellationEpoch) {
          this.setPending(key, false);
        }
      });

    this.inFlight.set(key, promise);
    return promise;
  }

  /**
   * Aborts pending work (navigation, route change): clears pending UI state,
   * terminates the fallback worker and ignores late engine responses.
   */
  cancelPending(): void {
    this.cancellationEpoch += 1;
    this.inFlight.clear();
    this.pendingKeys.set(new Set());
    this.preparingPairs.set(new Set());
    this.progressByPair.set(new Map());
    this.resetFallbackWorker();
  }

  /** Synchronous cache peek for the given pair; returns undefined when not translated yet. */
  peek(
    text: string,
    from: TranslationSourceLanguage = 'en',
    to: TranslationLanguage = 'es',
  ): string | undefined {
    if (!text || !text.trim() || resolveTranslationSource(text, from, to) === null) {
      return text;
    }
    return this.cache.get(`${to}|${text}`);
  }

  /** Synchronous cache peek for the active UI language. */
  peekForUi(text: string, from: TranslationSourceLanguage = 'en'): string | undefined {
    return this.peek(text, from, this.i18n.language());
  }

  /** True while this exact text is pending translation to the target language. */
  isPending(
    text: string,
    from: TranslationSourceLanguage = 'en',
    to: TranslationLanguage = 'es',
  ): boolean {
    if (!this.needsTranslation(text, from, to)) {
      return false;
    }
    return this.pendingKeys().has(`${to}|${text}`);
  }

  /** True when text should be translated for the requested pair/direction. */
  needsTranslation(
    text: string,
    from: TranslationSourceLanguage = 'en',
    to: TranslationLanguage = 'es',
  ): boolean {
    if (!text || !text.trim()) {
      return false;
    }
    return resolveTranslationSource(text, from, to) !== null;
  }

  /** Translates dynamic source text to the active UI language. */
  async translateForUi(text: string, from: TranslationSourceLanguage = 'auto'): Promise<string> {
    return this.translate(text, from, this.i18n.language());
  }

  private async performTranslation(
    text: string,
    from: TranslationLanguage,
    to: TranslationLanguage,
    epoch: number,
  ): Promise<string> {
    const nativeResult = await this.translateViaNative(text, from, to);
    if (epoch !== this.cancellationEpoch) {
      return '';
    }
    if (nativeResult !== null) {
      this.activeEngine.set('native');
      return nativeResult;
    }

    const fallbackResult = await this.translateViaFallback(text, from, to);
    if (epoch !== this.cancellationEpoch) {
      return '';
    }
    if (fallbackResult !== null) {
      this.activeEngine.set('fallback');
      return fallbackResult;
    }

    throw new Error(`No translation engine available for ${from}-${to}`);
  }

  private async translateViaNative(
    text: string,
    from: TranslationLanguage,
    to: TranslationLanguage,
  ): Promise<string | null> {
    const api = this.nativeTranslatorApi;
    if (!api) {
      return null;
    }

    const pair = translationPairKey(from, to);
    try {
      const translator = await this.withTimeout(this.getNativeTranslator(api, from, to), pair);
      if (!translator) {
        return null;
      }

      const result = await this.withTimeout(
        translatePreservingSpecialText(text, (chunk) =>
          Promise.resolve(translator.translate(chunk)),
        ),
        pair,
      );
      return typeof result === 'string' && result.trim().length > 0 ? result : null;
    } catch {
      this.nativeTranslators.delete(pair);
      return null;
    }
  }

  private getNativeTranslator(
    api: NativeTranslatorApi,
    from: TranslationLanguage,
    to: TranslationLanguage,
  ): Promise<NativeTranslatorInstance | null> {
    const pair = translationPairKey(from, to);
    const existing = this.nativeTranslators.get(pair);
    if (existing) {
      return existing;
    }

    const pending = this.createNativeTranslator(api, from, to).then(
      (translator) => {
        if (!translator) {
          this.nativeTranslators.delete(pair);
        }
        return translator;
      },
      (error: unknown) => {
        this.nativeTranslators.delete(pair);
        throw error;
      },
    );

    this.nativeTranslators.set(pair, pending);
    return pending;
  }

  private async createNativeTranslator(
    api: NativeTranslatorApi,
    from: TranslationLanguage,
    to: TranslationLanguage,
  ): Promise<NativeTranslatorInstance | null> {
    const pair = translationPairKey(from, to);
    const availability = await api.availability({
      sourceLanguage: from,
      targetLanguage: to,
    });

    if (availability === 'unavailable') {
      return null;
    }

    const needsDownload = availability === 'downloadable' || availability === 'downloading';
    if (needsDownload) {
      this.markPreparing(pair, true);
      this.setProgress(pair, 0);
    }

    try {
      return await api.create({
        sourceLanguage: from,
        targetLanguage: to,
        monitor: needsDownload
          ? (monitor) => {
              monitor.addEventListener('downloadprogress', (event) => {
                const total = typeof event.total === 'number' ? event.total : 0;
                const loaded = typeof event.loaded === 'number' ? event.loaded : 0;
                const progress =
                  total > 0
                    ? loaded / total
                    : typeof event.progress === 'number'
                      ? event.progress
                      : 0;
                this.setProgress(pair, clampProgress(progress));
              });
            }
          : undefined,
      });
    } finally {
      if (needsDownload) {
        this.markPreparing(pair, false);
        this.clearProgress(pair);
      }
    }
  }

  private async translateViaFallback(
    text: string,
    from: TranslationLanguage,
    to: TranslationLanguage,
  ): Promise<string | null> {
    const pair = translationPairKey(from, to);

    let worker: TranslationWorker;
    try {
      worker = this.ensureFallbackWorker();
    } catch {
      return null;
    }

    if (!this.readyFallbackPairs.has(pair)) {
      this.markPreparing(pair, true);
    }

    const id = ++this.nextRequestId;
    return new Promise<string | null>((resolve) => {
      const pending: PendingWorkerRequest = {
        pair,
        timer: setTimeout(() => this.handleWorkerTimeout(id, pair), this.timeoutMs),
        resolve,
      };
      this.pendingWorkerRequests.set(id, pending);

      try {
        worker.postMessage({ id, type: 'translate', text, from, to });
      } catch {
        clearTimeout(pending.timer);
        this.pendingWorkerRequests.delete(id);
        this.markPreparing(pair, false);
        this.clearProgress(pair);
        resolve(null);
      }
    }).then((translated) =>
      typeof translated === 'string' && translated.trim().length > 0 ? translated : null,
    );
  }

  private ensureFallbackWorker(): TranslationWorker {
    if (this.fallbackWorker) {
      return this.fallbackWorker;
    }

    const worker = this.createWorker();
    worker.onmessage = (event) => this.handleWorkerMessage(event.data);
    worker.onerror = () => this.resetFallbackWorker();
    this.fallbackWorker = worker;
    return worker;
  }

  private handleWorkerMessage(response: TranslationWorkerResponse): void {
    if (response.type === 'status') {
      if (response.status === 'loading') {
        if (!this.readyFallbackPairs.has(response.pair)) {
          this.markPreparing(response.pair, true);
          this.setProgress(response.pair, 0);
        }
      } else if (response.status === 'ready') {
        this.readyFallbackPairs.add(response.pair);
        this.markPreparing(response.pair, false);
        this.clearProgress(response.pair);
      } else {
        this.readyFallbackPairs.delete(response.pair);
        this.markPreparing(response.pair, false);
        this.clearProgress(response.pair);
      }
      this.touchPendingForPair(response.pair);
      return;
    }

    if (response.type === 'progress') {
      this.setProgress(response.pair, clampProgress(response.progress));
      this.touchPendingForPair(response.pair);
      return;
    }

    const pending = this.pendingWorkerRequests.get(response.id);
    if (!pending) {
      return;
    }

    clearTimeout(pending.timer);
    this.pendingWorkerRequests.delete(response.id);
    this.markPreparing(pending.pair, false);
    this.clearProgress(pending.pair);

    if (response.type === 'result' && response.text.trim().length > 0) {
      this.readyFallbackPairs.add(pending.pair);
      pending.resolve(response.text);
    } else {
      pending.resolve(null);
    }
  }

  private handleWorkerTimeout(id: number, pair: TranslationPairKey): void {
    const pending = this.pendingWorkerRequests.get(id);
    if (!pending) {
      return;
    }

    this.pendingWorkerRequests.delete(id);
    clearTimeout(pending.timer);
    this.readyFallbackPairs.delete(pair);
    this.markPreparing(pair, false);
    this.clearProgress(pair);
    pending.resolve(null);
    this.resetFallbackWorker();
  }

  private resetFallbackWorker(): void {
    const worker = this.fallbackWorker;
    this.fallbackWorker = null;

    if (worker) {
      try {
        worker.terminate();
      } catch {
        // Already terminated.
      }
    }

    const pendingRequests = [...this.pendingWorkerRequests.values()];
    this.pendingWorkerRequests.clear();
    for (const pending of pendingRequests) {
      clearTimeout(pending.timer);
      this.readyFallbackPairs.delete(pending.pair);
      this.markPreparing(pending.pair, false);
      this.clearProgress(pending.pair);
      pending.resolve(null);
    }

    for (const pair of this.readyFallbackPairs) {
      this.clearProgress(pair);
    }
    this.readyFallbackPairs.clear();
  }

  private touchPendingForPair(pair: TranslationPairKey): void {
    for (const [id, pending] of this.pendingWorkerRequests) {
      if (pending.pair !== pair) {
        continue;
      }
      clearTimeout(pending.timer);
      pending.timer = setTimeout(() => this.handleWorkerTimeout(id, pair), this.timeoutMs);
    }
  }

  private withTimeout<T>(promise: Promise<T>, pair: TranslationPairKey): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Translation timed out for ${pair}`));
      }, this.timeoutMs);

      promise.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (error: unknown) => {
          clearTimeout(timer);
          reject(error);
        },
      );
    });
  }

  private setPending(key: string, pending: boolean): void {
    this.pendingKeys.update((current) => {
      if (current.has(key) === pending) {
        return current;
      }
      const next = new Set(current);
      if (pending) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return next;
    });
  }

  private markPreparing(pair: TranslationPairKey, preparing: boolean): void {
    this.preparingPairs.update((current) => {
      if (current.has(pair) === preparing) {
        return current;
      }
      const next = new Set(current);
      if (preparing) {
        next.add(pair);
      } else {
        next.delete(pair);
      }
      return next;
    });
  }

  private setProgress(pair: TranslationPairKey, progress: number): void {
    this.progressByPair.update((current) => {
      const next = new Map(current);
      next.set(pair, clampProgress(progress));
      return next;
    });
  }

  private clearProgress(pair: TranslationPairKey): void {
    this.progressByPair.update((current) => {
      if (!current.has(pair)) {
        return current;
      }
      const next = new Map(current);
      next.delete(pair);
      return next;
    });
  }
}
