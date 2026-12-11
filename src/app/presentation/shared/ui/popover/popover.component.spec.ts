import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { PopoverComponent } from './popover.component';

@Component({
  imports: [PopoverComponent],
  template: `
    <button #trigger type="button" (click)="open.set(!open())">Menú</button>
    <app-popover [origin]="trigger" [(open)]="open" [content]="panel" role="menu" />
    <ng-template #panel>
      <button type="button" data-first>Primero</button>
      <button type="button" data-second>Segundo</button>
    </ng-template>
  `,
})
class PopoverHost {
  readonly open = signal(false);
}

function firstButton(): HTMLButtonElement {
  return document.querySelector<HTMLButtonElement>('[data-first]')!;
}

function secondButton(): HTMLButtonElement {
  return document.querySelector<HTMLButtonElement>('[data-second]')!;
}

function triggerButton(fixture: { nativeElement: unknown }): HTMLButtonElement {
  return (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
    'button[type="button"]',
  )!;
}

function keydown(target: HTMLElement, key: string, shift = false): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: shift, bubbles: true }));
}

describe('PopoverComponent', () => {
  function setup() {
    const fixture = TestBed.createComponent(PopoverHost);
    fixture.detectChanges();
    return { fixture, open: fixture.componentInstance.open };
  }

  it('moves focus to the first focusable element when opened', () => {
    const { fixture, open } = setup();

    open.set(true);
    fixture.detectChanges();

    expect(document.querySelector('.popover')).not.toBeNull();
    expect(document.activeElement).toBe(firstButton());
  });

  it('reflects open state as aria-expanded on the trigger', () => {
    const { fixture, open } = setup();
    const trigger = triggerButton(fixture);

    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    open.set(true);
    fixture.detectChanges();

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });

  it('wraps Tab from the last focusable back to the first inside the panel', () => {
    const { fixture, open } = setup();
    open.set(true);
    fixture.detectChanges();

    const last = secondButton();
    last.focus();
    keydown(last, 'Tab');

    expect(document.activeElement).toBe(firstButton());
  });

  it('wraps Shift+Tab from the first focusable back to the last inside the panel', () => {
    const { fixture, open } = setup();
    open.set(true);
    fixture.detectChanges();

    const first = firstButton();
    expect(document.activeElement).toBe(first); // auto-focused on open
    keydown(first, 'Tab', true);

    expect(document.activeElement).toBe(secondButton());
  });

  it('restores focus to the trigger when Escape closes the popover', () => {
    const { fixture, open } = setup();
    const trigger = triggerButton(fixture);
    open.set(true);
    fixture.detectChanges();

    expect(document.activeElement).toBe(firstButton());

    keydown(document.activeElement as HTMLElement, 'Escape');

    expect(open()).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });
});
