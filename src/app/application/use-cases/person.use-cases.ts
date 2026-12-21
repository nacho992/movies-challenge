import { inject, Injectable } from '@angular/core';

import type { MediaDetailsLanguage } from '../../domain/ports/media-details.repository';
import { PersonProfileRepository } from '../../domain/ports/person-profile.repository';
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

@Injectable({ providedIn: 'root' })
export class GetPersonBiography {
  private readonly repository = inject(PersonProfileRepository);

  execute(id: number, language: MediaDetailsLanguage) {
    return this.repository.getBiography(id, language);
  }
}
