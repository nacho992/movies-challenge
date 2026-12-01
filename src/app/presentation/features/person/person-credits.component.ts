import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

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
