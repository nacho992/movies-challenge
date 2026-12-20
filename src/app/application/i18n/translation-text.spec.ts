import { describe, expect, it, vi } from 'vitest';

import {
  detectSourceLanguage,
  resolveTranslationSource,
  shouldTranslateEnglishText,
  translatePreservingSpecialText,
} from './translation-text';

describe('detectSourceLanguage', () => {
  it('detects clear English text', () => {
    expect(detectSourceLanguage('Loved it.')).toBe('en');
    expect(detectSourceLanguage('The movie was great, but the ending was weak.')).toBe('en');
    expect(shouldTranslateEnglishText('I really enjoyed this show.')).toBe(true);
  });

  it('detects Spanish comments so they are never sent to en->es', () => {
    expect(detectSourceLanguage('Me encantó la película')).toBe('es');
    expect(detectSourceLanguage('No me gustó, el final es aburrido')).toBe('es');
    expect(detectSourceLanguage('Muy buena, pero demasiado larga')).toBe('es');
    expect(shouldTranslateEnglishText('Me encantó la película')).toBe(false);
  });

  it('returns unknown for emoji-only, numeric or ambiguous text', () => {
    expect(detectSourceLanguage('😍😍🔥')).toBe('unknown');
    expect(detectSourceLanguage('10/10')).toBe('unknown');
    expect(detectSourceLanguage('Dune')).toBe('unknown');
    expect(shouldTranslateEnglishText('😍😍🔥')).toBe(false);
  });

  it('does not mistake Portuguese for Spanish or English', () => {
    expect(detectSourceLanguage('Muito bom, gostei do filme!')).toBe('unknown');
    expect(detectSourceLanguage('Não gostei, é muito longo.')).toBe('unknown');
  });
});

describe('resolveTranslationSource', () => {
  it('auto-detects English and Spanish and skips already-target-language text', () => {
    expect(resolveTranslationSource('Loved it.', 'auto', 'es')).toBe('en');
    expect(resolveTranslationSource('Me encantó la película 😍', 'auto', 'en')).toBe('es');
    expect(resolveTranslationSource('Loved it.', 'auto', 'en')).toBeNull();
    expect(resolveTranslationSource('Me encantó la película 😍', 'auto', 'es')).toBeNull();
  });

  it('skips Portuguese and unknown text in auto mode', () => {
    expect(resolveTranslationSource('Muito bom, gostei do filme!', 'auto', 'en')).toBeNull();
    expect(resolveTranslationSource('😍😍', 'auto', 'es')).toBeNull();
  });

  it('keeps explicit sources for metadata but rejects a clear opposite language', () => {
    expect(resolveTranslationSource('Action', 'en', 'es')).toBe('en');
    expect(resolveTranslationSource('Loved it.', 'en', 'es')).toBe('en');
    expect(resolveTranslationSource('Me encantó la película', 'en', 'es')).toBeNull();
    expect(resolveTranslationSource('Me encantó la película', 'es', 'en')).toBe('es');
  });
});

describe('translatePreservingSpecialText', () => {
  it('translates only textual parts and preserves emojis and their position', async () => {
    const translate = vi.fn(async (chunk: string) => `ES:${chunk}`);

    const result = await translatePreservingSpecialText('I loved it 😍🔥', translate);

    expect(result).toBe('ES:I loved it 😍🔥');
    expect(translate).toHaveBeenCalledWith('I loved it');
    expect(translate).toHaveBeenCalledTimes(1);
  });

  it('protects URLs, mentions, HTML entities and tags from the engine', async () => {
    const translate = vi.fn(async (chunk: string) => `ES:${chunk}`);

    const result = await translatePreservingSpecialText(
      'Check https://example.com @ana &amp; <b>great</b> movie',
      translate,
    );

    expect(result).toBe('ES:Check https://example.com @ana &amp; <b>ES:great</b> ES:movie');
    expect(translate.mock.calls.map(([chunk]) => chunk)).toEqual(['Check', 'great', 'movie']);
  });

  it('normalizes invisible/control characters without dropping emojis', async () => {
    const translate = vi.fn(async (chunk: string) => chunk);
    const result = await translatePreservingSpecialText('A\u200B great\nmovie 😍', translate);

    expect(result).toBe('A great\nmovie 😍');
  });

  it('chunks long English text before sending it to the engine', async () => {
    const chunks: string[] = [];
    const translate = vi.fn(async (chunk: string) => {
      chunks.push(chunk);
      return `ES:${chunk}`;
    });
    const text = 'This is a sentence about the movie. '.repeat(30);

    const result = await translatePreservingSpecialText(text, translate, 100);

    expect(chunks.length).toBeGreaterThan(1);
    expect(Math.max(...chunks.map((chunk) => chunk.length))).toBeLessThanOrEqual(100);
    expect(result).toContain('ES:This is a sentence about the movie.');
  });

  it('rejects an empty or invalid engine result so callers can keep the original', async () => {
    await expect(translatePreservingSpecialText('Hello', async () => '')).rejects.toThrow(
      'empty result',
    );
    await expect(
      translatePreservingSpecialText('Hello', async () => 'Hola \uFFFD'),
    ).rejects.toThrow('empty result');
  });
});
