import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Two-column page placeholder (media + text lines) shared by the details and
 * person routes, which have the same header shape.
 */
@Component({
  selector: 'app-page-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-skeleton" aria-hidden="true">
      <div class="skeleton page-skeleton__media"></div>

      <div class="page-skeleton__info">
        <div class="skeleton page-skeleton__line page-skeleton__line--title"></div>
        <div class="skeleton page-skeleton__line page-skeleton__line--short"></div>
        <div class="skeleton page-skeleton__line"></div>
      </div>
    </div>
  `,
  styleUrl: './page-skeleton.component.scss',
})
export class PageSkeletonComponent {}
