import { Dialog } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { take } from 'rxjs';

import { GetVideos } from '../../../../application/use-cases/media.use-cases';
import type { MediaSummary } from '../../../../domain/models/media.model';
import { ToastService } from '../../../core/toast/toast.service';
import { TrailerDialogComponent } from '../../../shared/ui/trailer-dialog/trailer-dialog.component';
import { backdropImageUrl } from '../../../shared/util/image-url';

@Component({
  selector: 'app-slides-videos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './slides-videos.component.html',
  styleUrl: './slides-videos.component.scss',
})
export class SlidesVideosComponent {
  readonly items = input<readonly MediaSummary[]>([]);
  readonly loading = input(false);
  readonly loadingId = signal<number | null>(null);

  protected readonly skeletons = [0, 1, 2];

  private readonly getVideos = inject(GetVideos);
  private readonly dialog = inject(Dialog);
  private readonly toast = inject(ToastService);

  backdrop(item: MediaSummary): string {
    return backdropImageUrl(item.backdropPath ?? item.posterPath);
  }

  play(item: MediaSummary): void {
    if (this.loadingId() !== null) {
      return;
    }

    this.loadingId.set(item.id);

    this.getVideos
      .execute(item.type, item.id)
      .pipe(take(1))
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
            this.toast.show('No hay tráiler disponible para este título.', 'warning');
            return;
          }

          this.dialog.open(TrailerDialogComponent, {
            data: video,
            panelClass: 'trailer-dialog',
            width: 'min(960px, 94vw)',
            maxWidth: '94vw',
          });
        },
        error: () => {
          this.loadingId.set(null);
          this.toast.error('No pudimos cargar el tráiler.');
        },
      });
  }
}
