import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

import type { MediaReview } from '../../../../domain/models/review.model';
import { imageUrl } from '../../util/image-url';
import { RatingBadgeComponent } from '../rating-badge/rating-badge.component';

/**
 * Review list (dumb): renders the user reviews of the Comentarios tab
 * with per-item expand/collapse for long texts and an explicit
 * "load more" pagination button.
 */
@Component({
  selector: 'app-review-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RatingBadgeComponent],
  templateUrl: './review-list.component.html',
  styleUrl: './review-list.component.scss',
})
export class ReviewListComponent {
  readonly reviews = input.required<readonly MediaReview[]>();
  readonly hasMore = input(false);
  readonly loading = input(false);
  readonly loadMore = output<void>();

  private readonly expandedSignal = signal<ReadonlySet<string>>(new Set());

  protected isExpanded(reviewId: string): boolean {
    return this.expandedSignal().has(reviewId);
  }

  protected toggle(reviewId: string): void {
    this.expandedSignal.update((current) => {
      const next = new Set(current);
      if (next.has(reviewId)) {
        next.delete(reviewId);
      } else {
        next.add(reviewId);
      }
      return next;
    });
  }

  /** Long texts get a clamp; this is the heuristic for showing the toggle. */
  protected isLong(review: MediaReview): boolean {
    return review.content.length > 320;
  }

  protected avatar(review: MediaReview): string {
    return imageUrl(review.avatarPath, 'w185');
  }
}
