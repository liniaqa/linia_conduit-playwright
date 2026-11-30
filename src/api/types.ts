export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following?: boolean;
}

export interface User {
  id?: number;
  email: string;
  username: string;
  bio: string | null;
  image: string | null;
  token: string;
}

export interface Article {
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
  createdAt: string;
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: Profile;
}

export interface ArticleInput {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

export interface ArticlesResponse {
  articles: Article[];
  articlesCount: number;
}

export interface UserUpdate {
  email?: string;
  username?: string;
  bio?: string;
  image?: string;
  password?: string;
}

export interface ApiErrorBody {
  errors: Record<string, string[]>;
}
