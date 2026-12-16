const GENRE_LABELS: Readonly<Record<string, { en: string; es: string }>> = {
  action: { en: 'Action', es: 'Acción' },
  adventure: { en: 'Adventure', es: 'Aventura' },
  animation: { en: 'Animation', es: 'Animación' },
  comedy: { en: 'Comedy', es: 'Comedia' },
  crime: { en: 'Crime', es: 'Crimen' },
  documentary: { en: 'Documentary', es: 'Documental' },
  drama: { en: 'Drama', es: 'Drama' },
  family: { en: 'Family', es: 'Familia' },
  fantasy: { en: 'Fantasy', es: 'Fantasía' },
  history: { en: 'History', es: 'Historia' },
  horror: { en: 'Horror', es: 'Terror' },
  music: { en: 'Music', es: 'Música' },
  mystery: { en: 'Mystery', es: 'Misterio' },
  romance: { en: 'Romance', es: 'Romance' },
  'science-fiction': { en: 'Sci-Fi', es: 'Ciencia ficción' },
  thriller: { en: 'Thriller', es: 'Thriller' },
  war: { en: 'War', es: 'Guerra' },
  western: { en: 'Western', es: 'Western' },
};

/** Human-readable label for a Trakt genre slug in the active UI language. */
export function mediaGenreLabel(slug: string, language: string): string {
  const normalized = slug.trim().toLowerCase();
  const labels = GENRE_LABELS[normalized];
  if (labels) {
    return language.toLowerCase().startsWith('es') ? labels.es : labels.en;
  }
  return normalized
    .split('-')
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
}
