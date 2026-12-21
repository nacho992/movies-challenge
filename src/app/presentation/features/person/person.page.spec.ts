import { Location } from '@angular/common';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  GetPersonBiography,
  GetPersonDetails,
  GetPersonFilmography,
} from '../../../application/use-cases/person.use-cases';
import { I18nService } from '../../../application/i18n/i18n.service';
import { TranslationService } from '../../../application/i18n/translation.service';
import type { MediaSummary } from '../../../domain/models/media.model';
import type { PersonCredit, PersonDetails } from '../../../domain/models/person.model';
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
  let credits: PersonCredit[];
  let biography: string | null;

  beforeEach(() => {
    details = personDetails();
    credits = [];
    biography = 'Biografía localizada desde TMDB';

    TestBed.configureTestingModule({
      imports: [PersonPage],
      providers: [
        { provide: GetPersonDetails, useValue: { execute: () => of(details) } },
        { provide: GetPersonFilmography, useValue: { execute: () => of(credits) } },
        { provide: GetPersonBiography, useValue: { execute: () => of(biography) } },
        { provide: Location, useValue: { back: vi.fn() } },
        provideRouter([]),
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

  it('renders the profile photo when profilePath is present', async () => {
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

  it('shows the credited character under each filmography card', async () => {
    credits = [
      {
        media: {
          id: 438631,
          type: 'movie',
          title: 'Dune',
          originalTitle: 'Dune',
          overview: 'A mythic journey.',
          posterPath: 'https://media.trakt.tv/images/dune.jpg',
          backdropPath: null,
          releaseDate: '2021-10-22',
          voteAverage: 8.1,
          voteCount: 1000,
          popularity: 100,
          genreIds: [],
          originalLanguage: 'en',
          originCountry: ['US'],
          adult: false,
        },
        character: 'Paul Atreides',
      },
    ];
    const fixture = await render();

    const character = fixture.nativeElement.querySelector(
      '.person-credits__character',
    ) as HTMLElement;
    expect(character).not.toBeNull();
    expect(character.textContent?.trim()).toBe('Paul Atreides');
  });

  it('keeps absolute Trakt profile photo URLs intact', async () => {
    details = personDetails({ profilePath: 'https://media.trakt.tv/images/people/actor.jpg' });
    const fixture = await render();

    const photo = fixture.nativeElement.querySelector(
      'img.person-header__photo',
    ) as HTMLImageElement;
    expect(photo.getAttribute('src')).toBe('https://media.trakt.tv/images/people/actor.jpg');
  });

  it('shows the localized TMDB biography in Spanish instead of the Trakt text', async () => {
    const fixture = await render();

    const bio = fixture.nativeElement.querySelector('.person-header__bio') as HTMLElement;
    expect(bio.textContent?.trim()).toBe('Biografía localizada desde TMDB');
  });

  it('keeps the original Trakt biography in English without automatic translation', async () => {
    const i18n = TestBed.inject(I18nService);
    i18n.setLanguage('en');

    try {
      const fixture = await render();
      const bio = fixture.nativeElement.querySelector('.person-header__bio') as HTMLElement;
      expect(bio.textContent?.trim()).toBe('x'.repeat(600));
      expect(bio.hasAttribute('aria-busy')).toBe(false);
    } finally {
      i18n.setLanguage('es');
    }
  });

  it('falls back to automatic translation of the Trakt biography when TMDB has none in Spanish', async () => {
    biography = null;
    details = personDetails({ biography: 'English biography.' });
    const translate = vi
      .spyOn(TranslationService.prototype, 'translate')
      .mockResolvedValue('Biografía traducida');

    try {
      const fixture = await render();
      expect(translate).toHaveBeenCalledWith('English biography.', 'en', 'es');
      // Until the translation resolves, the original Trakt text stays visible.
      const bio = fixture.nativeElement.querySelector('.person-header__bio') as HTMLElement;
      expect(bio.textContent?.trim()).toBe('English biography.');
    } finally {
      translate.mockRestore();
    }
  });

  it('shows the age at death derived from birthday and deathday', async () => {
    details = personDetails({ birthday: '1960-01-01', deathday: '2010-06-15' });
    const fixture = await render();

    const meta = fixture.nativeElement.querySelector('.person-header__meta') as HTMLElement;
    expect(meta.textContent).toContain('Falleció a los 50 años');
  });

  it('shows activity range, movie and series counts from the credits', async () => {
    credits = [
      {
        media: creditMedia({ id: 1, type: 'movie', releaseDate: '2001-05-01', popularity: 10 }),
        character: null,
      },
      {
        media: creditMedia({ id: 2, type: 'movie', releaseDate: '2005-08-01', popularity: 5 }),
        character: null,
      },
      {
        media: creditMedia({ id: 3, type: 'tv', releaseDate: '2003-03-01', popularity: 1 }),
        character: null,
      },
    ];
    const fixture = await render();

    const meta = fixture.nativeElement.querySelector('.person-header__meta') as HTMLElement;
    expect(meta.textContent).toContain('Actividad 2001–2005');
    expect(meta.textContent).toContain('Películas: 2');
    expect(meta.textContent).toContain('Series: 1');
  });

  it('shows the top four most popular titles as known for', async () => {
    credits = [1, 2, 3, 4, 5].map((id) => ({
      media: creditMedia({ id, type: 'movie', releaseDate: '2000-01-01', popularity: 100 - id }),
      character: null,
    }));
    const fixture = await render();

    const section = fixture.nativeElement.querySelector('.person-known-for') as HTMLElement;
    const cards = section.querySelectorAll('app-media-card');
    expect(section.textContent).toContain('Conocido por');
    expect(cards.length).toBe(4);
  });

  it('normalizes the lowercase Trakt department into a role label', async () => {
    details = personDetails({ knownForDepartment: 'acting' });
    const fixture = await render();

    const eyebrow = fixture.nativeElement.querySelector('.person-header__eyebrow') as HTMLElement;
    expect(eyebrow.textContent?.trim()).toBe('Actuación');
  });

  function creditMedia(overrides: Partial<MediaSummary>): MediaSummary {
    return {
      id: 1,
      type: 'movie',
      title: 'Título',
      originalTitle: 'Title',
      overview: 'Sinopsis',
      posterPath: '/poster.jpg',
      backdropPath: null,
      releaseDate: '2000-01-01',
      voteAverage: 7,
      voteCount: 100,
      popularity: 10,
      genreIds: [],
      originalLanguage: 'en',
      originCountry: ['US'],
      adult: false,
      ...overrides,
    };
  }
});
