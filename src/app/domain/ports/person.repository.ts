import type { Observable } from 'rxjs';

import type { PersonCredit, PersonDetails } from '../models/person.model';

/** Driven port: people and their filmography. Implemented in infrastructure. */
export abstract class PersonRepository {
  abstract getPersonDetails(id: number): Observable<PersonDetails>;
  abstract getPersonCredits(id: number): Observable<readonly PersonCredit[]>;
}
