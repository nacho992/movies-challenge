import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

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
  readonly media = input.required<MediaSummary>();
  readonly variant = input<MediaCardVariant>('poster');

  readonly route = computed<readonly (string | number)[]>(() => [
    '/',
    this.media().type === 'movie' ? 'movies-details' : 'series-details',
    this.media().id,
  ]);

  readonly poster = computed(() =>
    imageUrl(this.media().posterPath ?? this.media().backdropPath, 'w500'),
  );

  readonly year = computed(() => this.media().releaseDate?.slice(0, 4) ?? '');
}
