import { Directive, TemplateRef, inject, input } from '@angular/core';

/** A single tab: content template plus its label. */
@Directive({ selector: '[appTab]' })
export class TabItemDirective {
  readonly id = input.required<string>({ alias: 'appTab' });
  readonly label = input.required<string>();
  readonly template = inject(TemplateRef);
}
