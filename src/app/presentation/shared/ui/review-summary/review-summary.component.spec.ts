import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { ReviewSummary } from '../../../../domain/models/review.model';
import { ReviewSummaryComponent } from './review-summary.component';

const summary: ReviewSummary = {
  mediaId: 550,
  content: 'Las opiniones están divididas, aunque predominan los elogios.',
  version: 1,
  generatedAt: '2026-12-09T13:00:00Z',
  reviewCount: 14,
  model: 'gemini-3.5-flash-lite',
};

describe('ReviewSummaryComponent', () => {
  it('discloses the AI badge, the review count and the date', () => {
    const fixture = TestBed.createComponent(ReviewSummaryComponent);
    fixture.componentRef.setInput('summary', summary);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Resumen generado con IA');
    expect(text).toContain('basado en 14 comentarios');
    expect(text).toContain('2026-12-09');
    expect(text).toContain(summary.content);
  });

  it('keeps the disclosure accessible via aria-label', () => {
    const fixture = TestBed.createComponent(ReviewSummaryComponent);
    fixture.componentRef.setInput('summary', summary);
    fixture.detectChanges();

    const section = fixture.nativeElement.querySelector('section');
    expect(section.getAttribute('aria-label')).toContain('generado con IA');
  });
});
