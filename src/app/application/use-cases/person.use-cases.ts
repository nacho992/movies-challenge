import { inject, Injectable } from '@angular/core';

import { PersonRepository } from '../../domain/ports/person.repository';

@Injectable({ providedIn: 'root' })
export class GetPersonDetails {
  private readonly repository = inject(PersonRepository);

  execute(id: number) {
    return this.repository.getPersonDetails(id);
  }
}

@Injectable({ providedIn: 'root' })
export class GetPersonFilmography {
  private readonly repository = inject(PersonRepository);

  execute(id: number) {
    return this.repository.getPersonCredits(id);
  }
}
