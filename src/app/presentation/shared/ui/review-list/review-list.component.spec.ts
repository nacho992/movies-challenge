import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nService } from '../../../../application/i18n/i18n.service';
import {
  NATIVE_TRANSLATOR,
  TRANSLATION_TIMEOUT_MS,
  TRANSLATION_WORKER_FACTORY,
  type NativeTranslatorApi,
} from '../../../../application/i18n/translation.service';

import type { MediaReview } from '../../../../domain/models/review.model';
import { ReviewListComponent } from './review-list.component';

function review(overrides: Partial<MediaReview> = {}): MediaReview {
  return {
    id: 'r1',
    author: 'Crítico Uno',
    content: 'Breve.',
    createdAt: '2026-11-20T14:32:11Z',
    rating: 8,
    avatarPath: null,
    ...overrides,
  };
}

function render(reviews: readonly MediaReview[], native?: NativeTranslatorApi) {
  TestBed.configureTestingModule({
    providers: [
      { provide: NATIVE_TRANSLATOR, useValue: native },
      {
        provide: TRANSLATION_WORKER_FACTORY,
        useValue: () => {
          throw new Error('worker disabled in unit tests');
        },
      },
      { provide: TRANSLATION_TIMEOUT_MS, useValue: 1_000 },
    ],
  });
  const fixture = TestBed.createComponent(ReviewListComponent);
  fixture.componentRef.setInput('reviews', reviews);
  return fixture;
}

async function flushMicrotasks(): Promise<void> {
  for (let index = 0; index < 12; index++) {
    await Promise.resolve();
  }
}

describe('ReviewListComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get(this: HTMLElement) {
        return this.classList?.contains('review-list__content') ? 100 : 0;
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get(this: HTMLElement) {
        if (!this.classList?.contains('review-list__content')) {
          return 0;
        }
        const text = this.textContent ?? '';
        if (text.includes('NO_OVERFLOW')) {
          return 100;
        }
        return text.length > 320 ? 400 : 100;
      },
    });
  });
  it('renders authors, dates and rating badges', () => {
    const fixture = render([review(), review({ id: 'r2', author: 'Otro', rating: null })]);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Crítico Uno');
    expect(text).toContain('Otro');
    expect(text).toContain('2026-11-20');

    // Rating badge only for the review that carries one.
    expect(fixture.nativeElement.querySelectorAll('app-rating-badge')).toHaveLength(1);
  });

  it('translates review content to Spanish while keeping authors unchanged', async () => {
    const translate = vi.fn(async (text: string) => `ES:${text}`);
    const native: NativeTranslatorApi = {
      availability: vi.fn(async () => 'available' as const),
      create: vi.fn(async () => ({ translate })),
    };
    const fixture = render([review({ author: 'Crítico Uno', content: 'Loved it.' })], native);
    TestBed.inject(I18nService).setLanguage('es');
    fixture.detectChanges();
    await flushMicrotasks();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.review-list__content')?.textContent?.trim()).toBe(
      'ES:Loved it.',
    );
    expect(fixture.nativeElement.querySelector('.review-list__author')?.textContent?.trim()).toBe(
      'Crítico Uno',
    );
    expect(translate).toHaveBeenCalledWith('Loved it.');
  });

  it('auto-translates only the first five reviews and offers buttons for the rest', async () => {
    const translate = vi.fn(async (text: string) => `ES:${text}`);
    const native: NativeTranslatorApi = {
      availability: vi.fn(async () => 'available' as const),
      create: vi.fn(async () => ({ translate })),
    };
    const reviews = Array.from({ length: 7 }, (_, index) =>
      review({ id: `r${index}`, content: `Text ${index}` }),
    );
    const fixture = render(reviews, native);
    TestBed.inject(I18nService).setLanguage('es');
    fixture.detectChanges();
    await flushMicrotasks();
    fixture.detectChanges();

    const contents = Array.from(
      fixture.nativeElement.querySelectorAll('.review-list__content') as NodeListOf<HTMLElement>,
    ).map((node) => node.textContent?.trim());
    expect(contents.slice(0, 5)).toEqual([
      'ES:Text 0',
      'ES:Text 1',
      'ES:Text 2',
      'ES:Text 3',
      'ES:Text 4',
    ]);
    expect(contents.slice(5)).toEqual(['Text 5', 'Text 6']);
    expect(translate).toHaveBeenCalledTimes(5);
    expect(fixture.nativeElement.querySelectorAll('.review-list__translate')).toHaveLength(2);
  });

  it('translates a gated review on demand from its button', async () => {
    const translate = vi.fn(async (text: string) => `ES:${text}`);
    const native: NativeTranslatorApi = {
      availability: vi.fn(async () => 'available' as const),
      create: vi.fn(async () => ({ translate })),
    };
    const reviews = Array.from({ length: 6 }, (_, index) =>
      review({ id: `r${index}`, content: `Text ${index}` }),
    );
    const fixture = render(reviews, native);
    TestBed.inject(I18nService).setLanguage('es');
    fixture.detectChanges();
    await flushMicrotasks();
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector(
      '.review-list__translate',
    ) as HTMLButtonElement;
    expect(button.textContent?.trim()).toBe('Traducir');
    button.click();
    fixture.detectChanges();
    await flushMicrotasks();
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelectorAll('.review-list__content')[5]?.textContent?.trim(),
    ).toBe('ES:Text 5');
    expect(translate).toHaveBeenCalledTimes(6);
    expect(fixture.nativeElement.querySelectorAll('.review-list__translate')).toHaveLength(0);
  });

  it('translates Spanish reviews to English and leaves English unchanged in English UI', async () => {
    const translate = vi.fn(async (text: string) => `EN:${text}`);
    const native: NativeTranslatorApi = {
      availability: vi.fn(async () => 'available' as const),
      create: vi.fn(async () => ({ translate })),
    };
    const fixture = render(
      [
        review({ id: 'en', content: 'Loved it.' }),
        review({ id: 'es', content: 'Me encantó la película 😍' }),
      ],
      native,
    );
    TestBed.inject(I18nService).setLanguage('en');
    fixture.detectChanges();
    await flushMicrotasks();
    fixture.detectChanges();

    const contents = Array.from(
      fixture.nativeElement.querySelectorAll('.review-list__content') as NodeListOf<HTMLElement>,
    ).map((node) => node.textContent?.trim());
    expect(contents).toEqual(['Loved it.', 'EN:Me encantó la película 😍']);
    expect(translate).toHaveBeenCalledTimes(1);
    expect(translate).toHaveBeenCalledWith('Me encantó la película');
  });

  it('does not translate Portuguese reviews or offer them a translate button', async () => {
    const translate = vi.fn(async (text: string) => `ES:${text}`);
    const native: NativeTranslatorApi = {
      availability: vi.fn(async () => 'available' as const),
      create: vi.fn(async () => ({ translate })),
    };
    const reviews = [
      ...Array.from({ length: 5 }, (_, index) =>
        review({ id: `r${index}`, content: `Loved it ${index}` }),
      ),
      review({ id: 'pt', content: 'Muito bom, gostei do filme!' }),
    ];
    const fixture = render(reviews, native);
    TestBed.inject(I18nService).setLanguage('es');
    fixture.detectChanges();
    await flushMicrotasks();
    fixture.detectChanges();

    const contents = Array.from(
      fixture.nativeElement.querySelectorAll('.review-list__content') as NodeListOf<HTMLElement>,
    ).map((node) => node.textContent?.trim());
    expect(contents[5]).toBe('Muito bom, gostei do filme!');
    expect(translate).not.toHaveBeenCalledWith('Muito bom, gostei do filme!');
    expect(fixture.nativeElement.querySelectorAll('.review-list__translate')).toHaveLength(0);
  });

  it('does not translate Spanish reviews or show them a translate button', async () => {
    const translate = vi.fn(async (text: string) => `ES:${text}`);
    const native: NativeTranslatorApi = {
      availability: vi.fn(async () => 'available' as const),
      create: vi.fn(async () => ({ translate })),
    };
    const reviews = [
      ...Array.from({ length: 5 }, (_, index) =>
        review({ id: `r${index}`, content: `Loved it ${index}` }),
      ),
      review({ id: 'r5', content: 'Me encantó la película 😍' }),
    ];
    const fixture = render(reviews, native);
    TestBed.inject(I18nService).setLanguage('es');
    fixture.detectChanges();
    await flushMicrotasks();
    fixture.detectChanges();

    const contents = Array.from(
      fixture.nativeElement.querySelectorAll('.review-list__content') as NodeListOf<HTMLElement>,
    ).map((node) => node.textContent?.trim());
    expect(contents[5]).toBe('Me encantó la película 😍');
    expect(translate).not.toHaveBeenCalledWith('Me encantó la película 😍');
    expect(fixture.nativeElement.querySelectorAll('.review-list__translate')).toHaveLength(0);
  });

  it('hides the toggle when long text fits inside the clamp', () => {
    const content = `${'x'.repeat(400)} NO_OVERFLOW`;
    const fixture = render([review({ content })]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.review-list__toggle')).toBeNull();
  });

  it('collapses long reviews and expands on demand', async () => {
    const long = review({ content: 'x'.repeat(600) });
    const fixture = render([long]);
    fixture.detectChanges();

    const content = fixture.nativeElement.querySelector('.review-list__content');
    const toggle = fixture.nativeElement.querySelector('.review-list__toggle');

    expect(content.classList).not.toContain('review-list__content--expanded');
    expect(toggle.textContent.trim()).toBe('Ver más');

    toggle.click();
    fixture.detectChanges();

    expect(content.classList).toContain('review-list__content--expanded');
    expect(toggle.textContent.trim()).toBe('Ver menos');
  });

  it('hides the toggle for short reviews', () => {
    const fixture = render([review()]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.review-list__toggle')).toBeNull();
  });

  it('renders a placeholder instead of a broken image when there is no avatar', () => {
    const fixture = render([review({ author: 'Crítico Uno', avatarPath: null })]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('img.review-list__avatar')).toBeNull();
    const placeholder = fixture.nativeElement.querySelector('.review-list__avatar--empty');
    expect(placeholder).not.toBeNull();
    expect(placeholder.textContent.trim()).toBe('C');
  });

  it('shows the load-more button only while there are more pages', () => {
    const fixture = render([review()]);
    fixture.componentRef.setInput('hasMore', true);
    fixture.detectChanges();

    const more = fixture.nativeElement.querySelector('.review-list__more');
    expect(more.textContent).toContain('Cargar más comentarios');
  });

  it('emits loadMore when the button is clicked', () => {
    const fixture = render([review()]);
    fixture.componentRef.setInput('hasMore', true);
    fixture.detectChanges();

    const spy = vi.fn();
    fixture.componentInstance.loadMore.subscribe(spy);

    fixture.nativeElement.querySelector('.review-list__more').click();

    expect(spy).toHaveBeenCalledOnce();
  });
});
