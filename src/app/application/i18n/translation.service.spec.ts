import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nService } from './i18n.service';
import {
  NATIVE_TRANSLATOR,
  TRANSLATION_TIMEOUT_MS,
  TRANSLATION_WORKER_FACTORY,
  TranslationService,
  type NativeTranslatorApi,
  type NativeTranslatorAvailability,
  type NativeTranslatorDownloadEvent,
  type NativeTranslatorInstance,
  type NativeTranslatorMonitor,
  type TranslationWorker,
} from './translation.service';
import type {
  TranslationWorkerRequest,
  TranslationWorkerResponse,
} from './translation.worker.protocol';

class FakeWorker implements TranslationWorker {
  onmessage: ((event: MessageEvent<TranslationWorkerResponse>) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  readonly posted: TranslationWorkerRequest[] = [];
  terminated = false;

  postMessage(message: TranslationWorkerRequest): void {
    this.posted.push(message);
  }

  respond(message: TranslationWorkerResponse): void {
    this.onmessage?.({ data: message } as MessageEvent<TranslationWorkerResponse>);
  }

  terminate(): void {
    this.terminated = true;
  }
}

async function flushMicrotasks(): Promise<void> {
  for (let index = 0; index < 12; index++) {
    await Promise.resolve();
  }
}

function createNative(
  availability: NativeTranslatorAvailability,
  translate: (text: string) => Promise<string> = vi.fn(async (text: string) => `ES:${text}`),
) {
  const api: NativeTranslatorApi = {
    availability: vi.fn(async () => availability),
    create: vi.fn(async () => ({ translate })),
  };
  return { api, translate };
}

function setup(
  options: {
    native?: NativeTranslatorApi;
    worker?: FakeWorker;
    timeoutMs?: number;
  } = {},
) {
  const worker = options.worker ?? new FakeWorker();
  const workerFactory = vi.fn(() => worker);
  TestBed.configureTestingModule({
    providers: [
      { provide: NATIVE_TRANSLATOR, useValue: options.native },
      { provide: TRANSLATION_WORKER_FACTORY, useValue: workerFactory },
      { provide: TRANSLATION_TIMEOUT_MS, useValue: options.timeoutMs ?? 500 },
    ],
  });
  const service = TestBed.inject(TranslationService);
  return { service, worker, workerFactory };
}

describe('TranslationService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
  });

  it('uses the native Translator API, caches instances per pair and caches translations', async () => {
    const translate = vi.fn(async (text: string) => `ES:${text}`);
    const { api } = createNative('available', translate);
    const { service, workerFactory } = setup({ native: api });

    expect(await service.translate('Hello', 'en', 'es')).toBe('ES:Hello');
    expect(await service.translate('Hello', 'en', 'es')).toBe('ES:Hello');
    expect(await service.translate('World', 'en', 'es')).toBe('ES:World');

    expect(api.availability).toHaveBeenCalledTimes(1);
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(translate).toHaveBeenCalledTimes(2);
    expect(workerFactory).not.toHaveBeenCalled();
    expect(service.engine()).toBe('native');
    expect(service.preparing()).toBe(false);
  });

  it('returns the original text for blank or same-language input without loading engines', async () => {
    const { api } = createNative('available');
    const { service, workerFactory } = setup({ native: api });

    expect(await service.translate('', 'en', 'es')).toBe('');
    expect(await service.translate('   ', 'en', 'es')).toBe('   ');
    expect(await service.translate('Hello', 'en', 'en')).toBe('Hello');

    expect(api.availability).not.toHaveBeenCalled();
    expect(api.create).not.toHaveBeenCalled();
    expect(workerFactory).not.toHaveBeenCalled();
  });

  it('exposes preparing and download progress for a downloadable native translator', async () => {
    let resolveCreate!: (translator: NativeTranslatorInstance) => void;
    let emitDownloadProgress: ((event: NativeTranslatorDownloadEvent) => void) | null = null;
    const api: NativeTranslatorApi = {
      availability: vi.fn(async (): Promise<NativeTranslatorAvailability> => 'downloadable'),
      create: vi.fn((options) => {
        const monitor = {
          addEventListener: (
            _type: 'downloadprogress',
            listener: (event: NativeTranslatorDownloadEvent) => void,
          ) => {
            emitDownloadProgress = listener;
          },
        } as unknown as NativeTranslatorMonitor;
        options.monitor?.(monitor);
        return new Promise<NativeTranslatorInstance>((resolve) => {
          resolveCreate = resolve;
        });
      }),
    };
    const { service } = setup({ native: api });

    const translation = service.translate('Hello', 'en', 'es');
    await flushMicrotasks();

    expect(service.preparing()).toBe(true);
    emitDownloadProgress!({ loaded: 25, total: 100 } as NativeTranslatorDownloadEvent);
    expect(service.downloadProgress()).toBe(0.25);

    resolveCreate({ translate: async (text: string) => `ES:${text}` });
    expect(await translation).toBe('ES:Hello');
    expect(service.preparing()).toBe(false);
    expect(service.downloadProgress()).toBeNull();
  });

  it('falls back to the worker when native Translator is unavailable', async () => {
    const { api: nativeApi } = createNative('unavailable');
    const worker = new FakeWorker();
    const { service, workerFactory } = setup({ native: nativeApi, worker });

    const translation = service.translate('Hello', 'en', 'es');
    await flushMicrotasks();

    expect(nativeApi.create).not.toHaveBeenCalled();
    expect(workerFactory).toHaveBeenCalledTimes(1);
    expect(worker.posted).toHaveLength(1);
    expect(worker.posted[0]).toMatchObject({
      type: 'translate',
      text: 'Hello',
      from: 'en',
      to: 'es',
    });
    expect(service.preparing()).toBe(true);

    worker.respond({ type: 'result', id: worker.posted[0].id, text: 'Hola' });

    expect(await translation).toBe('Hola');
    expect(service.preparing()).toBe(false);
    expect(service.engine()).toBe('fallback');
  });

  it('falls back to the worker when the native translator fails', async () => {
    const { api: nativeApi } = createNative(
      'available',
      vi.fn(async () => {
        throw new Error('native failure');
      }),
    );
    const worker = new FakeWorker();
    const { service } = setup({ native: nativeApi, worker });

    const translation = service.translate('Hello', 'en', 'es');
    await flushMicrotasks();

    expect(worker.posted).toHaveLength(1);
    worker.respond({ type: 'result', id: worker.posted[0].id, text: 'Hola fallback' });

    expect(await translation).toBe('Hola fallback');
    expect(service.engine()).toBe('fallback');
  });

  it('returns the original text when the worker reports an error', async () => {
    const { api: nativeApi } = createNative('unavailable');
    const worker = new FakeWorker();
    const { service } = setup({ native: nativeApi, worker });

    const translation = service.translate('Hello', 'en', 'es');
    await flushMicrotasks();

    worker.respond({ type: 'error', id: worker.posted[0].id, message: 'pipeline failed' });

    expect(await translation).toBe('Hello');
    expect(service.preparing()).toBe(false);
  });

  it('returns the original text and resets the worker on timeout', async () => {
    const { api: nativeApi } = createNative('unavailable');
    const worker = new FakeWorker();
    const { service } = setup({ native: nativeApi, worker, timeoutMs: 25 });

    const translation = service.translate('Hello', 'en', 'es');
    await flushMicrotasks();
    expect(worker.posted).toHaveLength(1);

    expect(await translation).toBe('Hello');
    expect(worker.terminated).toBe(true);
    expect(service.preparing()).toBe(false);
  });

  it('deduplicates in-flight requests and reuses cached translations', async () => {
    let release!: (text: string) => void;
    const translate = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          release = resolve;
        }),
    );
    const { api } = createNative('available', translate);
    const { service } = setup({ native: api });

    const first = service.translate('Hello', 'en', 'es');
    const second = service.translate('Hello', 'en', 'es');
    await flushMicrotasks();

    expect(translate).toHaveBeenCalledTimes(1);
    release('Hola');

    expect(await Promise.all([first, second])).toEqual(['Hola', 'Hola']);
    expect(await service.translate('Hello', 'en', 'es')).toBe('Hola');
    expect(translate).toHaveBeenCalledTimes(1);
  });

  it('exposes worker loading/progress/ready status reactively', async () => {
    const worker = new FakeWorker();
    const { service } = setup({ native: undefined, worker });

    const translation = service.translate('Hello', 'en', 'es');
    await flushMicrotasks();
    const request = worker.posted[0];

    worker.respond({ type: 'status', pair: 'en-es', status: 'loading' });
    expect(service.preparing()).toBe(true);

    worker.respond({ type: 'progress', pair: 'en-es', progress: 0.4 });
    expect(service.downloadProgress()).toBe(0.4);

    worker.respond({ type: 'status', pair: 'en-es', status: 'ready' });
    expect(service.preparing()).toBe(false);
    expect(service.downloadProgress()).toBeNull();

    worker.respond({ type: 'result', id: request.id, text: 'Hola' });
    expect(await translation).toBe('Hola');
  });

  it('tracks pending texts and the global translating flag while a translation is in flight', async () => {
    let release!: (text: string) => void;
    const translate = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          release = resolve;
        }),
    );
    const { api } = createNative('available', translate);
    const { service } = setup({ native: api });

    expect(service.translating()).toBe(false);
    expect(service.isPending('Hello', 'en', 'es')).toBe(false);

    const translation = service.translate('Hello', 'en', 'es');
    await flushMicrotasks();

    expect(service.translating()).toBe(true);
    expect(service.isPending('Hello', 'en', 'es')).toBe(true);
    expect(service.isPending('Other', 'en', 'es')).toBe(false);
    expect(service.isPending('Hello', 'en', 'en')).toBe(false);

    release('Hola');
    expect(await translation).toBe('Hola');
    expect(service.translating()).toBe(false);
    expect(service.isPending('Hello', 'en', 'es')).toBe(false);
  });

  it('does not send Spanish comments through the en->es engine', async () => {
    const { api } = createNative('available');
    const { service, workerFactory } = setup({ native: api });

    expect(service.needsTranslation('Me encantó la película 😍')).toBe(false);
    expect(service.needsTranslation('Loved it.')).toBe(true);
    expect(await service.translate('Me encantó la película 😍', 'en', 'es')).toBe(
      'Me encantó la película 😍',
    );

    expect(api.availability).not.toHaveBeenCalled();
    expect(api.create).not.toHaveBeenCalled();
    expect(workerFactory).not.toHaveBeenCalled();
  });

  it('preserves emojis and special characters while translating English text', async () => {
    const translate = vi.fn(async (text: string) => `ES:${text}`);
    const { api } = createNative('available', translate);
    const { service } = setup({ native: api });

    expect(await service.translate('I loved it 😍🔥', 'en', 'es')).toBe('ES:I loved it 😍🔥');
    expect(translate).toHaveBeenCalledWith('I loved it');
  });

  it('supports the es-en pair through the worker lazily', async () => {
    const worker = new FakeWorker();
    const { service } = setup({ native: undefined, worker });

    const first = service.translate('Hola', 'es', 'en');
    await flushMicrotasks();
    expect(worker.posted[0]).toMatchObject({ text: 'Hola', from: 'es', to: 'en' });
    worker.respond({ type: 'result', id: worker.posted[0].id, text: 'Hello' });
    expect(await first).toBe('Hello');

    const second = service.translate('Adiós', 'es', 'en');
    await flushMicrotasks();
    expect(worker.posted[1]).toMatchObject({ text: 'Adiós', from: 'es', to: 'en' });
    worker.respond({ type: 'result', id: worker.posted[1].id, text: 'Goodbye' });
    expect(await second).toBe('Goodbye');
  });

  it('auto-detects the source direction from the active UI language', async () => {
    const translate = vi.fn(async (text: string) => `EN:${text}`);
    const { api } = createNative('available', translate);
    const { service } = setup({ native: api });
    const i18n = TestBed.inject(I18nService);

    i18n.setLanguage('en');
    expect(await service.translateForUi('Me encantó la película 😍')).toBe(
      'EN:Me encantó la película 😍',
    );
    expect(translate).toHaveBeenCalledWith('Me encantó la película');
    expect(await service.translateForUi('Loved it.')).toBe('Loved it.');
    expect(translate).toHaveBeenCalledTimes(1);

    translate.mockImplementation(async (text: string) => `ES:${text}`);
    i18n.setLanguage('es');
    expect(await service.translateForUi('Loved it.')).toBe('ES:Loved it.');
    expect(await service.translateForUi('Me encantó la película 😍')).toBe(
      'Me encantó la película 😍',
    );
    expect(translate).toHaveBeenCalledTimes(2);
  });

  it('never translates Portuguese or other non-en/es comments', async () => {
    const { api } = createNative('available');
    const { service, workerFactory } = setup({ native: api });

    expect(service.needsTranslation('Muito bom, gostei do filme!', 'auto', 'en')).toBe(false);
    expect(await service.translate('Muito bom, gostei do filme!', 'auto', 'en')).toBe(
      'Muito bom, gostei do filme!',
    );

    expect(api.availability).not.toHaveBeenCalled();
    expect(workerFactory).not.toHaveBeenCalled();
  });

  it('exposes cached translations synchronously and bumps the revision after caching', async () => {
    const translate = vi.fn(async (text: string) => `ES:${text}`);
    const { api } = createNative('available', translate);
    const { service } = setup({ native: api });
    const i18n = TestBed.inject(I18nService);

    expect(service.peek('Hello', 'en', 'es')).toBeUndefined();
    const revisionBefore = service.revision();
    expect(await service.translate('Hello', 'en', 'es')).toBe('ES:Hello');
    expect(service.peek('Hello', 'en', 'es')).toBe('ES:Hello');
    expect(service.revision()).toBeGreaterThan(revisionBefore);

    i18n.setLanguage('en');
    expect(service.peekForUi('Hello')).toBe('Hello');
    i18n.setLanguage('es');
    expect(service.peekForUi('Hello')).toBe('ES:Hello');
  });

  it('translates for the active UI language and returns original copy in English mode', async () => {
    const translate = vi.fn(async (text: string) => `ES:${text}`);
    const { api } = createNative('available', translate);
    const { service } = setup({ native: api });
    const i18n = TestBed.inject(I18nService);

    i18n.setLanguage('en');
    expect(await service.translateForUi('Hello')).toBe('Hello');
    expect(translate).not.toHaveBeenCalled();

    i18n.setLanguage('es');
    expect(await service.translateForUi('Hello')).toBe('ES:Hello');
    expect(translate).toHaveBeenCalledWith('Hello');
  });
});

it('cancels pending translations on demand and ignores late engine results', async () => {
  let release!: (text: string) => void;
  const translate = vi.fn(
    () =>
      new Promise<string>((resolve) => {
        release = resolve;
      }),
  );
  const { api } = createNative('available', translate);
  const { service } = setup({ native: api });

  const pending = service.translate('Hello', 'en', 'es');
  await flushMicrotasks();
  expect(service.translating()).toBe(true);

  service.cancelPending();
  expect(service.translating()).toBe(false);
  expect(service.isPending('Hello', 'en', 'es')).toBe(false);

  release('Hola');
  expect(await pending).toBe('Hello');
  expect(service.peek('Hello', 'en', 'es')).toBeUndefined();
});

it('terminates the fallback worker and resolves pending work when cancelled', async () => {
  const { api: nativeApi } = createNative('unavailable');
  const worker = new FakeWorker();
  const { service } = setup({ native: nativeApi, worker });

  const pending = service.translate('Hello', 'en', 'es');
  await flushMicrotasks();
  expect(worker.posted).toHaveLength(1);

  service.cancelPending();

  expect(worker.terminated).toBe(true);
  expect(service.translating()).toBe(false);
  expect(await pending).toBe('Hello');
});
