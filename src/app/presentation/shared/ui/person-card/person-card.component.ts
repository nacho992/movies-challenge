import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '../../../../application/i18n/i18n.service';
import type { CastMember } from '../../../../domain/models/media.model';
import { imageUrl } from '../../util/image-url';

@Component({
  selector: 'app-person-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <a
      class="person-card"
      [routerLink]="['/person', person().id]"
      [attr.aria-label]="i18n.t('personCard.viewFilmography', { name: person().name })"
    >
      @if (person().profilePath) {
        <img class="person-card__photo" [src]="photo()" [alt]="person().name" loading="lazy" />
      } @else {
        <div class="person-card__photo person-card__photo--empty" aria-hidden="true">👤</div>
      }
      <h3 class="person-card__name">{{ person().name }}</h3>
      <p class="person-card__role">{{ person().character }}</p>
    </a>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .person-card {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
        border-radius: var(--radius-md);
        transition: transform var(--transition);
      }

      .person-card:hover {
        transform: translateY(-3px);
      }

      .person-card__photo {
        aspect-ratio: 2 / 3;
        width: 100%;
        object-fit: cover;
        border-radius: var(--radius-md);
        background: var(--color-surface);
        box-shadow: var(--shadow-sm);
        transition: box-shadow var(--transition);
      }

      .person-card:hover .person-card__photo {
        box-shadow: var(--shadow-md);
      }

      .person-card__photo--empty {
        display: grid;
        place-items: center;
        font-size: 2rem;
        color: var(--color-text-dim);
      }

      .person-card__name {
        font-size: var(--font-size-sm);
        font-weight: 600;
      }

      .person-card__role {
        font-size: var(--font-size-xs);
        color: var(--color-text-dim);
      }
    `,
  ],
})
export class PersonCardComponent {
  protected readonly i18n = inject(I18nService);
  readonly person = input.required<CastMember>();

  protected readonly photo = computed(() => imageUrl(this.person().profilePath, 'w185'));
}
