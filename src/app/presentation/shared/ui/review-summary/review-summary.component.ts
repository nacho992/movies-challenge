import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { I18nService } from '../../../../application/i18n/i18n.service';
import type { AnalysisItem, ReviewSummary } from '../../../../domain/models/review.model';
import { TranslateDirective } from '../translate/translate.directive';

interface AnalysisSection {
  key: string;
  title: string;
  icon: string;
  items: readonly AnalysisItem[];
}

/**
 * AI-generated community analysis (dumb): the glass card at the top of the
 * Comentarios tab. Renders the structured sections when the backend has
 * them, and the legacy prose alone for older versions.
 *
 * Transparency is part of the product rule: the badge, the review count and
 * the per-claim sources are always available to the reader.
 */
@Component({
  selector: 'app-review-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslateDirective],
  templateUrl: './review-summary.component.html',
  styleUrl: './review-summary.component.scss',
})
export class ReviewSummaryComponent {
  protected readonly i18n = inject(I18nService);
  readonly summary = input.required<ReviewSummary>();

  /** The backend already localized the summary; only translate legacy fallbacks. */
  protected readonly needsTranslation = computed(
    () => this.summary().language !== this.i18n.language(),
  );

  /** Honest provenance caption: Trakt only appears when it contributed. */
  protected readonly sourcesLabel = computed(() => {
    const sources = this.summary().sources;
    if (sources.includes('trakt')) {
      return sources.includes('tmdb')
        ? this.i18n.t('summary.sourcesTraktTmdb')
        : this.i18n.t('summary.sourcesTrakt');
    }
    return '';
  });

  protected readonly meta = computed(() => {
    const summary = this.summary();
    return `${this.i18n.t('summary.basedOn', { count: summary.reviewCount })}${this.sourcesLabel()} · ${summary.generatedAt.slice(0, 10)}`;
  });

  /** Only non-empty sections render; a quiet reception shows fewer blocks. */
  protected readonly sections = computed<readonly AnalysisSection[]>(() => {
    const summary = this.summary();
    return [
      {
        key: 'highlights',
        title: this.i18n.t('summary.highlights'),
        icon: '✓',
        items: summary.highlights ?? [],
      },
      {
        key: 'criticisms',
        title: this.i18n.t('summary.criticisms'),
        icon: '⚠',
        items: summary.criticisms ?? [],
      },
      {
        key: 'divided',
        title: this.i18n.t('summary.divided'),
        icon: '◐',
        items: summary.divided ?? [],
      },
    ].filter((section) => section.items.length > 0);
  });
}
