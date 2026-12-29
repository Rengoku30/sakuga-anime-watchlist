export type AnimeSource = 'anilist' | 'instagram';

export interface AnimeItem {
  id: string;
  anilistId: number;
  malId: number | null;
  title: string;
  titleRomaji: string;
  titleNative: string;
  anilistScore: number | null;
  malScore: number | null;
  malScoredBy: number | null;
  malRank: number | null;
  malUrl: string | null;
  anilistUrl: string;
  episodes: number | null;
  duration: number | null;
  format: string;
  status: string;
  season: string | null;
  seasonYear: number | null;
  genres: string[];
  studios: string[];
  description: string;
  coverImage: string;
  accentColor: string;
  bannerImage: string | null;
  trailerUrl: string | null;
  sources: AnimeSource[];
  igPostCodes?: string[];
  igTags?: string[];
}

export interface AnimeCatalog {
  generatedAt: string;
  stats: {
    totalAnime: number;
    anilistPlanningCount: number;
    instagramAnimeCount: number;
    overlapCount: number;
  };
  items: AnimeItem[];
}

export type ActiveTab = 'swipe' | 'pick' | 'queue' | 'library';

export interface UserState {
  version: 1;
  theme: 'light' | 'dark';
  queue: string[];
  skipped: string[];
  ratings: Record<string, number>;
  watched: Record<string, boolean>;
}
