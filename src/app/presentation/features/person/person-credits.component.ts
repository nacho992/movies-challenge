import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';

import { I18nService } from '../../../application/i18n/i18n.service';
import type { PersonCredit } from '../../../domain/models/person.model';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { MediaCardComponent } from '../../shared/ui/media-card/media-card.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';

const PAGE_SIZE = 36;

@Component({
  selector: 'app-person-credits',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MediaCardComponent, SkeletonComponent, EmptyStateComponent],
  templateUrl: './person-credits.component.html',
  styleUrl: './person-credits.component.scss',
})
export class PersonCreditsComponent {
  protected readonly i18n = inject(I18nService);
  readonly credits = input.required<readonly PersonCredit[]>();
  readonly loading = input(false);
  readonly error = input(false);

  private readonly visibleCount = signal(PAGE_SIZE);

  protected readonly visible = computed(() => this.credits().slice(0, this.visibleCount()));
  protected readonly hasMore = computed(() => this.credits().length > this.visibleCount());

  protected showMore(): void {
    this.visibleCount.update((count) => count + PAGE_SIZE);
  }
}
