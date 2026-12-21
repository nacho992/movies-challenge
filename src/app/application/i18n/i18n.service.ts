import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type Language = 'en' | 'es';

export const SUPPORTED_LANGUAGES: readonly Language[] = ['en', 'es'] as const;
export const DEFAULT_LANGUAGE: Language = 'es';
export const LANGUAGE_STORAGE_KEY = 'movies-challenge.language';

export type TranslationParams = Record<string, string | number>;

/** English is the source dictionary; every other locale must cover the same keys. */
export const en = {
  'app.skipToContent': 'Skip to content',
  'meta.title': 'Movies Challenge',
  'meta.description': 'Movies and TV explorer built with Angular and Trakt.',

  'common.back': 'Back',
  'common.goBack': 'Go back',
  'common.retry': 'Retry',
  'common.close': 'Close',
  'common.backToTop': 'Back to top',
  'common.noResults': 'No results',
  'common.previous': 'View previous',
  'common.next': 'View next',

  'nav.brandAria': 'Movies Challenge on Trakt, go to home',
  'nav.openMenu': 'Open menu',
  'nav.mainNav': 'Main navigation',
  'nav.movies': 'Movies',
  'nav.tv': 'Series',
  'nav.popular': 'Popular',
  'nav.upcoming': 'Upcoming',
  'nav.trending': 'Trending',
  'nav.searchPlaceholder': 'Search...',
  'nav.searchAria': 'Search movies and TV shows',
  'nav.searchDialog': 'Search',
  'nav.suggestions': 'Suggestions',
  'nav.noSuggestions': 'No results yet.',
  'nav.recentSearches': 'Recent searches',
  'nav.clear': 'Clear',
  'nav.noRecentSearches': 'You have not searched for anything yet.',
  'nav.searchCta': 'Search “{query}”',
  'nav.switchToEnglish': 'Switch language to English',
  'nav.switchToSpanish': 'Switch language to Spanish',

  'translation.preparing': 'Preparing translator...',
  'translation.translating': 'Translating...',
  'translation.preparingProgress': 'Preparing translator... {percent}%',

  'footer.copy': 'Movie and TV data provided by Trakt.',
  'footer.externalLinks': 'External links',
  'footer.traktDocs': 'Trakt API documentation',
  'footer.traktNotice': 'This product is not endorsed or certified by Trakt.',
  'footer.legal': '© {year} Movies Challenge',

  'toast.close': 'Close notification',
  'toast.aiTranslations': 'Translations are automatic with AI.',

  'media.movie': 'Movie',
  'media.tv': 'Series',

  'home.popular': 'Most popular',
  'home.onTv': 'On TV',
  'home.inCinema': 'In theaters',
  'home.latest': 'Latest trailers',
  'home.upcoming': 'Upcoming releases',
  'home.eyebrowPopular': 'Explore',
  'home.eyebrowUpcoming': 'Coming soon',
  'home.eyebrowVideos': 'Trailers',
  'home.eyebrowTrending': 'Right now',
  'home.viewAll': 'View all',
  'home.genresAria': 'Filter trending by genre',
  'home.allGenres': 'All genres',
  'home.emptySection': 'No titles available right now.',
  'home.trending': 'Trending',
  'home.all': 'All',

  'hero.carouselRole': 'carousel',
  'hero.featured': 'Featured releases',
  'hero.viewTitle': 'View {title}',
  'hero.nowPlaying': 'Now playing',
  'hero.featuredLabel': 'Featured',
  'hero.viewMore': 'View more',
  'hero.previous': 'Previous release',
  'hero.choose': 'Choose release',
  'hero.next': 'Next release',

  'videos.noTrailer': 'No trailer is available for this title.',
  'videos.trailerError': 'We could not load the trailer.',
  'videos.watchTitle': 'Watch trailer for {title}',
  'videos.empty': 'No trailers available.',

  'moviesGrid.popular': 'Most popular movies',
  'moviesGrid.upcoming': 'Upcoming releases',
  'moviesGrid.trending': 'Trending movies',
  'moviesGrid.fallback': 'Movies',

  'tvGrid.popular': 'Most popular series',
  'tvGrid.trending': 'Trending series',
  'tvGrid.fallback': 'Series',

  'details.loadErrorTitle': 'We could not load the details',
  'details.loadErrorBody': 'This title may no longer be available on Trakt.',
  'details.loadErrorToast': 'We could not load the details.',
  'details.until': 'until {year}',
  'details.minutes': '{value} min',
  'details.seasonOne': '{count} season',
  'details.seasons': '{count} seasons',
  'details.episodeOne': '{count} episode',
  'details.episodes': '{count} episodes',
  'details.voteOne': '({count} vote)',
  'details.votes': '({count} votes)',
  'details.tabSynopsis': 'Synopsis',
  'details.tabTrailers': 'Trailers',
  'details.tabCast': 'Cast',
  'details.tabReviews': 'Reviews',
  'details.noOverview': 'No synopsis available.',
  'details.noTrailers': 'No trailers available.',
  'details.noCast': 'No cast available.',
  'details.noSummary': 'There are not enough reviews yet to generate an analysis.',
  'details.summaryOverloaded':
    'The AI service is under high demand right now. The analysis will be available again in a few minutes; please try again later.',
  'details.noReviews': 'No reviews yet.',
  'details.photosAria': 'Photos of {title}',

  'posterDeck.viewPhotos': 'View {count} photos of {title}',
  'posterDeck.photoOne': '{count} photo',
  'posterDeck.photos': '{count} photos',

  'search.resultsFor': 'Results for “{query}”',
  'search.resultsCountOne': '{count} title found',
  'search.resultsCount': '{count} titles found',
  'search.errorTitle': 'We could not search',
  'search.emptyMessage': 'Try another title or check the spelling.',
  'search.backHome': 'Back to home',

  'person.born': 'Born',
  'person.died': 'Died',
  'person.age': '{age} years old',
  'person.ageAtDeath': 'Died at {age}',
  'person.activity': 'Active {from}–{to}',
  'person.activityYear': 'Active since {year}',
  'person.moviesCount': 'Movies: {count}',
  'person.seriesCount': 'Series: {count}',
  'person.knownFor': 'Known for',
  'person.readMore': 'Read more',
  'person.readLess': 'Read less',
  'person.filmography': 'Filmography',
  'person.all': 'All',
  'person.roleActing': 'Acting',
  'person.roleDirecting': 'Directing',
  'person.roleWriting': 'Writing',
  'person.roleProduction': 'Production',
  'person.roleUnknown': 'Talent',
  'person.loadErrorTitle': 'We could not load the profile',
  'person.loadErrorBody': 'This person may no longer be available.',
  'personCard.viewFilmography': 'View {name} filmography',

  'credits.errorTitle': 'We could not load the filmography',
  'credits.errorBody': 'Try again in a few minutes.',
  'credits.showMore': 'Show more',
  'credits.emptyTitle': 'No credits',
  'credits.emptyBody': 'No movies or series recorded.',

  'catalog.loadedCountOne': '{count} title loaded',
  'catalog.loadedCount': '{count} titles loaded',
  'catalog.errorTitle': 'We could not load the list',
  'catalog.emptyMessage': 'There is no content for this category.',

  'errors.loadContent': 'We could not load the content. Try again.',

  'viewer.frameLabel': 'Still from {title}, {index} of {total}',
  'viewer.previous': 'Previous image',
  'viewer.next': 'Next image',
  'viewer.viewImage': 'View image {index} of {total}',

  'rating.aria': 'Rating {value} out of 10',

  'reviews.avatarAlt': 'Avatar of {author}',
  'reviews.showLess': 'Show less',
  'reviews.showMore': 'Show more',
  'reviews.translate': 'Translate',
  'reviews.loading': 'Loading…',
  'reviews.loadMore': 'Load more reviews',

  'summary.aria': 'AI-generated community analysis',
  'summary.badge': 'Community analysis',
  'summary.basedOn': 'based on {count} reviews',
  'summary.sourcesTraktTmdb': ' from TMDB and Trakt',
  'summary.sourcesTrakt': ' from Trakt',
  'summary.highlights': 'Highlights',
  'summary.criticisms': 'Recurring criticisms',
  'summary.divided': 'Divided opinions',
  'summary.conclusion': 'Conclusion',
  'summary.sourceOne': '{count} source',
  'summary.sources': '{count} sources',
  'summary.loadingOne': 'Reading the reviews…',
  'summary.loadingTwo': 'Finding what audiences agree on…',
  'summary.loadingThree': 'Weighing praise and criticism…',
  'summary.loadingFour': 'Drafting the community analysis…',
} as const;

export type TranslationKey = keyof typeof en;

export const es: Record<TranslationKey, string> = {
  'app.skipToContent': 'Saltar al contenido',
  'meta.title': 'Movies Challenge',
  'meta.description': 'Explorador de películas y series construido con Angular y Trakt.',

  'common.back': 'Regresar',
  'common.goBack': 'Volver',
  'common.retry': 'Reintentar',
  'common.close': 'Cerrar',
  'common.backToTop': 'Volver arriba',
  'common.noResults': 'Sin resultados',
  'common.previous': 'Ver anteriores',
  'common.next': 'Ver siguientes',

  'nav.brandAria': 'Movies Challenge en Trakt, ir al inicio',
  'nav.openMenu': 'Abrir menú',
  'nav.mainNav': 'Navegación principal',
  'nav.movies': 'Películas',
  'nav.tv': 'Series',
  'nav.popular': 'Populares',
  'nav.upcoming': 'Próximos estrenos',
  'nav.trending': 'Tendencias',
  'nav.searchPlaceholder': 'Buscar...',
  'nav.searchAria': 'Buscar películas y series',
  'nav.searchDialog': 'Buscador',
  'nav.suggestions': 'Sugerencias',
  'nav.noSuggestions': 'Sin resultados todavía.',
  'nav.recentSearches': 'Búsquedas recientes',
  'nav.clear': 'Limpiar',
  'nav.noRecentSearches': 'Todavía no buscaste nada.',
  'nav.searchCta': 'Buscar “{query}”',
  'nav.switchToEnglish': 'Cambiar idioma a inglés',
  'nav.switchToSpanish': 'Cambiar idioma a español',

  'translation.preparing': 'Preparando traductor...',
  'translation.translating': 'Traduciendo...',
  'translation.preparingProgress': 'Preparando traductor... {percent}%',

  'footer.copy': 'Datos de películas y series por Trakt.',
  'footer.externalLinks': 'Enlaces externos',
  'footer.traktDocs': 'Documentación de la API de Trakt',
  'footer.traktNotice': 'Este producto no cuenta con el respaldo ni la certificación de Trakt.',
  'footer.legal': '© {year} Movies Challenge',

  'toast.close': 'Cerrar notificación',
  'toast.aiTranslations': 'Las traducciones son automáticas con IA.',

  'media.movie': 'Película',
  'media.tv': 'Serie',

  'home.popular': 'Lo más popular',
  'home.onTv': 'En televisión',
  'home.inCinema': 'En cine',
  'home.latest': 'Últimos avances',
  'home.upcoming': 'Próximos estrenos',
  'home.eyebrowPopular': 'Explorar',
  'home.eyebrowUpcoming': 'Próximamente',
  'home.eyebrowVideos': 'Avances',
  'home.eyebrowTrending': 'Ahora',
  'home.viewAll': 'Ver todo',
  'home.genresAria': 'Filtrar tendencias por género',
  'home.allGenres': 'Todos los géneros',
  'home.emptySection': 'No hay títulos disponibles por ahora.',
  'home.trending': 'Tendencias',
  'home.all': 'Todas',

  'hero.carouselRole': 'carrusel',
  'hero.featured': 'Estrenos destacados',
  'hero.viewTitle': 'Ver {title}',
  'hero.nowPlaying': 'En cartelera',
  'hero.featuredLabel': 'Destacado',
  'hero.viewMore': 'Ver más',
  'hero.previous': 'Estreno anterior',
  'hero.choose': 'Elegir estreno',
  'hero.next': 'Estreno siguiente',

  'videos.noTrailer': 'No hay tráiler disponible para este título.',
  'videos.trailerError': 'No pudimos cargar el tráiler.',
  'videos.watchTitle': 'Ver tráiler de {title}',
  'videos.empty': 'No hay avances disponibles.',

  'moviesGrid.popular': 'Películas más populares',
  'moviesGrid.upcoming': 'Próximos estrenos',
  'moviesGrid.trending': 'Películas en tendencia',
  'moviesGrid.fallback': 'Películas',

  'tvGrid.popular': 'Series más populares',
  'tvGrid.trending': 'Series en tendencia',
  'tvGrid.fallback': 'Series',

  'details.loadErrorTitle': 'No pudimos cargar los detalles',
  'details.loadErrorBody': 'Puede que el título ya no esté disponible en Trakt.',
  'details.loadErrorToast': 'No pudimos cargar los detalles.',
  'details.until': 'hasta {year}',
  'details.minutes': '{value} min',
  'details.seasonOne': '{count} temporada',
  'details.seasons': '{count} temporadas',
  'details.episodeOne': '{count} episodio',
  'details.episodes': '{count} episodios',
  'details.voteOne': '({count} voto)',
  'details.votes': '({count} votos)',
  'details.tabSynopsis': 'Sinopsis',
  'details.tabTrailers': 'Tráilers',
  'details.tabCast': 'Elenco',
  'details.tabReviews': 'Comentarios',
  'details.noOverview': 'Sin sinopsis disponible.',
  'details.noTrailers': 'No hay tráilers disponibles.',
  'details.noCast': 'Sin elenco disponible.',
  'details.noSummary': 'Todavía no hay suficientes comentarios para generar un análisis.',
  'details.summaryOverloaded':
    'El servicio de IA está con alta demanda en este momento. El análisis volverá a estar disponible en unos minutos; probá de nuevo más tarde.',
  'details.noReviews': 'Sin comentarios todavía.',
  'details.photosAria': 'Fotos de {title}',

  'posterDeck.viewPhotos': 'Ver {count} fotos de {title}',
  'posterDeck.photoOne': '{count} foto',
  'posterDeck.photos': '{count} fotos',

  'search.resultsFor': 'Resultados para “{query}”',
  'search.resultsCountOne': '{count} título encontrado',
  'search.resultsCount': '{count} títulos encontrados',
  'search.errorTitle': 'No pudimos buscar',
  'search.emptyMessage': 'Probá con otro título o revisá la ortografía.',
  'search.backHome': 'Volver al inicio',

  'person.born': 'Nacimiento',
  'person.died': 'Fallecimiento',
  'person.age': '{age} años',
  'person.ageAtDeath': 'Falleció a los {age} años',
  'person.activity': 'Actividad {from}–{to}',
  'person.activityYear': 'Actividad desde {year}',
  'person.moviesCount': 'Películas: {count}',
  'person.seriesCount': 'Series: {count}',
  'person.knownFor': 'Conocido por',
  'person.readMore': 'Leer más',
  'person.readLess': 'Leer menos',
  'person.filmography': 'Filmografía',
  'person.all': 'Todo',
  'person.roleActing': 'Actuación',
  'person.roleDirecting': 'Dirección',
  'person.roleWriting': 'Guion',
  'person.roleProduction': 'Producción',
  'person.roleUnknown': 'Talento',
  'person.loadErrorTitle': 'No pudimos cargar el perfil',
  'person.loadErrorBody': 'Puede que la persona ya no esté disponible.',
  'personCard.viewFilmography': 'Ver filmografía de {name}',

  'credits.errorTitle': 'No pudimos cargar la filmografía',
  'credits.errorBody': 'Intentá de nuevo en unos minutos.',
  'credits.showMore': 'Mostrar más',
  'credits.emptyTitle': 'Sin créditos',
  'credits.emptyBody': 'No hay películas o series registradas.',

  'catalog.loadedCountOne': '{count} título cargado',
  'catalog.loadedCount': '{count} títulos cargados',
  'catalog.errorTitle': 'No pudimos cargar la lista',
  'catalog.emptyMessage': 'No hay contenido para esta categoría.',

  'errors.loadContent': 'No pudimos cargar el contenido. Intentá de nuevo.',

  'viewer.frameLabel': 'Fotograma de {title}, {index} de {total}',
  'viewer.previous': 'Imagen anterior',
  'viewer.next': 'Imagen siguiente',
  'viewer.viewImage': 'Ver imagen {index} de {total}',

  'rating.aria': 'Puntuación {value} de 10',

  'reviews.avatarAlt': 'Avatar de {author}',
  'reviews.showLess': 'Ver menos',
  'reviews.showMore': 'Ver más',
  'reviews.translate': 'Traducir',
  'reviews.loading': 'Cargando…',
  'reviews.loadMore': 'Cargar más comentarios',

  'summary.aria': 'Análisis de la comunidad generado con IA',
  'summary.badge': 'Análisis de la comunidad',
  'summary.basedOn': 'basado en {count} comentarios',
  'summary.sourcesTraktTmdb': ' de TMDB y Trakt',
  'summary.sourcesTrakt': ' de Trakt',
  'summary.highlights': 'Aspectos destacados',
  'summary.criticisms': 'Críticas recurrentes',
  'summary.divided': 'Opiniones divididas',
  'summary.conclusion': 'Conclusión',
  'summary.sourceOne': '{count} fuente',
  'summary.sources': '{count} fuentes',
  'summary.loadingOne': 'Leyendo los comentarios…',
  'summary.loadingTwo': 'Buscando puntos en común…',
  'summary.loadingThree': 'Sopesando elogios y críticas…',
  'summary.loadingFour': 'Redactando el análisis de la comunidad…',
};

export const dictionaries: Record<Language, Record<TranslationKey, string>> = {
  en,
  es,
};

function isLanguage(value: string | null): value is Language {
  return value === 'en' || value === 'es';
}

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly document = inject(DOCUMENT);
  private readonly current = signal<Language>(this.readStoredLanguage());
  private readonly dictionary = computed(() => dictionaries[this.current()]);

  readonly language = this.current.asReadonly();

  t(key: TranslationKey, params?: TranslationParams): string {
    const template = this.dictionary()[key] ?? dictionaries.en[key];

    if (!params) {
      return template;
    }

    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? String(params[name]) : match,
    );
  }

  setLanguage(language: Language): void {
    this.current.set(language);
    this.writeStoredLanguage(language);
  }

  toggleLanguage(): void {
    this.setLanguage(this.current() === 'es' ? 'en' : 'es');
  }

  private readStoredLanguage(): Language {
    try {
      const stored = this.document.defaultView?.localStorage.getItem(LANGUAGE_STORAGE_KEY) ?? null;
      return isLanguage(stored) ? stored : DEFAULT_LANGUAGE;
    } catch {
      return DEFAULT_LANGUAGE;
    }
  }

  private writeStoredLanguage(language: Language): void {
    try {
      this.document.defaultView?.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Storage can be unavailable (private mode, blocked cookies): keep the in-memory switch.
    }
  }
}
