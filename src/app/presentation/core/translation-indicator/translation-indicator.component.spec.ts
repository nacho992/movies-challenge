import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TranslationService } from '../../../application/i18n/translation.service';
import { TranslationIndicatorComponent } from './translation-indicator.component';

describe('TranslationIndicatorComponent', () => {
  const translating = signal(false);

  beforeEach(() => {
    translating.set(false);
    vi.useFakeTimers();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [TranslationIndicatorComponent],
      providers: [{ provide: TranslationService, useValue: { translating } }],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows the glass orb with the translating label only while translating', () => {
    const fixture = TestBed.createComponent(TranslationIndicatorComponent);
    const element = fixture.nativeElement as HTMLElement;

    fixture.detectChanges();
    expect(element.querySelector('.translation-indicator')).toBeNull();

    translating.set(true);
    fixture.detectChanges();

    const indicator = element.querySelector('.translation-indicator');
    expect(indicator?.getAttribute('role')).toBe('status');
    expect(indicator?.getAttribute('aria-label')).toBe('Traduciendo...');
    expect(element.querySelector('.translation-orb')).not.toBeNull();
    expect(element.querySelector('canvas.translation-orb__canvas')).not.toBeNull();
    expect(element.querySelector('.translation-orb__label')).toBeNull();

    translating.set(false);
    fixture.detectChanges();
    expect(element.querySelector('.translation-indicator')).not.toBeNull();
    expect(element.querySelector('.translation-orb--leaving')).not.toBeNull();

    vi.advanceTimersByTime(420);
    fixture.detectChanges();
    expect(element.querySelector('.translation-indicator')).toBeNull();
  });
});
