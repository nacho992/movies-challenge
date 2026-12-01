import { CdkOverlayOrigin, OverlayModule, type ConnectedPosition } from '@angular/cdk/overlay';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, input, model } from '@angular/core';

const DEFAULT_POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 },
];

/**
 * Generic connected overlay. Closes on outside click (ignoring the trigger),
 * Escape, detach and navigation. The consumer owns the panel markup/ARIA.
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
      <div class="popover" [attr.role]="role()" [attr.aria-label]="ariaLabel()">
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
    if (event.key !== 'Escape') {
      return;
    }

    event.preventDefault();
    this.open.set(false);
    this.triggerElement().focus();
  }

  protected onDetach(): void {
    if (this.open()) {
      this.open.set(false);
    }
  }

  private triggerElement(): HTMLElement {
    const origin = this.origin();
    return origin instanceof HTMLElement ? origin : origin.elementRef.nativeElement;
  }
}
