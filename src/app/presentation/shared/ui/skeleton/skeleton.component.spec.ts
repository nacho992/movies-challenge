import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { SkeletonComponent } from './skeleton.component';

describe('SkeletonComponent', () => {
  it('renders six card skeletons by default on a display:contents host', () => {
    const fixture = TestBed.createComponent(SkeletonComponent);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    const blocks = element.querySelectorAll('div.skeleton');

    expect(blocks).toHaveLength(6);
    blocks.forEach((block) => {
      expect(block.classList).toContain('skeleton--card');
    });
  });

  it('renders the requested count of block skeletons', () => {
    const fixture = TestBed.createComponent(SkeletonComponent);
    fixture.componentRef.setInput('count', 3);
    fixture.componentRef.setInput('variant', 'block');
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    const blocks = element.querySelectorAll('div.skeleton');

    expect(blocks).toHaveLength(3);
    blocks.forEach((block) => {
      expect(block.classList).not.toContain('skeleton--card');
    });
  });
});
