import { Dialog } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';

import { I18nService } from '../../../../application/i18n/i18n.service';
import { GetVideos } from '../../../../application/use-cases/media.use-cases';
import type { MediaSummary } from '../../../../domain/models/media.model';
import { ToastService } from '../../../core/toast/toast.service';
import { TrailerDialogComponent } from '../../../shared/ui/trailer-dialog/trailer-dialog.component';
import { HorizontalScrollerComponent } from '../../../shared/ui/horizontal-scroller/horizontal-scroller.component';
import { hasArtwork } from '../../../shared/util/has-artwork';
import { backdropImageUrl } from '../../../shared/util/image-url';
import { VideoCardComponent } from '../../../shared/ui/video-card/video-card.component';

@Component({
  selector: 'app-slides-videos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HorizontalScrollerComponent, VideoCardComponent],
  templateUrl: './slides-videos.component.html',
  styleUrl: './slides-videos.component.scss',
})
export class SlidesVideosComponent {
  readonly items = input<readonly MediaSummary[]>([]);
  readonly loading = input(false);
  readonly loadingId = signal<number | null>(null);

  /** Artwork is mandatory: an item without a poster or backdrop never renders (S3). */
  protected readonly visibleItems = computed(() => this.items().filter(hasArtwork));

  protected readonly skeletons = [0, 1, 2];

  private readonly getVideos = inject(GetVideos);
  private readonly dialog = inject(Dialog);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly i18n = inject(I18nService);

  backdrop(item: MediaSummary): string {
    return backdropImageUrl(item.backdropPath ?? item.posterPath);
  }

  protected meta(item: MediaSummary): string {
    const type = this.i18n.t(item.type === 'movie' ? 'media.movie' : 'media.tv');
    return item.releaseDate ? `${type} · ${item.releaseDate.slice(0, 4)}` : type;
  }

  play(item: MediaSummary): void {
    if (this.loadingId() !== null) {
      return;
    }

    // Trakt list items already carry a trailer URL (T8); open it without a round-trip.
    const direct = this.videoFromTrailerUrl(item);
    if (direct) {
      this.openTrailer(direct);
      return;
    }

    this.loadingId.set(item.id);

    this.getVideos
      .execute(item.type, item.id)
      .pipe(takeUntilDestroyed(this.destroyRef), take(1))
      .subscribe({
        next: (videos) => {
          this.loadingId.set(null);
          const video =
            videos.find(
              (candidate) =>
                candidate.site === 'YouTube' &&
                (candidate.type === 'Trailer' || candidate.type === 'Teaser'),
            ) ??
            videos.find((candidate) => candidate.site === 'YouTube') ??
            videos[0];

          if (!video) {
            this.toast.show(this.i18n.t('videos.noTrailer'), 'warning');
            return;
          }

          this.openTrailer(video);
        },
        error: () => {
          this.loadingId.set(null);
          this.toast.error(this.i18n.t('videos.trailerError'));
        },
      });
  }

  private openTrailer(video: import('../../../../domain/models/media.model').Video): void {
    this.dialog.open(TrailerDialogComponent, {
      data: video,
      panelClass: 'trailer-dialog',
      width: 'min(960px, 94vw)',
      maxWidth: '94vw',
    });
  }

  private videoFromTrailerUrl(item: MediaSummary) {
    const url = item.trailerUrl;
    if (!url) {
      return null;
    }

    const key =
      /[?&]v=([A-Za-z0-9_-]{6,})/.exec(url)?.[1] ??
      /youtu\.be\/([A-Za-z0-9_-]{6,})/.exec(url)?.[1] ??
      /\/embed\/([A-Za-z0-9_-]{6,})/.exec(url)?.[1] ??
      /\/shorts\/([A-Za-z0-9_-]{6,})/.exec(url)?.[1];

    if (!key) {
      return null;
    }

    return {
      id: key,
      key,
      name: item.title,
      site: 'YouTube',
      type: 'Trailer',
      official: true,
      language: '',
    };
  }
}
