import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SlidesCardsModule } from 'src/app/components/slides-cards/slides-cards.module';
import { Movies } from 'src/app/interfaces/Movies.interface';
import { PopularTv } from 'src/app/interfaces/PopularTv.interface';
import { ResponseMovies } from 'src/app/interfaces/ResponseMovies.interface';
import { ResponsePopularTv } from 'src/app/interfaces/ResponsePopularTv.interface';
import {
  ResponseTrending,
  Result,
} from 'src/app/interfaces/ResponseTrending.interface';
import { TmdbService } from 'src/app/services/tmdb.service';
import { HomeRoutingModule } from './home-routing.module';
import { WelcomeSearchComponent } from 'src/app/components/welcome-search/welcome-search.component';
import { SlidesVideosComponent } from 'src/app/components/slides-videos/slides-videos.component';
import { FooterComponent } from 'src/app/components/footer/footer.component';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    SlidesCardsModule,
    HomeRoutingModule,
    RouterModule,
    WelcomeSearchComponent,
    SlidesVideosComponent,
    FooterComponent,
  ]
})
export class HomeComponent implements OnInit {
  constructor(private tmbdService: TmdbService) {}
  public popularMovies: Movies[] = [];
  public popularTv: PopularTv[] = [];
  public trending: Result[];
  public trendingFilter = [];

  ngOnInit(): void {
    this.getTvPopular();
    this.getTrending();
  }

  public getTvPopular(): void {
    this.tmbdService.getPopularTv().subscribe((res: ResponsePopularTv) => {
      this.popularTv = this.filterData([...res.results]);
    });
  }

  public getMoviePopular(): void {
    this.tmbdService.getPopularMovies(1).subscribe((res: ResponseMovies) => {
      this.popularMovies = this.filterData([...res.results]);
    });
  }

  public getMoviesTrending(type: string): void {
    this.trendingFilter = [];
    this.trendingFilter = this.trending.filter(
      (movie) => movie.media_type === type
    );
  }

  public getTrending(): void {
    this.tmbdService.getTrending().subscribe((res: ResponseTrending) => {
      this.trending = [...res.results];
    });
  }

  private filterData(data: any[]): any[] {
    return data.filter((movie) => movie.backdrop_path && movie.poster_path);
  }

}
