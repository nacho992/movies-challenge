import { Injectable } from '@angular/core';

import { SearchHistoryRepository } from '../../domain/ports/search-history.repository';

const STORAGE_KEY = 'movies-challenge:search-history';

@Injectable({ providedIn: 'root' })
export class LocalSearchHistoryRepository implements SearchHistoryRepository {
  read(): readonly string[] {
    try {
      const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }

      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed.filter((item): item is string => typeof item === 'string');
    } catch {
      return [];
    }
  }

  write(titles: readonly string[]): void {
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify([...titles]));
    } catch {
      // Storage can be unavailable (private mode, quota). History is non-critical.
    }
  }
}
