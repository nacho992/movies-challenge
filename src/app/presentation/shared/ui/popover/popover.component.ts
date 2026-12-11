import { CdkOverlayOrigin, OverlayModule, type ConnectedPosition } from '@angular/cdk/overlay';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  effect,
  input,
  model,
  viewChild,
} from '@angular/core';

const DEFAULT_POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 },
];

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Generic connected overlay. Closes on outside click (ignoring the trigger),
 * Escape, detach and navigation. The consumer owns the panel markup.
 *
 * Accessibility: the trigger's `aria-expanded` reflects the open state, focus
 * moves to the first focusable element on open, `Tab` stays inside the panel
 * while open, and Escape restores focus to the trigger.
 */
@Component({
  selector: 'app-popover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OverlayModule, NgTemplateOutlet],
  template: `
    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="origin()"
      [cdkConnectedOverlayOpen]="open()"
      [cdkConnectedOverlayPositions]="positions()"
      [cdkConnectedOverlayPanelClass]="panelClass()"
      [cdkConnectedOverlayDisposeOnNavigation]="true"
      (overlayOutsideClick)="onOutsideClick($event)"
      (overlayKeydown)="onKeydown($event)"
      (detach)="onDetach()"
    >
      <div
        #popoverPanel
        class="popover"
        tabindex="-1"
        [attr.role]="role()"
        [attr.aria-label]="ariaLabel()"
      >
        <ng-container [ngTemplateOutlet]="content()" />
      </div>
    </ng-template>
  `,
  styleUrl: './popover.component.scss',
})
export class PopoverComponent {
  readonly origin = input.required<HTMLElement | CdkOverlayOrigin>();
  readonly open = model(false);
  readonly content = input.required<TemplateRef<unknown>>();
  readonly positions = input<ConnectedPosition[]>(DEFAULT_POSITIONS);
  readonly panelClass = input<string | string[]>([]);
  readonly role = input<string | null>(null);
  readonly ariaLabel = input<string | null>(null);
  readonly closeOnOutsideClick = input(true);

  private readonly panel = viewChild<ElementRef<HTMLElement>>('popoverPanel');

  constructor() {
    effect(() => {
      const expanded = this.open();
      this.triggerElement().setAttribute('aria-expanded', String(expanded));
    });

    // The panel viewChild resolves only after a change-detection pass on the
    // overlay's embedded view, so focus moves here (reactively) instead of in
    // a synchronous (attach) handler that could read the query too early.
    effect(() => {
      const panel = this.panel();
      if (!panel || !this.open()) {
        return;
      }

      const element = panel.nativeElement;
      if (element.contains(document.activeElement)) {
        return;
      }

      (this.focusableIn(element)[0] ?? element).focus();
    });
  }

  protected onOutsideClick(event: MouseEvent): void {
    if (!this.closeOnOutsideClick()) {
      return;
    }

    if (this.triggerElement().contains(event.target as Node)) {
      return;
    }

    this.open.set(false);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.open.set(false);
      this.triggerElement().focus();
      return;
    }

    if (event.key === 'Tab' && this.open()) {
      this.trapTab(event);
    }
  }

  protected onDetach(): void {
    if (this.open()) {
      this.open.set(false);
    }
  }

  /** Keeps Tab cycling inside the panel, wrapping at both ends. */
  private trapTab(event: KeyboardEvent): void {
    const panel = this.panel()?.nativeElement;
    if (!panel) {
      return;
    }

    const focusable = this.focusableIn(panel);
    if (!focusable.length) {
      return;
    }

    const current = focusable.indexOf(document.activeElement as HTMLElement);
    if (event.shiftKey) {
      if (current <= 0) {
        event.preventDefault();
        focusable[focusable.length - 1].focus();
      }
    } else if (current === -1 || current === focusable.length - 1) {
      event.preventDefault();
      focusable[0].focus();
    }
  }

  private focusableIn(panel: HTMLElement): HTMLElement[] {
    return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  }

  private triggerElement(): HTMLElement {
    const origin = this.origin();
    return origin instanceof HTMLElement ? origin : origin.elementRef.nativeElement;
  }
}
