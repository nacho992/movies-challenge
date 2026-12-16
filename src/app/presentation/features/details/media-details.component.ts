import { Dialog } from '@angular/cdk/dialog';
import { Overlay } from '@angular/cdk/overlay';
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

import { I18nService } from '../../../application/i18n/i18n.service';
import { injectUiTranslation } from '../../../application/i18n/ui-translation';
import type { CastMember, MediaDetails, Video } from '../../../domain/models/media.model';
import type { MediaReview, ReviewSummary } from '../../../domain/models/review.model';
import { Flip, prefersReducedMotion } from '../../shared/anim/gsap';
import { BackButtonComponent } from '../../shared/ui/back-button/back-button.component';
import { HorizontalScrollerComponent } from '../../shared/ui/horizontal-scroller/horizontal-scroller.component';
import { ImageViewerComponent } from '../../shared/ui/image-viewer/image-viewer.component';
import type { ImageViewerData } from '../../shared/ui/image-viewer/image-viewer.model';
import { PersonCardComponent } from '../../shared/ui/person-card/person-card.component';
import { PosterDeckComponent } from '../../shared/ui/poster-deck/poster-deck.component';
import { AiMorphTextComponent } from '../../shared/ui/ai-morph-text/ai-morph-text.component';
import { RatingBadgeComponent } from '../../shared/ui/rating-badge/rating-badge.component';
import { ReviewListComponent } from '../../shared/ui/review-list/review-list.component';
import { ReviewSummaryComponent } from '../../shared/ui/review-summary/review-summary.component';
import { TabItemDirective } from '../../shared/ui/tabs/tab-item.directive';
import { TabsComponent } from '../../shared/ui/tabs/tabs.component';
import { TrailerDialogComponent } from '../../shared/ui/trailer-dialog/trailer-dialog.component';
import { TranslateDirective } from '../../shared/ui/translate/translate.directive';
import { backdropImageUrl, imageSrcSet, imageUrl } from '../../shared/util/image-url';

@Component({
  selector: 'app-media-details',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    DecimalPipe,
    BackButtonComponent,
    AiMorphTextComponent,
    RatingBadgeComponent,
    TabsComponent,
    TabItemDirective,
    PersonCardComponent,
    HorizontalScrollerComponent,
    ReviewSummaryComponent,
    ReviewListComponent,
    PosterDeckComponent,
    TranslateDirective,
  ],
  templateUrl: './media-details.component.html',
  styleUrl: './media-details.component.scss',
})
export class MediaDetailsViewComponent {
  readonly details = input.required<MediaDetails>();
  readonly cast = input<readonly CastMember[]>([]);
  readonly videos = input<readonly Video[]>([]);

  readonly summary = input<ReviewSummary | null>(null);
  readonly summaryEmpty = input(false);
  readonly summaryOverloaded = input(false);
  readonly summaryLoading = input(false);
  readonly reviews = input<readonly MediaReview[]>([]);
  readonly reviewsLoading = input(false);
  readonly reviewsError = input<string | null>(null);
  readonly reviewsHasMore = input(false);
  readonly loadMoreReviews = output<void>();

  /** Activated tab — a model so DetailsPage can defer work until it opens. */
  readonly tab = model('synopsis');

  private readonly translateText = injectUiTranslation();
  readonly translatedTagline = this.translateText(() => this.details().tagline ?? '');
  readonly translatedOverview = this.translateText(() => this.details().overview);

  protected readonly reviewSkeletons = [0, 1, 2];

  protected readonly summaryLoadingPhrases = computed(() => [
    this.i18n.t('summary.loadingOne'),
    this.i18n.t('summary.loadingTwo'),
    this.i18n.t('summary.loadingThree'),
    this.i18n.t('summary.loadingFour'),
  ]);

  private readonly dialog = inject(Dialog);
  private readonly overlay = inject(Overlay);
  protected readonly i18n = inject(I18nService);

  readonly poster = computed(() => imageUrl(this.details().posterPath, 'w500'));

  readonly backdrop = computed(() => backdropImageUrl(this.details().backdropPath));

  readonly backdropSrcSet = computed(() => {
    const path = this.details().backdropPath;
    return path ? imageSrcSet(path) : '';
  });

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

  /** Morphs the poster card into the first still and opens the viewer. */
  openGallery(origin: HTMLElement): void {
    const details = this.details();

    if (details.images.length < 2) {
      return;
    }

    this.dialog.open(ImageViewerComponent, {
      data: {
        images: details.images,
        title: details.title,
        index: 0,
        origin,
        state: prefersReducedMotion() ? null : Flip.getState(origin),
      } satisfies ImageViewerData,
      panelClass: 'image-viewer-dialog',
      width: 'min(1120px, 100vw)',
      maxWidth: '100vw',
      ariaLabel: this.i18n.t('details.photosAria', { title: details.title }),
      scrollStrategy: this.overlay.scrollStrategies.block(),
      disableClose: true,
    });
  }
}
