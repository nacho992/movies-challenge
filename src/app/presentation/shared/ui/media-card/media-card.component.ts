import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '../../../../application/i18n/i18n.service';
import type { MediaSummary } from '../../../../domain/models/media.model';
import { imageUrl } from '../../util/image-url';
import { RatingBadgeComponent } from '../rating-badge/rating-badge.component';

export type MediaCardVariant = 'poster' | 'slide';

@Component({
  selector: 'app-media-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RatingBadgeComponent],
  templateUrl: './media-card.component.html',
  styleUrl: './media-card.component.scss',
})
export class MediaCardComponent {
  protected readonly i18n = inject(I18nService);
  readonly media = input.required<MediaSummary>();
  readonly variant = input<MediaCardVariant>('poster');
  readonly rank = input<number | null>(null);

  readonly route = computed<readonly (string | number)[]>(() => [
    '/',
    this.media().type === 'movie' ? 'movies-details' : 'series-details',
    this.media().id,
  ]);

  readonly poster = computed(() =>
    imageUrl(this.media().posterPath ?? this.media().backdropPath, 'w500'),
  );

  readonly year = computed(() => this.media().releaseDate?.slice(0, 4) ?? '');

  setPosterTransition(event: MouseEvent): void {
    if (typeof document === 'undefined') {
      return;
    }
    const poster = (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>(
      '.media-card__poster',
    );
    poster?.style.setProperty('view-transition-name', 'media-poster');
  }
}
