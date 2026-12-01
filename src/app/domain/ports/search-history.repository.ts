/** Driven port: persistence of the local search history. */
export abstract class SearchHistoryRepository {
  abstract read(): readonly string[];
  abstract write(titles: readonly string[]): void;
}
