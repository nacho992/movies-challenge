import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'home',
  },
  {
    path: 'home',
    loadComponent: () => import('./presentation/features/home/home.page').then((m) => m.HomePage),
  },
  {
    path: 'movies/:category',
    loadComponent: () =>
      import('./presentation/features/movies/movies-grid.page').then((m) => m.MoviesGridPage),
  },
  {
    path: 'tv-series/:category',
    loadComponent: () =>
      import('./presentation/features/tv/tv-grid.page').then((m) => m.TvGridPage),
  },
  {
    path: 'movies-details/:id',
    data: { mediaType: 'movie' },
    loadComponent: () =>
      import('./presentation/features/details/details.page').then((m) => m.DetailsPage),
  },
  {
    path: 'series-details/:id',
    data: { mediaType: 'tv' },
    loadComponent: () =>
      import('./presentation/features/details/details.page').then((m) => m.DetailsPage),
  },
  {
    path: 'search-result',
    loadComponent: () =>
      import('./presentation/features/search/search-results.page').then((m) => m.SearchResultsPage),
  },
  {
    path: 'person/:id',
    loadComponent: () =>
      import('./presentation/features/person/person.page').then((m) => m.PersonPage),
  },
  {
    path: '**',
    redirectTo: 'home',
  },
];
