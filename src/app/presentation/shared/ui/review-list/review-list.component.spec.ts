import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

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

function render(reviews: readonly MediaReview[]) {
  const fixture = TestBed.createComponent(ReviewListComponent);
  fixture.componentRef.setInput('reviews', reviews);
  return fixture;
}

describe('ReviewListComponent', () => {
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
