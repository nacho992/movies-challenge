import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { TabItemDirective } from './tab-item.directive';
import { TabsComponent } from './tabs.component';

/**
 * Two instances using identical tab inputs — the collision case: both would
 * generate `id="tab-one"`/`id="panel-one"` and break aria-controls resolution.
 */
@Component({
  imports: [TabsComponent, TabItemDirective],
  template: `
    <app-tabs [(active)]="activeA">
      <ng-template appTab="one" label="Uno">Contenido A1</ng-template>
      <ng-template appTab="two" label="Dos">Contenido A2</ng-template>
    </app-tabs>
    <app-tabs [(active)]="activeB">
      <ng-template appTab="one" label="Uno">Contenido B1</ng-template>
      <ng-template appTab="two" label="Dos">Contenido B2</ng-template>
    </app-tabs>
  `,
})
class TwoTabsHost {
  readonly activeA = signal('one');
  readonly activeB = signal('one');
}

function hostEl(fixture: { nativeElement: unknown }): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

function activeTabOf(tabsEl: HTMLElement): HTMLElement {
  return tabsEl.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')!;
}

function panelOf(tabsEl: HTMLElement): HTMLElement {
  return tabsEl.querySelector<HTMLElement>('[role="tabpanel"]')!;
}

describe('TabsComponent', () => {
  it('generates unique tab and panel ids across two instances with the same inputs', () => {
    const fixture = TestBed.createComponent(TwoTabsHost);
    fixture.detectChanges();
    const host = hostEl(fixture);

    const tabs = Array.from(host.querySelectorAll<HTMLElement>('[role="tab"]'));
    const ids = tabs.map((tab) => tab.id);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
  });

  it('resolves aria-controls and aria-labelledby within the same instance', () => {
    const fixture = TestBed.createComponent(TwoTabsHost);
    fixture.detectChanges();
    const host = hostEl(fixture);

    const instances = Array.from(host.querySelectorAll<HTMLElement>('app-tabs'));
    expect(instances).toHaveLength(2);

    for (const tabsEl of instances) {
      const tab = activeTabOf(tabsEl);
      const panelId = tab.getAttribute('aria-controls')!;
      const panel = document.getElementById(panelId);
      // The controlled panel must exist and live inside this same instance.
      expect(panel).not.toBeNull();
      expect(tabsEl.contains(panel!)).toBe(true);
      expect(panel!.id).toBe(panelId);

      // The panel must point back at its own tab, not the other instance's.
      const labelledBy = panel!.getAttribute('aria-labelledby')!;
      expect(document.getElementById(labelledBy)).toBe(tab);
    }
  });

  it('gives the tabpanel tabindex=0 so it is keyboard scrollable', () => {
    const fixture = TestBed.createComponent(TwoTabsHost);
    fixture.detectChanges();
    const host = hostEl(fixture);

    const instances = Array.from(host.querySelectorAll<HTMLElement>('app-tabs'));
    for (const tabsEl of instances) {
      expect(panelOf(tabsEl).getAttribute('tabindex')).toBe('0');
    }
  });

  it('keeps arrow-key navigation working across the generated ids', () => {
    const fixture = TestBed.createComponent(TwoTabsHost);
    fixture.detectChanges();
    const host = hostEl(fixture);

    const [first] = Array.from(host.querySelectorAll<HTMLElement>('app-tabs'));
    const tab = activeTabOf(first);
    tab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    fixture.detectChanges();

    expect(fixture.componentInstance.activeA()).toBe('two');
    expect(document.activeElement?.id).toBe(panelOf(first).getAttribute('aria-labelledby'));
  });
});
