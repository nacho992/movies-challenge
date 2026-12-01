import { inject, Injectable } from '@angular/core';

import { MovieRepository } from '../../domain/ports/movie.repository';

@Injectable({ providedIn: 'root' })
export class GetNowPlaying {
  private readonly repository = inject(MovieRepository);

  execute() {
    return this.repository.getNowPlaying();
  }
}

@Injectable({ providedIn: 'root' })
export class GetPopularMovies {
  private readonly repository = inject(MovieRepository);

  execute(page = 1) {
    return this.repository.getPopular(page);
  }
}

@Injectable({ providedIn: 'root' })
export class GetTopRatedMovies {
  private readonly repository = inject(MovieRepository);

  execute(page = 1) {
    return this.repository.getTopRated(page);
  }
}

@Injectable({ providedIn: 'root' })
export class GetUpcomingMovies {
  private readonly repository = inject(MovieRepository);

  execute(page = 1) {
    return this.repository.getUpcoming(page);
  }
}
