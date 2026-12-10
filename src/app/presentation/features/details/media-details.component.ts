import { Dialog } from '@angular/cdk/dialog';
import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';

import type { CastMember, MediaDetails, Video } from '../../../domain/models/media.model';
import type { MediaReview, ReviewSummary } from '../../../domain/models/review.model';
import { BackButtonComponent } from '../../shared/ui/back-button/back-button.component';
import { HorizontalScrollerComponent } from '../../shared/ui/horizontal-scroller/horizontal-scroller.component';
import { PersonCardComponent } from '../../shared/ui/person-card/person-card.component';
import { RatingBadgeComponent } from '../../shared/ui/rating-badge/rating-badge.component';
import { ReviewListComponent } from '../../shared/ui/review-list/review-list.component';
import { ReviewSummaryComponent } from '../../shared/ui/review-summary/review-summary.component';
import { TabItemDirective } from '../../shared/ui/tabs/tab-item.directive';
import { TabsComponent } from '../../shared/ui/tabs/tabs.component';
import { TrailerDialogComponent } from '../../shared/ui/trailer-dialog/trailer-dialog.component';
import { backdropImageUrl, imageUrl } from '../../shared/util/image-url';

@Component({
  selector: 'app-media-details',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    DecimalPipe,
    BackButtonComponent,
    RatingBadgeComponent,
    TabsComponent,
    TabItemDirective,
    PersonCardComponent,
    HorizontalScrollerComponent,
    ReviewSummaryComponent,
    ReviewListComponent,
  ],
  templateUrl: './media-details.component.html',
  styleUrl: './media-details.component.scss',
})
export class MediaDetailsViewComponent {
  readonly details = input.required<MediaDetails>();
  readonly cast = input<readonly CastMember[]>([]);
  readonly videos = input<readonly Video[]>([]);
  readonly castLoading = input(false);
  readonly videosLoading = input(false);

  readonly summary = input<ReviewSummary | null>(null);
  readonly summaryEmpty = input(false);
  readonly summaryLoading = input(false);
  readonly reviews = input<readonly MediaReview[]>([]);
  readonly reviewsLoading = input(false);
  readonly reviewsError = input<string | null>(null);
  readonly reviewsHasMore = input(false);
  readonly loadMoreReviews = output<void>();

  /** Activated tab — a model so DetailsPage can defer work until it opens. */
  readonly tab = model('synopsis');

  protected readonly castSkeletons = [0, 1, 2, 3, 4, 5];
  protected readonly trailerSkeletons = [0, 1, 2];
  protected readonly reviewSkeletons = [0, 1, 2];

  private readonly dialog = inject(Dialog);

  readonly poster = computed(() => imageUrl(this.details().posterPath, 'w500'));

  readonly backdrop = computed(() => backdropImageUrl(this.details().backdropPath));

  readonly youtubeVideos = computed(() =>
    this.videos().filter((video) => video.site === 'YouTube'),
  );

  openTrailer(video: Video): void {
    this.dialog.open(TrailerDialogComponent, {
      data: video,
      panelClass: 'trailer-dialog',
      width: 'min(960px, 94vw)',
      maxWidth: '94vw',
    });
  }
}
