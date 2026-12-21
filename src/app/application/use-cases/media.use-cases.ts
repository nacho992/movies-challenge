import { inject, Injectable } from '@angular/core';

import type { MediaType } from '../../domain/models/media.model';
import {
  MediaDetailsRepository,
  type MediaDetailsLanguage,
} from '../../domain/ports/media-details.repository';
import { MediaRepository } from '../../domain/ports/media.repository';

@Injectable({ providedIn: 'root' })
export class GetTrending {
  private readonly repository = inject(MediaRepository);

  execute() {
    return this.repository.getTrending();
  }
}

@Injectable({ providedIn: 'root' })
export class GetMediaDetails {
  private readonly details = inject(MediaDetailsRepository);

  execute(type: MediaType, id: number, language: MediaDetailsLanguage) {
    return this.details.getDetails(type, id, language);
  }
}

@Injectable({ providedIn: 'root' })
export class GetMediaOverview {
  private readonly details = inject(MediaDetailsRepository);

  execute(type: MediaType, id: number, language: MediaDetailsLanguage) {
    return this.details.getOverview(type, id, language);
  }
}

@Injectable({ providedIn: 'root' })
export class GetVideos {
  private readonly repository = inject(MediaRepository);

  execute(type: MediaType, id: number, language = 'es-ES') {
    return this.repository.getVideos(type, id, language);
  }
}

@Injectable({ providedIn: 'root' })
export class GetMediaRating {
  private readonly repository = inject(MediaRepository);

  execute(type: MediaType, id: number) {
    return this.repository.getRating(type, id);
  }
}
