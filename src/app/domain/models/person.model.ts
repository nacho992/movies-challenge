import type { MediaSummary } from './media.model';

export interface PersonDetails {
  id: number;
  name: string;
  biography: string;
  profilePath: string | null;
  birthday: string | null;
  deathday: string | null;
  placeOfBirth: string | null;
  knownForDepartment: string | null;
}

export interface PersonCredit {
  media: MediaSummary;
  character: string | null;
}
