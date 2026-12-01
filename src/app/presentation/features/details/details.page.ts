import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import {
  GetCredits,
  GetMediaDetails,
  GetVideos,
} from '../../../application/use-cases/media.use-cases';
import type {
  CastMember,
  MediaDetails,
  MediaType,
  Video,
} from '../../../domain/models/media.model';
import { ToastService } from '../../core/toast/toast.service';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { PageSkeletonComponent } from '../../shared/ui/page-skeleton/page-skeleton.component';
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

  constructor() {
    effect(() => {
      if (this.details.error()) {
        untracked(() => setTimeout(() => this.toast.error('No pudimos cargar los detalles.'), 0));
      }
    });
  }

  goBack(): void {
    this.location.back();
  }
}
