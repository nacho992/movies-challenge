import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  output,
  signal,
  viewChildren,
} from '@angular/core';

import { I18nService } from '../../../../application/i18n/i18n.service';
import { TranslationService } from '../../../../application/i18n/translation.service';
import type { MediaReview } from '../../../../domain/models/review.model';
import { imageUrl } from '../../util/image-url';
import { RatingBadgeComponent } from '../rating-badge/rating-badge.component';
import { TranslateDirective } from '../translate/translate.directive';

const AUTO_TRANSLATE_LIMIT = 5;

/**
 * Review list (dumb): renders the user reviews of the Comentarios tab
 * with per-item expand/collapse for long texts and an explicit
 * "load more" pagination button.
 */
@Component({
  selector: 'app-review-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RatingBadgeComponent, TranslateDirective],
  templateUrl: './review-list.component.html',
  styleUrl: './review-list.component.scss',
})
export class ReviewListComponent {
  protected readonly i18n = inject(I18nService);
  private readonly translation = inject(TranslationService);
  readonly reviews = input.required<readonly MediaReview[]>();
  protected readonly autoSource = 'auto' as const;
  readonly hasMore = input(false);
  readonly loading = input(false);
  readonly loadMore = output<void>();

  private readonly expandedSignal = signal<ReadonlySet<string>>(new Set());
  private readonly manualTranslations = signal<ReadonlySet<string>>(new Set());
  private readonly overflowing = signal<ReadonlySet<string>>(new Set());
  private readonly contentElements = viewChildren<ElementRef<HTMLElement>>('reviewContent');

  constructor() {
    afterRenderEffect(() => {
      this.reviews();
      this.i18n.language();
      this.translation.revision();
      const expanded = this.expandedSignal();
      const previous = this.overflowing();
      const next = new Set<string>();

      for (const elementRef of this.contentElements()) {
        const element = elementRef.nativeElement;
        const reviewId = element.dataset['reviewId'];
        if (!reviewId) {
          continue;
        }
        if (expanded.has(reviewId)) {
          if (previous.has(reviewId)) {
            next.add(reviewId);
          }
          continue;
        }
        if (element.scrollHeight > element.clientHeight + 1) {
          next.add(reviewId);
        }
      }

      if (!sameSet(next, previous)) {
        this.overflowing.set(next);
      }
    });
  }

  protected shouldTranslate(review: MediaReview, index: number): boolean {
    return index < AUTO_TRANSLATE_LIMIT || this.manualTranslations().has(review.id);
  }

  protected showTranslateButton(review: MediaReview, index: number): boolean {
    return (
      index >= AUTO_TRANSLATE_LIMIT &&
      !this.manualTranslations().has(review.id) &&
      this.translation.needsTranslation(review.content, 'auto', this.i18n.language())
    );
  }

  protected translateReview(reviewId: string): void {
    this.manualTranslations.update((current) => new Set(current).add(reviewId));
  }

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

  /** Only reviews that actually overflow the CSS clamp get the toggle. */
  protected isLong(review: MediaReview): boolean {
    return this.overflowing().has(review.id);
  }

  protected avatar(review: MediaReview): string {
    return imageUrl(review.avatarPath, 'w185');
  }

  protected initial(author: string): string {
    return author.trim().charAt(0).toUpperCase() || '?';
  }
}

function sameSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) {
    return false;
  }
  for (const value of a) {
    if (!b.has(value)) {
      return false;
    }
  }
  return true;
}
