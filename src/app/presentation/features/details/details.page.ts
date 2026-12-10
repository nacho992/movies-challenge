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

import {
  GetCredits,
  GetMediaDetails,
  GetVideos,
} from '../../../application/use-cases/media.use-cases';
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
  private readonly getCredits = inject(GetCredits);
  private readonly getVideos = inject(GetVideos);
  private readonly getMovieReviews = inject(GetMovieReviews);
  private readonly getReviewSummary = inject(GetReviewSummary);
  private readonly toast = inject(ToastService);
  private readonly location = inject(Location);

  readonly id = input.required<string>();
  readonly mediaType = input.required<MediaType>();

  private readonly reference = computed(() => ({
    type: this.mediaType(),
    id: Math.trunc(Number(this.id())),
  }));

  readonly details = rxResource({
    params: () => this.reference(),
    stream: ({ params }) => this.getMediaDetails.execute(params.type, params.id),
  });

  readonly credits = rxResource({
    params: () => this.reference(),
    stream: ({ params }) => this.getCredits.execute(params.type, params.id),
  });

  readonly videos = rxResource({
    params: () => this.reference(),
    stream: ({ params }) => this.getVideos.execute(params.type, params.id),
  });

  readonly media = computed<MediaDetails | null>(() =>
    this.details.hasValue() ? this.details.value()! : null,
  );

  readonly cast = computed<readonly CastMember[]>(() =>
    this.credits.hasValue() ? this.credits.value()! : [],
  );

  readonly trailerVideos = computed<readonly Video[]>(() =>
    this.videos.hasValue() ? this.videos.value()! : [],
  );

  /** Paginated reviews feed — same util as the grids, reset on route change. */
  readonly reviewsFeed = new PagedFeed<MediaReview>(
    (page) => this.getMovieReviews.execute(this.reference().type, this.reference().id, page),
    inject(DestroyRef),
    { key: (item) => item.id },
  );

  /** Active tab — owned here so the summary stays deferred until opened. */
  readonly tab = signal('synopsis');

  /**
   * AI summary — fetched when the Comentarios tab opens, not on page load:
   * a visit that never opens it costs zero TMDB/Gemini quota. Null params
   * keep the resource idle (and cancel an in-flight poll on navigation).
   */
  readonly summary = rxResource({
    params: () => (this.tab() === 'reviews' ? this.reference() : null),
    stream: ({ params }) => this.getReviewSummary.execute(params!.type, params!.id),
  });

  readonly reviewSummary = computed<ReviewSummary | null>(() => {
    const value: ReviewSummaryState | null = this.summary.hasValue() ? this.summary.value() : null;
    return value && value !== 'empty' ? value : null;
  });

  /** Explicit "no material" answer: shown, not hidden (etapa 4). */
  readonly summaryEmpty = computed(
    () => this.summary.hasValue() && this.summary.value() === 'empty',
  );

  readonly summaryLoading = computed(() => this.summary.isLoading());

  constructor() {
    effect(() => {
      if (this.details.error()) {
        untracked(() => setTimeout(() => this.toast.error('No pudimos cargar los detalles.'), 0));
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
