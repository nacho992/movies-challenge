import { inject, Injectable } from '@angular/core';

import { SearchRepository } from '../../domain/ports/search.repository';

@Injectable({ providedIn: 'root' })
export class SearchMulti {
  private readonly repository = inject(SearchRepository);

  execute(query: string, page = 1) {
    return this.repository.search(query, page);
  }
}
