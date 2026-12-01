import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { RatingBadgeComponent } from './rating-badge.component';

describe('RatingBadgeComponent', () => {
  it('renders the clamped value', () => {
    const fixture = TestBed.createComponent(RatingBadgeComponent);
    fixture.componentRef.setInput('value', 8.4);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('8.4');
  });

  it('clamps values above ten', () => {
    const fixture = TestBed.createComponent(RatingBadgeComponent);
    fixture.componentRef.setInput('value', 14);
    fixture.detectChanges();

    expect(fixture.componentInstance.clamped()).toBe(10);
  });
});
