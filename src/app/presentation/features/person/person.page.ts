import { DatePipe, Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { I18nService } from '../../../application/i18n/i18n.service';
import {
  GetPersonDetails,
  GetPersonFilmography,
} from '../../../application/use-cases/person.use-cases';
import type { PersonCredit, PersonDetails } from '../../../domain/models/person.model';
import { BackButtonComponent } from '../../shared/ui/back-button/back-button.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { PageSkeletonComponent } from '../../shared/ui/page-skeleton/page-skeleton.component';
import { TabItemDirective } from '../../shared/ui/tabs/tab-item.directive';
import { TabsComponent } from '../../shared/ui/tabs/tabs.component';
import { TranslateDirective } from '../../shared/ui/translate/translate.directive';
import { hasArtwork } from '../../shared/util/has-artwork';
import { imageUrl } from '../../shared/util/image-url';
import { PersonCreditsComponent } from './person-credits.component';

type CreditTab = 'all' | 'movie' | 'tv';

@Component({
  selector: 'app-person-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    BackButtonComponent,
    EmptyStateComponent,
    PageSkeletonComponent,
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

  protected readonly personValue = computed<PersonDetails | null>(() =>
    this.person.hasValue() ? this.person.value()! : null,
  );

  protected readonly allCredits = computed<readonly PersonCredit[]>(() => {
    if (!this.credits.hasValue()) {
      return [];
    }

    return [...this.credits.value()!]
      .filter((credit) => hasArtwork(credit.media))
      .sort(
        (a, b) =>
          b.media.popularity - a.media.popularity ||
          (b.media.releaseDate ?? '').localeCompare(a.media.releaseDate ?? ''),
      );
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
    switch (value) {
      case 'Acting':
        return this.i18n.t('person.roleActing');
      case 'Directing':
        return this.i18n.t('person.roleDirecting');
      case 'Writing':
        return this.i18n.t('person.roleWriting');
      case 'Production':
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
