import { inject, Injectable } from '@angular/core';

import { SearchHistoryRepository } from '../../domain/ports/search-history.repository';

const MAX_HISTORY = 8;

@Injectable({ providedIn: 'root' })
export class GetSearchHistory {
  private readonly repository = inject(SearchHistoryRepository);

  execute(): readonly string[] {
    return this.repository.read();
  }
}

@Injectable({ providedIn: 'root' })
export class AddSearchHistory {
  private readonly repository = inject(SearchHistoryRepository);

  execute(title: string): readonly string[] {
    const clean = title.trim();
    const current = this.repository.read();

    if (!clean) {
      return current;
    }

    const next = [
      clean,
      ...current.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
    ].slice(0, MAX_HISTORY);
    this.repository.write(next);
    return next;
  }
}

@Injectable({ providedIn: 'root' })
export class ClearSearchHistory {
  private readonly repository = inject(SearchHistoryRepository);

  execute(): readonly string[] {
    this.repository.write([]);
    return [];
  }
}
