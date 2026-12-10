/** A user review of a movie or TV show (TMDB). */
export interface MediaReview {
  id: string;
  author: string;
  content: string;
  /** ISO date — reviews arrive in whatever language their authors wrote. */
  createdAt: string | null;
  rating: number | null;
  avatarPath: string | null;
}

/** AI-generated summary of a title's reviews, built by movies-backend. */
export interface ReviewSummary {
  mediaId: number;
  content: string;
  version: number;
  generatedAt: string;
  reviewCount: number;
  model: string;
}
