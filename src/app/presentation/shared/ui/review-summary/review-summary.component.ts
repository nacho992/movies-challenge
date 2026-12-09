import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { ReviewSummary } from '../../../../domain/models/review.model';

/**
 * AI-generated review summary block (dumb): the glass card shown at the
 * top of the Comentarios tab. Transparency is part of the product rule —
 * the badge and the review count are always visible.
 */
@Component({
  selector: 'app-review-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './review-summary.component.html',
  styleUrl: './review-summary.component.scss',
})
export class ReviewSummaryComponent {
  readonly summary = input.required<ReviewSummary>();
}
