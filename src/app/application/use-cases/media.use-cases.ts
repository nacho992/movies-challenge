import { inject, Injectable } from '@angular/core';

import type { MediaType } from '../../domain/models/media.model';
import { MediaRepository } from '../../domain/ports/media.repository';
import { MovieRepository } from '../../domain/ports/movie.repository';
import { TvRepository } from '../../domain/ports/tv.repository';

@Injectable({ providedIn: 'root' })
export class GetTrending {
  private readonly repository = inject(MediaRepository);

  execute() {
    return this.repository.getTrending();
  }
}

@Injectable({ providedIn: 'root' })
export class GetMediaDetails {
  private readonly movies = inject(MovieRepository);
  private readonly tv = inject(TvRepository);

  execute(type: MediaType, id: number) {
    return type === 'movie' ? this.movies.getDetails(id) : this.tv.getTvDetails(id);
  }
}

@Injectable({ providedIn: 'root' })
export class GetCredits {
  private readonly repository = inject(MediaRepository);

  execute(type: MediaType, id: number) {
    return this.repository.getCredits(type, id);
  }
}

@Injectable({ providedIn: 'root' })
export class GetVideos {
  private readonly repository = inject(MediaRepository);

  execute(type: MediaType, id: number, language = 'es-ES') {
    return this.repository.getVideos(type, id, language);
  }
}
