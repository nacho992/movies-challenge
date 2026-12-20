import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nService } from '../../../../application/i18n/i18n.service';
import {
  NATIVE_TRANSLATOR,
  TRANSLATION_TIMEOUT_MS,
  TRANSLATION_WORKER_FACTORY,
  type NativeTranslatorApi,
} from '../../../../application/i18n/translation.service';
import type { ReviewSummary } from '../../../../domain/models/review.model';
import { ReviewSummaryComponent } from './review-summary.component';

const legacySummary: ReviewSummary = {
  mediaId: 550,
  language: 'en',
  content: 'Audience opinions are divided, though praise dominates.',
  version: 1,
  generatedAt: '2026-12-09T13:00:00Z',
  reviewCount: 14,
  model: 'gemini-3.5-flash-lite',
  highlights: null,
  criticisms: null,
  divided: null,
  sources: ['tmdb'],
};

const structuredSummary: ReviewSummary = {
  ...legacySummary,
  version: 3,
  highlights: [
    {
      text: 'The soundtrack is the most praised.',
      sources: [{ author: 'Ana', excerpt: 'The soundtrack is brilliant.' }],
    },
  ],
  criticisms: [
    {
      text: 'Pacing drops in the second act.',
      sources: [{ author: 'Beto', excerpt: 'Too long.' }],
    },
  ],
  divided: [],
};

function configure(translator?: NativeTranslatorApi): void {
  TestBed.configureTestingModule({
    providers: [
      { provide: NATIVE_TRANSLATOR, useValue: translator },
      {
        provide: TRANSLATION_WORKER_FACTORY,
        useValue: () => {
          throw new Error('worker disabled in unit tests');
        },
      },
      { provide: TRANSLATION_TIMEOUT_MS, useValue: 1_000 },
    ],
  });
}

function render(
  summary: ReviewSummary,
  language: 'en' | 'es' = 'en',
  translator?: NativeTranslatorApi,
): {
  element: HTMLElement;
  fixture: ReturnType<typeof TestBed.createComponent<ReviewSummaryComponent>>;
} {
  configure(translator);
  const fixture = TestBed.createComponent(ReviewSummaryComponent);
  TestBed.inject(I18nService).setLanguage(language);
  fixture.componentRef.setInput('summary', summary);
  fixture.detectChanges();
  return { element: fixture.nativeElement as HTMLElement, fixture };
}

async function flushMicrotasks(): Promise<void> {
  for (let index = 0; index < 12; index++) {
    await Promise.resolve();
  }
}

describe('ReviewSummaryComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
  });

  it('discloses the AI badge, the review count and the date', () => {
    const text = render(legacySummary).element.textContent ?? '';

    expect(text).toContain('Community analysis');
    expect(text).toContain('based on 14 reviews');
    expect(text).toContain('2026-12-09');
    expect(text).toContain(legacySummary.content);
  });

  it('keeps the disclosure accessible via aria-label', () => {
    const section = render(legacySummary).element.querySelector('section');

    expect(section?.getAttribute('aria-label')).toContain('AI-generated community analysis');
  });

  it('renders the structured sections and hides the empty ones', () => {
    const text = render(structuredSummary).element.textContent ?? '';

    expect(text).toContain('Highlights');
    expect(text).toContain('The soundtrack is the most praised.');
    expect(text).toContain('Recurring criticisms');
    expect(text).toContain('Pacing drops in the second act.');
    expect(text).toContain('Conclusion');
    // divided is empty: its title never renders.
    expect(text).not.toContain('Divided opinions');
  });

  it('keeps the sources behind each claim (collapsed details)', () => {
    const element = render(structuredSummary).element;

    const sources = element.querySelectorAll('details');
    expect(sources).toHaveLength(2);
    expect(sources[0].querySelector('summary')?.textContent).toContain('1 source');
    expect(sources[0].textContent).toContain('Ana');
    expect(sources[0].textContent).toContain('The soundtrack is brilliant.');
  });

  it('falls back to the legacy prose when the version has no analysis', () => {
    const element = render(legacySummary).element;

    expect(element.textContent).not.toContain('Highlights');
    expect(element.querySelectorAll('details')).toHaveLength(0);
  });

  it('translates claims, excerpts and conclusion into the active UI language', async () => {
    const translate = vi.fn(async (text: string) => `ES:${text}`);
    const translator: NativeTranslatorApi = {
      availability: vi.fn(async () => 'available' as const),
      create: vi.fn(async () => ({ translate })),
    };
    const { fixture, element } = render(structuredSummary, 'es', translator);

    await flushMicrotasks();
    fixture.detectChanges();

    const text = element.textContent ?? '';
    expect(text).toContain('ES:The soundtrack is the most praised.');
    expect(text).toContain('ES:The soundtrack is brilliant.');
    expect(text).toContain('ES:Pacing drops in the second act.');
    expect(text).toContain('ES:Too long.');
    expect(text).toContain('ES:Audience opinions are divided, though praise dominates.');
  });

  it('shows a summary already in the active language without invoking the translator', async () => {
    const translate = vi.fn(async (text: string) => `TRANSLATED:${text}`);
    const create = vi.fn(async () => ({ translate }));
    const translator: NativeTranslatorApi = {
      availability: vi.fn(async () => 'available' as const),
      create,
    };
    const spanishSummary: ReviewSummary = {
      ...structuredSummary,
      language: 'es',
      content: 'La recepción es positiva.',
      highlights: [
        {
          text: 'La banda sonora es lo más elogiado.',
          sources: [{ author: 'Ana', excerpt: 'La música es brillante.' }],
        },
      ],
      criticisms: [
        {
          text: 'El ritmo decae en el segundo acto.',
          sources: [{ author: 'Beto', excerpt: 'Demasiado larga.' }],
        },
      ],
    };

    const { fixture, element } = render(spanishSummary, 'es', translator);
    await flushMicrotasks();
    fixture.detectChanges();

    const text = element.textContent ?? '';
    expect(text).toContain('La banda sonora es lo más elogiado.');
    expect(text).toContain('La música es brillante.');
    expect(text).toContain('El ritmo decae en el segundo acto.');
    expect(text).toContain('La recepción es positiva.');
    expect(text).not.toContain('TRANSLATED:');
    expect(create).not.toHaveBeenCalled();
    expect(translate).not.toHaveBeenCalled();
  });
});

describe('ReviewSummaryComponent provenance', () => {
  it('names Trakt only when it actually contributed', () => {
    const text = render({ ...legacySummary, sources: ['trakt'] }).element.textContent ?? '';

    expect(text).toContain('from Trakt');
    expect(text).not.toContain('from TMDB and Trakt');
  });

  it('stays quiet for a TMDB-only analysis', () => {
    const text = render(legacySummary).element.textContent ?? '';

    expect(text).toContain('based on 14 reviews');
    expect(text).not.toContain('Trakt');
  });
});
