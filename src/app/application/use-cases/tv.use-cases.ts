import { inject, Injectable } from '@angular/core';

import { TvRepository } from '../../domain/ports/tv.repository';

@Injectable({ providedIn: 'root' })
export class GetPopularTv {
  private readonly repository = inject(TvRepository);

  execute(page = 1) {
    return this.repository.getPopularTv(page);
  }
}

@Injectable({ providedIn: 'root' })
export class GetTrendingTv {
  private readonly repository = inject(TvRepository);

  execute(page = 1) {
    return this.repository.getTrendingTv(page);
  }
}
