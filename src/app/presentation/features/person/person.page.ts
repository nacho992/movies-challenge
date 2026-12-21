import { DatePipe, Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

import { I18nService } from '../../../application/i18n/i18n.service';
import {
  GetPersonBiography,
  GetPersonDetails,
  GetPersonFilmography,
} from '../../../application/use-cases/person.use-cases';
import type { PersonCredit, PersonDetails } from '../../../domain/models/person.model';
import { BackButtonComponent } from '../../shared/ui/back-button/back-button.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { MediaCardComponent } from '../../shared/ui/media-card/media-card.component';
import { PageSkeletonComponent } from '../../shared/ui/page-skeleton/page-skeleton.component';
import { TabItemDirective } from '../../shared/ui/tabs/tab-item.directive';
import { TabsComponent } from '../../shared/ui/tabs/tabs.component';
import { TranslateDirective } from '../../shared/ui/translate/translate.directive';
import { hasArtwork } from '../../shared/util/has-artwork';
import { imageUrl } from '../../shared/util/image-url';
import { PersonCreditsComponent } from './person-credits.component';

type CreditTab = 'all' | 'movie' | 'tv';

const KNOWN_FOR_LIMIT = 4;

/** Parses a date-only ISO string (`YYYY-MM-DD`) in local time. */
function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);

  if (!match) {
    return null;
  }

  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function fullYearsBetween(start: Date, end: Date): number {
  let years = end.getFullYear() - start.getFullYear();
  const monthDelta = end.getMonth() - start.getMonth();

  if (monthDelta < 0 || (monthDelta === 0 && end.getDate() < start.getDate())) {
    years--;
  }

  return years;
}

@Component({
  selector: 'app-person-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    BackButtonComponent,
    EmptyStateComponent,
    PageSkeletonComponent,
    MediaCardComponent,
    TabsComponent,
    TabItemDirective,
    TranslateDirective,
    PersonCreditsComponent,
  ],
  templateUrl: './person.page.html',
  styleUrl: './person.page.scss',
})
export class PersonPage {
  private readonly getPersonDetails = inject(GetPersonDetails);
  private readonly getPersonFilmography = inject(GetPersonFilmography);
  private readonly getPersonBiography = inject(GetPersonBiography);
  private readonly location = inject(Location);
  protected readonly i18n = inject(I18nService);

  readonly id = input.required<string>();

  protected readonly personId = computed(() => {
    const id = Number(this.id());
    return Number.isFinite(id) && id > 0 ? id : undefined;
  });

  readonly person = rxResource({
    params: () => this.personId(),
    stream: ({ params }) => this.getPersonDetails.execute(params),
  });

  readonly credits = rxResource({
    params: () => this.personId(),
    stream: ({ params }) => this.getPersonFilmography.execute(params),
  });

  /** Spanish biography from TMDB person; other languages stay on the Trakt text. */
  private readonly biographyResource = rxResource({
    params: () => {
      const id = this.personId();
      if (!id || this.i18n.language() !== 'es') {
        return null;
      }
      return { id, language: 'es' as const };
    },
    stream: ({ params }) =>
      this.getPersonBiography
        .execute(params!.id, params!.language)
        .pipe(map((biography) => ({ id: params!.id, biography }))),
  });

  protected readonly personValue = computed<PersonDetails | null>(() =>
    this.person.hasValue() ? this.person.value()! : null,
  );

  protected readonly biography = computed(() => {
    const person = this.personValue();
    const localized = this.localizedBiography();
    return localized ?? person?.biography ?? '';
  });

  /**
   * Automatic translation is only a Spanish fallback: when TMDB has no Spanish
   * biography we translate the Trakt text; once localized text exists it stays off.
   */
  protected readonly biographyTranslateEnabled = computed(() => {
    const person = this.personValue();
    if (!person || this.i18n.language() !== 'es' || this.localizedBiography() !== null) {
      return false;
    }
    return !this.biographyResource.isLoading();
  });

  private readonly localizedBiography = computed<string | null>(() => {
    const person = this.personValue();
    if (!person || this.i18n.language() !== 'es' || !this.biographyResource.hasValue()) {
      return null;
    }
    const result = this.biographyResource.value();
    if (!result || result.id !== person.id) {
      return null;
    }
    const biography = result.biography?.trim();
    return biography ? biography : null;
  });

  protected readonly ageLabel = computed<string | null>(() => {
    const person = this.personValue();
    if (!person?.birthday) {
      return null;
    }
    const birth = parseIsoDate(person.birthday);
    if (!birth) {
      return null;
    }
    const end = person.deathday ? parseIsoDate(person.deathday) : new Date();
    if (!end) {
      return null;
    }
    const age = fullYearsBetween(birth, end);
    if (age < 0) {
      return null;
    }
    return person.deathday
      ? this.i18n.t('person.ageAtDeath', { age })
      : this.i18n.t('person.age', { age });
  });

  protected readonly rawCredits = computed<readonly PersonCredit[]>(() =>
    this.credits.hasValue() ? this.credits.value()! : [],
  );

  protected readonly allCredits = computed<readonly PersonCredit[]>(() =>
    [...this.rawCredits()]
      .filter((credit) => hasArtwork(credit.media))
      .sort(
        (a, b) =>
          b.media.popularity - a.media.popularity ||
          (b.media.releaseDate ?? '').localeCompare(a.media.releaseDate ?? ''),
      ),
  );

  protected readonly knownFor = computed(() => this.allCredits().slice(0, KNOWN_FOR_LIMIT));

  protected readonly movieCount = computed(
    () => this.rawCredits().filter((credit) => credit.media.type === 'movie').length,
  );

  protected readonly seriesCount = computed(
    () => this.rawCredits().filter((credit) => credit.media.type === 'tv').length,
  );

  private readonly activityRange = computed<{ from: number; to: number } | null>(() => {
    const years = this.rawCredits()
      .map((credit) => credit.media.releaseDate?.slice(0, 4) ?? '')
      .filter((year) => /^\d{4}$/.test(year))
      .map(Number);

    if (years.length === 0) {
      return null;
    }
    return { from: Math.min(...years), to: Math.max(...years) };
  });

  protected readonly activityLabel = computed<string | null>(() => {
    const range = this.activityRange();
    if (!range) {
      return null;
    }
    return range.from === range.to
      ? this.i18n.t('person.activityYear', { year: range.from })
      : this.i18n.t('person.activity', { from: range.from, to: range.to });
  });

  protected readonly movieCredits = computed(() =>
    this.allCredits().filter((credit) => credit.media.type === 'movie'),
  );

  protected readonly seriesCredits = computed(() =>
    this.allCredits().filter((credit) => credit.media.type === 'tv'),
  );

  protected readonly creditsError = computed(() => Boolean(this.credits.error()));

  readonly tab = signal<CreditTab>('all');

  protected readonly bioExpanded = signal(false);

  protected toggleBio(): void {
    this.bioExpanded.update((value) => !value);
  }

  photo(person: PersonDetails): string {
    return imageUrl(person.profilePath, 'w300');
  }

  roleLabel(value: string | null): string {
    switch (value?.toLowerCase()) {
      case 'acting':
        return this.i18n.t('person.roleActing');
      case 'directing':
        return this.i18n.t('person.roleDirecting');
      case 'writing':
        return this.i18n.t('person.roleWriting');
      case 'production':
        return this.i18n.t('person.roleProduction');
      default:
        return value ?? this.i18n.t('person.roleUnknown');
    }
  }

  setTab(value: string): void {
    if (value === 'all' || value === 'movie' || value === 'tv') {
      this.tab.set(value);
    }
  }

  goBack(): void {
    this.location.back();
  }
}
