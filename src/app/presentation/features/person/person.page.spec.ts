import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  GetPersonDetails,
  GetPersonFilmography,
} from '../../../application/use-cases/person.use-cases';
import type { PersonDetails } from '../../../domain/models/person.model';
import { PersonPage } from './person.page';

function personDetails(overrides: Partial<PersonDetails> = {}): PersonDetails {
  return {
    id: 1,
    name: 'Alguien Famosa',
    biography: 'x'.repeat(600),
    profilePath: '/perfil.jpg',
    birthday: '1960-01-01',
    deathday: null,
    placeOfBirth: 'Madrid',
    knownForDepartment: 'Acting',
    ...overrides,
  };
}

describe('PersonPage', () => {
  let details: PersonDetails;

  beforeEach(() => {
    details = personDetails();

    TestBed.configureTestingModule({
      imports: [PersonPage],
      providers: [
        { provide: GetPersonDetails, useValue: { execute: () => of(details) } },
        { provide: GetPersonFilmography, useValue: { execute: () => of([]) } },
        { provide: Location, useValue: { back: vi.fn() } },
      ],
    });
  });

  async function render(): Promise<ReturnType<typeof TestBed.createComponent<PersonPage>>> {
    const fixture = TestBed.createComponent(PersonPage);
    fixture.componentRef.setInput('id', '1');
    await fixture.whenStable();
    return fixture;
  }

  it('clamps the biography and expands it on demand (S8: leer más)', async () => {
    const fixture = await render();

    const bio = fixture.nativeElement.querySelector('.person-header__bio') as HTMLElement;
    const toggle = fixture.nativeElement.querySelector(
      '.person-header__bio-toggle',
    ) as HTMLButtonElement;

    expect(bio).not.toBeNull();
    expect(bio.classList).not.toContain('person-header__bio--expanded');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.textContent.trim()).toBe('Leer más');

    toggle.click();
    await fixture.whenStable();

    expect(bio.classList).toContain('person-header__bio--expanded');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.textContent.trim()).toBe('Leer menos');
  });

  it('collapses the biography again on leer menos (S8)', async () => {
    const fixture = await render();

    const bio = fixture.nativeElement.querySelector('.person-header__bio') as HTMLElement;
    const toggle = fixture.nativeElement.querySelector(
      '.person-header__bio-toggle',
    ) as HTMLButtonElement;

    toggle.click();
    await fixture.whenStable();

    toggle.click();
    await fixture.whenStable();

    expect(bio.classList).not.toContain('person-header__bio--expanded');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.textContent.trim()).toBe('Leer más');
  });

  it('shows a person placeholder when profilePath is null (S8: no notFound image)', async () => {
    details = personDetails({ profilePath: null });
    const fixture = await render();

    const photo = fixture.nativeElement.querySelector('img.person-header__photo');
    expect(photo).toBeNull();

    const placeholder = fixture.nativeElement.querySelector(
      '.person-header__photo--empty',
    ) as HTMLElement;
    expect(placeholder).not.toBeNull();
    expect(placeholder.textContent.trim()).toBe('👤');
    expect(placeholder.getAttribute('aria-hidden')).toBe('true');
  });

  it('renders the TMDB profile photo when profilePath is present', async () => {
    details = personDetails({ profilePath: '/perfil.jpg' });
    const fixture = await render();

    const photo = fixture.nativeElement.querySelector(
      'img.person-header__photo',
    ) as HTMLImageElement;
    expect(photo).not.toBeNull();
    expect(photo.getAttribute('src')).toContain('/w300/perfil.jpg');
    expect(photo.getAttribute('alt')).toBe('Alguien Famosa');

    expect(fixture.nativeElement.querySelector('.person-header__photo--empty')).toBeNull();
  });
});
