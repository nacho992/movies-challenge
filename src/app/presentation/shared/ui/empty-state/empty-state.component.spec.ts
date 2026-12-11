import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { EmptyStateComponent } from './empty-state.component';

describe('EmptyStateComponent', () => {
  function render(title = 'Sin resultados', message = '', actionLabel: string | null = null) {
    const fixture = TestBed.createComponent(EmptyStateComponent);
    fixture.componentRef.setInput('title', title);
    fixture.componentRef.setInput('message', message);
    fixture.componentRef.setInput('actionLabel', actionLabel);
    return fixture;
  }

  it('renders the title and message in a status region', () => {
    const fixture = render('Sin resultados', 'Prueba otra búsqueda.');
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    const region = element.querySelector('[role="status"]');

    expect(region).not.toBeNull();
    expect(element.querySelector('.empty-state__title')?.textContent?.trim()).toBe(
      'Sin resultados',
    );
    expect(element.querySelector('.empty-state__message')?.textContent?.trim()).toBe(
      'Prueba otra búsqueda.',
    );
  });

  it('hides the action button when no action label is given', () => {
    const fixture = render('Sin resultados', '', null);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('renders the action button and emits action on click', () => {
    const fixture = render('Sin resultados', '¿Reintentamos?', 'Reintentar');
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement | null;
    expect(button?.textContent?.trim()).toBe('Reintentar');

    const spy = vi.fn();
    fixture.componentInstance.action.subscribe(spy);

    button?.click();
    fixture.detectChanges();

    expect(spy).toHaveBeenCalledOnce();
  });
});
