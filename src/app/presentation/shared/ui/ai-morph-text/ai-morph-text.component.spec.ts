import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AiMorphTextComponent } from './ai-morph-text.component';

describe('AiMorphTextComponent', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the phrase and morphs to the next one on the interval', () => {
    const fixture = TestBed.createComponent(AiMorphTextComponent);
    fixture.componentRef.setInput('phrases', ['Reading the reviews…', 'Finding common ground…']);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.ai-morph-text__sr')?.textContent).toBe('Reading the reviews…');
    expect(element.querySelectorAll('.ai-morph-text__word').length).toBe(3);
    expect(element.querySelectorAll('.ai-morph-text__char').length).toBe(
      'Readingthereviews…'.length,
    );

    vi.advanceTimersByTime(3200);
    fixture.detectChanges();

    expect(element.querySelector('.ai-morph-text__sr')?.textContent).toBe('Finding common ground…');
  });

  it('keeps a single phrase without scheduling changes', () => {
    const fixture = TestBed.createComponent(AiMorphTextComponent);
    fixture.componentRef.setInput('phrases', ['Reading the reviews…']);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    vi.advanceTimersByTime(10000);
    fixture.detectChanges();

    expect(element.querySelector('.ai-morph-text__sr')?.textContent).toBe('Reading the reviews…');
    fixture.destroy();
  });
});
