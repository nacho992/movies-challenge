import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { I18nService } from '../../../application/i18n/i18n.service';
import { GetMediaDetails, GetMediaRating } from '../../../application/use-cases/media.use-cases';
import { GetMovieReviews, GetReviewSummary } from '../../../application/use-cases/review.use-cases';
import type {
  CastMember,
  MediaDetails,
  MediaType,
  Video,
} from '../../../domain/models/media.model';
import type {
  MediaReview,
  ReviewSummary,
  ReviewSummaryState,
} from '../../../domain/models/review.model';
import { ToastService } from '../../core/toast/toast.service';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { PageSkeletonComponent } from '../../shared/ui/page-skeleton/page-skeleton.component';
import { PagedFeed } from '../../shared/util/paged-feed';
import { MediaDetailsViewComponent } from './media-details.component';

@Component({
  selector: 'app-details-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MediaDetailsViewComponent, EmptyStateComponent, PageSkeletonComponent],
  templateUrl: './details.page.html',
  styleUrl: './details.page.scss',
})
export class DetailsPage {
  private readonly getMediaDetails = inject(GetMediaDetails);
  private readonly getMediaRating = inject(GetMediaRating);
  private readonly getMovieReviews = inject(GetMovieReviews);
  private readonly getReviewSummary = inject(GetReviewSummary);
  private readonly toast = inject(ToastService);
  private readonly location = inject(Location);
  protected readonly i18n = inject(I18nService);

  readonly id = input.required<string>();
  readonly mediaType = input.required<MediaType>();

  private readonly reference = computed(() => ({
    type: this.mediaType(),
    id: Math.trunc(Number(this.id())),
  }));

  readonly details = rxResource({
    params: () => ({ ...this.reference(), language: this.i18n.language() }),
    stream: ({ params }) => this.getMediaDetails.execute(params.type, params.id, params.language),
  });

  /** Trakt score and votes; never the localized TMDB values. */
  readonly rating = rxResource({
    params: () => this.reference(),
    stream: ({ params }) => this.getMediaRating.execute(params.type, params.id),
  });

  readonly media = computed<MediaDetails | null>(() => {
    if (!this.details.hasValue() || !this.rating.hasValue()) {
      return null;
    }
    const item = this.details.value()!;
    const rating = this.rating.value();
    return { ...item, voteAverage: rating.rating, voteCount: rating.votes };
  });

  /** Cast and trailers arrive inside the details response (append_to_response). */
  readonly cast = computed<readonly CastMember[]>(() => this.media()?.cast ?? []);

  readonly trailerVideos = computed<readonly Video[]>(() => this.media()?.videos ?? []);

  /** Paginated Trakt comments feed — same util as the grids, reset on route change. */
  readonly reviewsFeed = new PagedFeed<MediaReview>(
    (page) => this.getMovieReviews.execute(this.reference().type, this.reference().id, page),
    inject(DestroyRef),
    { key: (item) => item.id, errorMessage: () => this.i18n.t('errors.loadContent') },
  );

  /** Active tab — owned here so the summary stays deferred until opened. */
  readonly tab = signal('synopsis');

  /**
   * AI summary — fetched when the Comentarios tab opens, not on page load:
   * a visit that never opens it costs zero summary/Gemini quota. Null params
   * keep the resource idle (and cancel an in-flight poll on navigation).
   */
  readonly summary = rxResource({
    params: () =>
      this.tab() === 'reviews' ? { ...this.reference(), language: this.i18n.language() } : null,
    stream: ({ params }) =>
      this.getReviewSummary.execute(params!.type, params!.id, params!.language),
  });

  readonly reviewSummary = computed<ReviewSummary | null>(() => {
    const value: ReviewSummaryState | null = this.summary.hasValue() ? this.summary.value() : null;
    return value && typeof value === 'object' ? value : null;
  });

  /** Explicit "no material" answer: shown, not hidden (etapa 4). */
  readonly summaryEmpty = computed(
    () => this.summary.hasValue() && this.summary.value() === 'empty',
  );

  /** Temporary capacity answer: tell the user the provider is overloaded. */
  readonly summaryOverloaded = computed(
    () => this.summary.hasValue() && this.summary.value() === 'overloaded',
  );

  readonly summaryLoading = computed(() => this.summary.isLoading());

  constructor() {
    effect(() => {
      if (this.details.error()) {
        untracked(() =>
          setTimeout(() => this.toast.error(this.i18n.t('details.loadErrorToast')), 0),
        );
      }
    });

    effect(() => {
      this.reference();
      untracked(() => {
        // The router reuses this component across ids: a tab left open
        // must not keep the previous title's summary request alive.
        this.tab.set('synopsis');
        this.reviewsFeed.reset();
      });
    });
  }

  goBack(): void {
    this.location.back();
  }
}
