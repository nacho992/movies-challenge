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
export class GetAiringTodayTv {
  private readonly repository = inject(TvRepository);

  execute(page = 1) {
    return this.repository.getAiringTodayTv(page);
  }
}

@Injectable({ providedIn: 'root' })
export class GetTopRatedTv {
  private readonly repository = inject(TvRepository);

  execute(page = 1) {
    return this.repository.getTopRatedTv(page);
  }
}
