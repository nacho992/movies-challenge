import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  contentChildren,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';

import { TabItemDirective } from './tab-item.directive';

/** Running instance counter: keeps generated tab/panel ids unique per instance. */
let nextTabsInstance = 0;

@Component({
  selector: 'app-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  template: `
    <div class="tabs" [class.tabs--sticky]="stickyNav()">
      <div class="tabs__list" role="tablist" #list>
        <span
          class="tabs__indicator"
          aria-hidden="true"
          [class.tabs__indicator--visible]="indicator().visible"
          [style.width.px]="indicator().width"
          [style.transform]="'translateX(' + indicator().left + 'px)'"
        ></span>
        @for (tab of tabs(); track tab.id()) {
          <button
            type="button"
            role="tab"
            class="tabs__tab"
            [id]="tabId(tab.id())"
            [attr.aria-selected]="tab.id() === active()"
            [attr.aria-controls]="panelId(tab.id())"
            [attr.tabindex]="tab.id() === active() ? 0 : -1"
            (click)="select(tab.id())"
            (keydown)="onKeydown($event)"
          >
            {{ tab.label() }}
          </button>
        }
      </div>

      @if (activeTemplate(); as template) {
        @for (entry of [active()]; track entry) {
          <div
            class="tabs__panel"
            role="tabpanel"
            [id]="panelId(active())"
            [attr.aria-labelledby]="tabId(active())"
            tabindex="0"
          >
            <ng-container [ngTemplateOutlet]="template" />
          </div>
        }
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
    `,
  ],
})
export class TabsComponent {
  readonly active = model.required<string>();
  readonly stickyNav = input(false);

  protected readonly tabs = contentChildren(TabItemDirective);

  protected readonly indicator = signal({ left: 0, width: 0, visible: false });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly listRef = viewChild<ElementRef<HTMLElement>>('list');

  /** Instance-unique prefix so two instances with the same tab ids never collide. */
  private readonly instanceId = `tabs-${++nextTabsInstance}`;

  constructor() {
    afterRenderEffect((onCleanup) => {
      const list = this.listRef()?.nativeElement;
      this.tabs();
      this.active();
      if (!list) {
        return;
      }

      const update = () => {
        const active = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
        if (!active) {
          this.indicator.set({ left: 0, width: 0, visible: false });
          return;
        }
        const listRect = list.getBoundingClientRect();
        const tabRect = active.getBoundingClientRect();
        this.indicator.set({
          left: tabRect.left - listRect.left - list.clientLeft,
          width: tabRect.width,
          visible: tabRect.width > 0,
        });
      };

      update();
      window.addEventListener('resize', update);
      onCleanup(() => window.removeEventListener('resize', update));

      if (typeof ResizeObserver === 'undefined') {
        return;
      }
      const observer = new ResizeObserver(update);
      observer.observe(list);
      onCleanup(() => observer.disconnect());
    });
  }

  protected readonly activeTemplate = computed(
    () => this.tabs().find((tab) => tab.id() === this.active())?.template,
  );

  protected tabId(id: string): string {
    return `${this.instanceId}-tab-${id}`;
  }

  protected panelId(id: string): string {
    return `${this.instanceId}-panel-${id}`;
  }

  protected select(id: string): void {
    this.active.set(id);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const tabs = this.tabs();
    if (!tabs.length) {
      return;
    }

    const current = Math.max(
      0,
      tabs.findIndex((tab) => tab.id() === this.active()),
    );

    let next: number;
    switch (event.key) {
      case 'ArrowRight':
        next = (current + 1) % tabs.length;
        break;
      case 'ArrowLeft':
        next = (current - 1 + tabs.length) % tabs.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = tabs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const id = tabs[next].id();
    this.select(id);
    this.host.nativeElement.querySelector<HTMLElement>(`#${this.tabId(id)}`)?.focus();
  }
}
