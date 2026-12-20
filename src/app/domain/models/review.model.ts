/** A user review of a movie or TV show. */
export interface MediaReview {
  id: string;
  author: string;
  content: string;
  /** ISO date — reviews arrive in whatever language their authors wrote. */
  createdAt: string | null;
  rating: number | null;
  avatarPath: string | null;
}

/** A validated citation under an analysis item (who said it + the excerpt). */
export interface AnalysisSource {
  author: string;
  excerpt: string;
}

/** One claim of the community analysis, with the reviews backing it. */
export interface AnalysisItem {
  text: string;
  sources: readonly AnalysisSource[];
}

/** Supported languages for stored AI summaries. */
export type SummaryLanguage = 'en' | 'es';

/** AI-generated analysis of a title's reviews, built by movies-backend. */
export interface ReviewSummary {
  mediaId: number;
  /** Actual language of the content; legacy versions fall back to English. */
  language: SummaryLanguage;
  /** The conclusion — kept as the legacy prose field. */
  content: string;
  version: number;
  generatedAt: string;
  reviewCount: number;
  model: string;
  /**
   * Etapa 4 sections. Null on versions generated before the structured
   * analysis existed: the block then renders `content` alone.
   */
  highlights: readonly AnalysisItem[] | null;
  criticisms: readonly AnalysisItem[] | null;
  divided: readonly AnalysisItem[] | null;
  /** Providers that fed this analysis: ['tmdb'], ['trakt'] or both. */
  sources: readonly string[];
}

/**
 * What the summary endpoint can resolve to: a summary, the backend's
 * explicit "no material" answer (404), or its temporary "high demand"
 * capacity answer (503 `summary_generation_overloaded`). Both product
 * states become messages instead of hiding the block. Any other technical
 * failure is NOT part of this union: the use case degrades it to null
 * (silent, by product rule).
 */
export type ReviewSummaryState = ReviewSummary | 'empty' | 'overloaded';
