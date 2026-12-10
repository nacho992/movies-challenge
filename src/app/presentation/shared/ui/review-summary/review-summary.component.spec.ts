import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { ReviewSummary } from '../../../../domain/models/review.model';
import { ReviewSummaryComponent } from './review-summary.component';

const legacySummary: ReviewSummary = {
  mediaId: 550,
  content: 'Las opiniones están divididas, aunque predominan los elogios.',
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
      text: 'La banda sonora es lo más elogiado.',
      sources: [{ author: 'Ana', excerpt: 'Música brillante.' }],
    },
  ],
  criticisms: [
    {
      text: 'El ritmo decae en el segundo acto.',
      sources: [{ author: 'Beto', excerpt: 'Demasiado larga.' }],
    },
  ],
  divided: [],
};

function render(summary: ReviewSummary): HTMLElement {
  const fixture = TestBed.createComponent(ReviewSummaryComponent);
  fixture.componentRef.setInput('summary', summary);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('ReviewSummaryComponent', () => {
  it('discloses the AI badge, the review count and the date', () => {
    const text = render(legacySummary).textContent ?? '';

    expect(text).toContain('Análisis de la comunidad');
    expect(text).toContain('basado en 14 comentarios');
    expect(text).toContain('2026-12-09');
    expect(text).toContain(legacySummary.content);
  });

  it('keeps the disclosure accessible via aria-label', () => {
    const section = render(legacySummary).querySelector('section');

    expect(section?.getAttribute('aria-label')).toContain('generado con IA');
  });

  it('renders the structured sections and hides the empty ones', () => {
    const text = render(structuredSummary).textContent ?? '';

    expect(text).toContain('Aspectos destacados');
    expect(text).toContain('La banda sonora es lo más elogiado.');
    expect(text).toContain('Críticas recurrentes');
    expect(text).toContain('El ritmo decae en el segundo acto.');
    expect(text).toContain('Conclusión');
    // divided is empty: its title never renders.
    expect(text).not.toContain('Opiniones divididas');
  });

  it('keeps the sources behind each claim (collapsed details)', () => {
    const element = render(structuredSummary);

    const sources = element.querySelectorAll('details');
    expect(sources).toHaveLength(2);
    expect(sources[0].querySelector('summary')?.textContent).toContain('1 fuente');
    expect(sources[0].textContent).toContain('Ana');
    expect(sources[0].textContent).toContain('Música brillante.');
  });

  it('falls back to the legacy prose when the version has no analysis', () => {
    const element = render(legacySummary);

    expect(element.textContent).not.toContain('Aspectos destacados');
    expect(element.querySelectorAll('details')).toHaveLength(0);
  });
});

describe('ReviewSummaryComponent provenance', () => {
  it('names Trakt only when it actually contributed', () => {
    const traktOnly = { ...legacySummary, sources: ['trakt'] };
    const fixture = TestBed.createComponent(ReviewSummaryComponent);
    fixture.componentRef.setInput('summary', traktOnly);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('de Trakt');
    expect(fixture.nativeElement.textContent).not.toContain('TMDB y Trakt');
  });

  it('stays quiet for a TMDB-only analysis', () => {
    const fixture = TestBed.createComponent(ReviewSummaryComponent);
    fixture.componentRef.setInput('summary', legacySummary);
    fixture.detectChanges();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('basado en 14 comentarios');
    expect(text).not.toContain('Trakt');
  });
});
