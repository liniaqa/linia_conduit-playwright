/** Application copy and routes the assertions rely on (kept in one place so a copy change is a one-line fix). */
export const MESSAGES = {
  titleBlank: "title can't be blank",
  titleNotUnique: 'title must be unique',
  usernameTaken: 'username has already been taken',
  emptyFeed: 'No articles are here... yet.',
  unauthorized: 'missing authorization credentials',
} as const;

export const ROUTES = {
  home: '/',
  login: '/login',
  editor: '/editor',
  settings: '/settings',
  article: (slug: string) => `/article/${slug}`,
  editArticle: (slug: string) => `/editor/${slug}`,
  profile: (username: string) => `/profile/${encodeURIComponent(username)}`,
} as const;

export const FEEDS = {
  global: 'Global Feed',
  yours: 'Your Feed',
} as const;
