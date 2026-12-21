import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { PersonProfileRepository } from '../../domain/ports/person-profile.repository';
import { GetPersonBiography } from './person.use-cases';

describe('GetPersonBiography', () => {
  it('delegates to the profile repository with the requested language', async () => {
    const repository = { getBiography: vi.fn().mockReturnValue(of('Biografía')) };
    TestBed.configureTestingModule({
      providers: [{ provide: PersonProfileRepository, useValue: repository }],
    });
    const useCase = TestBed.inject(GetPersonBiography);

    const result = await firstValueFrom(useCase.execute(287, 'es'));

    expect(result).toBe('Biografía');
    expect(repository.getBiography).toHaveBeenCalledWith(287, 'es');
  });
});
