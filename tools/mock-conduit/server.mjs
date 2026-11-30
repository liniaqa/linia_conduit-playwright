/**
 * Offline stand-in for conduit.bondaracademy.com (UI + REST API) — used ONLY to demo/verify the
 * framework where the real site is unreachable (e.g. a locked-down sandbox).
 *
 * Its DOM structure and API contract mirror what was observed on the live site on 2026-11-30:
 *  - blank title on create → 422 {"errors":{"title":["can't be blank"]}}
 *  - blank fields on article/user update are ignored; editing a title re-generates the slug
 *  - tags are matched case-insensitively and returned sorted
 *  - DELETE without auth → 401 "missing authorization credentials"; no confirm dialog in the UI
 *  - taken username → 422 {"errors":{"username":["has already been taken"]}}
 *  - settings form is never pre-filled; saving redirects to /profile/<username>
 *
 * Usage: MOCK_EMAIL=.. MOCK_PASSWORD=.. node tools/mock-conduit/server.mjs [port]
 */
import http from 'node:http';

const PORT = Number(process.argv[2] ?? process.env.MOCK_PORT ?? 4200);
const POPULAR = ['Test', 'Git', 'Blog', 'YouTube', 'Coding', 'Value-Focused', 'Bondar Academy', 'GitHub', 'Slack', 'Zoom'];
const AVATAR = '/images/smiley-cyrus.jpeg';

let nextId = 90000;
const users = [
  { id: 1, email: 'artem@mock.test', password: 'x', username: 'Artem Bondar', bio: 'Instructor', image: AVATAR },
  { id: 2, email: process.env.MOCK_EMAIL ?? 'qa@mock.test', password: process.env.MOCK_PASSWORD ?? 'mock-pass', username: 'pw-mock-user', bio: 'QA settings probe', image: AVATAR },
];
const articles = [];
const seed = (title, tagList, minutesAgo) => {
  const now = new Date(Date.now() - minutesAgo * 60000).toISOString();
  const id = nextId++;
  articles.push({ id, slug: slugify(title, id), title, description: `About ${title}`, body: `Body of ${title}`, tagList: [...tagList].sort(), createdAt: now, updatedAt: now, authorId: 1, favoritesCount: 3 });
};
function slugify(title, id) {
  return `${title.trim().replace(/[^A-Za-z0-9\s-]/g, '').replace(/\s+/g, '-')}-${id}`;
}
seed('Discover Bondar Academy', ['Bondar Academy', 'Value-Focused', 'Test'], 500);
seed('Embracing Daily Git Routines', ['Git', 'GitHub', 'YouTube'], 400);
seed('Why We Blog', ['Blog', 'Coding'], 300);
seed('Slack and Zoom etiquette', ['Slack', 'Zoom'], 200);
seed('Testing pyramid revisited', ['Test', 'Coding'], 100);

const tokenOf = (u) => `mock-token-${u.id}`;
const userByToken = (req) => {
  const m = /^Token (.+)$/.exec(req.headers.authorization ?? '');
  return m ? users.find((u) => tokenOf(u) === m[1]) : undefined;
};
const profile = (u) => ({ username: u.username, bio: u.bio, image: u.image, following: false });
const view = (a) => {
  const { id, authorId, ...rest } = a;
  return { ...rest, favorited: false, author: profile(users.find((u) => u.id === authorId)) };
};
const knownTag = (t) => [...POPULAR, ...articles.flatMap((a) => a.tagList)].find((k) => k.toLowerCase() === t.toLowerCase()) ?? t;

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}
const readBody = (req) =>
  new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => resolve(data ? JSON.parse(data) : {}));
  });

async function api(req, res, url) {
  const path = url.pathname.replace(/^\/api/, '');
  const me = userByToken(req);
  const unauth = () => send(res, 401, { status: 'error', message: 'missing authorization credentials' });

  if (req.method === 'POST' && path === '/users/login') {
    const { user = {} } = await readBody(req);
    const u = users.find((x) => x.email === user.email && x.password === user.password);
    return u ? send(res, 200, { user: { ...profile(u), email: u.email, token: tokenOf(u), id: u.id } }) : send(res, 403, { errors: { 'email or password': ['is invalid'] } });
  }
  if (path === '/user') {
    if (!me) return unauth();
    if (req.method === 'PUT') {
      const { user = {} } = await readBody(req);
      if (user.username && users.some((u) => u !== me && u.username === user.username)) return send(res, 422, { errors: { username: ['has already been taken'] } });
      for (const k of ['email', 'username', 'bio', 'image', 'password']) if (user[k]) me[k] = user[k];
    }
    return send(res, 200, { user: { id: me.id, email: me.email, username: me.username, bio: me.bio, image: me.image, token: tokenOf(me) } });
  }
  if (req.method === 'GET' && path === '/tags') return send(res, 200, { tags: POPULAR });
  if (path === '/articles' || path === '/articles/') {
    if (req.method === 'POST') {
      if (!me) return unauth();
      const { article = {} } = await readBody(req);
      if (!article.title) return send(res, 422, { errors: { title: ["can't be blank"] } });
      if (articles.some((x) => x.title === article.title)) return send(res, 422, { errors: { title: ['must be unique'] } });
      const id = nextId++;
      const now = new Date().toISOString();
      const a = { id, slug: slugify(article.title, id), title: article.title, description: article.description ?? '', body: article.body ?? '', tagList: (article.tagList ?? []).map(knownTag).sort(), createdAt: now, updatedAt: now, authorId: me.id, favoritesCount: 0 };
      articles.push(a);
      return send(res, 201, { article: view(a) });
    }
    const tag = url.searchParams.get('tag');
    const author = url.searchParams.get('author');
    const limit = Number(url.searchParams.get('limit') ?? 10);
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const list = articles
      .filter((a) => !tag || a.tagList.some((t) => t.toLowerCase() === tag.toLowerCase()))
      .filter((a) => !author || users.find((u) => u.id === a.authorId)?.username === author)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return send(res, 200, { articles: list.slice(offset, offset + limit).map(view), articlesCount: list.length });
  }
  const m = /^\/articles\/([^/]+)$/.exec(path);
  if (m) {
    const a = articles.find((x) => x.slug === decodeURIComponent(m[1]));
    if (req.method !== 'GET' && !me) return unauth();
    if (!a) return send(res, 404, { errors: { article: ['not found'] } });
    if (req.method === 'GET') return send(res, 200, { article: view(a) });
    if (a.authorId !== me.id) return send(res, 403, { errors: { article: ['forbidden'] } });
    if (req.method === 'DELETE') {
      articles.splice(articles.indexOf(a), 1);
      return send(res, 204);
    }
    if (req.method === 'PUT') {
      const { article = {} } = await readBody(req);
      for (const k of ['title', 'description', 'body']) if (article[k]) a[k] = article[k];
      if (article.title) a.slug = slugify(a.title, a.id);
      a.updatedAt = new Date().toISOString();
      return send(res, 200, { article: view(a) });
    }
  }
  return send(res, 404, { errors: { route: ['not found'] } });
}

const SPA = String.raw`<!doctype html><html><head><meta charset="utf-8"><title>Conduit | Practice Test Automation (mock)</title>
<style>body{font-family:sans-serif;margin:0}.container{max-width:1100px;margin:auto;padding:0 15px}.navbar{padding:8px 0;border-bottom:1px solid #eee}
.nav{list-style:none;display:flex;gap:12px;margin:0;padding:0}.navbar .container{display:flex;justify-content:space-between}.banner{background:#333;color:#fff;padding:20px 0}
.home .banner{background:#5cb85c}.row{display:flex;gap:30px}.col-md-9{flex:3}.col-md-3{flex:1}.tag-pill{display:inline-block;background:#818a91;color:#fff;border-radius:10px;padding:2px 8px;margin:2px;cursor:pointer}
.tag-outline{background:#fff;color:#aaa;border:1px solid #ddd}.article-preview{border-top:1px solid #eee;padding:16px 0}.nav-link.active{color:#5cb85c;border-bottom:2px solid #5cb85c}
.error-messages{color:#b85c5c}a{color:#5cb85c;text-decoration:none}form input,form textarea{display:block;width:100%;margin:6px 0;padding:8px}.user-img{width:100px;border-radius:50%}</style></head>
<body><app-root><app-layout-header></app-layout-header><main id="outlet"></main></app-root>
<script>
const API = '/api';
const POPULAR_FETCH = () => fetch(API + '/tags').then(r => r.json());
const token = () => localStorage.getItem('jwtToken');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function call(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token()) headers.Authorization = 'Token ' + token();
  const r = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  return { status: r.status, ok: r.ok, data: text ? JSON.parse(text) : {} };
}
let me = null;
const $ = id => document.getElementById(id);
const outlet = () => $('outlet');
function go(path) { history.pushState({}, '', path); route(); }
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (a && a.getAttribute('href').startsWith('/')) { e.preventDefault(); go(a.getAttribute('href')); }
});
window.addEventListener('popstate', route);
const errorsHtml = errs => '<app-list-errors><ul class="error-messages">' + Object.entries(errs || {}).flatMap(([k, v]) => v.map(m => '<li>' + esc(k + ' ' + m) + '</li>')).join('') + '</ul></app-list-errors>';
const tagsHtml = (tags, outline) => '<ul class="tag-list">' + tags.map(t => '<li class="tag-default tag-pill' + (outline ? ' tag-outline' : '') + '">' + esc(t) + '</li>').join('') + '</ul>';
const date = d => new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

async function header() {
  if (token() && !me) { const r = await call('GET', '/user'); me = r.ok ? r.data.user : null; }
  // live-site BUG-03: after saving settings the menu shows only the brand until a full reload
  const items = window.__navBroken ? '' : me
    ? '<li class="nav-item"><a class="nav-link" href="/">Home</a></li><li class="nav-item"><a class="nav-link" href="/editor"><i class="ion-compose"></i>&nbsp;New Article</a></li><li class="nav-item"><a class="nav-link" href="/settings"><i class="ion-gear-a"></i>&nbsp;Settings</a></li><li class="nav-item"><a class="nav-link" href="/profile/' + encodeURIComponent(me.username) + '"><img class="user-pic" alt="" src="' + esc(me.image) + '" width="20">' + esc(me.username) + '</a></li>'
    : '<li class="nav-item"><a class="nav-link" href="/">Home</a></li><li class="nav-item"><a class="nav-link" href="/login">Sign in</a></li><li class="nav-item"><a class="nav-link" href="/register">Sign up</a></li>';
  document.querySelector('app-layout-header').innerHTML = '<nav class="navbar navbar-light"><div class="container"><a class="navbar-brand" href="/">conduit</a><ul class="nav navbar-nav pull-xs-right">' + items + '</ul></div></nav>';
}

function previewHtml(a) {
  return '<app-article-preview><div class="article-preview"><app-article-meta><div class="article-meta"><a href="/profile/' + encodeURIComponent(a.author.username) + '"><img alt="" src="' + esc(a.author.image) + '" width="30"></a><div class="info"><a class="author" href="/profile/' + encodeURIComponent(a.author.username) + '">' + esc(a.author.username) + '</a><span class="date">' + date(a.createdAt) + '</span></div><app-favorite-button class="pull-xs-right"><button class="btn btn-sm btn-outline-primary"><i class="ion-heart"></i> ' + a.favoritesCount + '</button></app-favorite-button></div></app-article-meta><a class="preview-link" href="/article/' + a.slug + '"><h1>' + esc(a.title) + '</h1><p>' + esc(a.description) + '</p><span>Read more...</span>' + tagsHtml(a.tagList, true) + '</a></div></app-article-preview>';
}
async function articleList(container, query) {
  container.innerHTML = '<div class="article-preview">Loading articles...</div>';
  const r = await call('GET', '/articles?limit=10&offset=0' + query);
  container.innerHTML = r.data.articles.length ? r.data.articles.map(previewHtml).join('') : '<div class="article-preview">No articles are here... yet.</div>';
}

async function home() {
  let tag = null;
  outlet().innerHTML = '<div class="home-page home"><div class="banner"><div class="container"><h1 class="logo-font">conduit</h1><p>A place to learn and practice test automation.</p></div></div><div class="container page"><div class="row"><div class="col-md-9"><div class="feed-toggle"><ul class="nav nav-pills outline-active" id="tabs"></ul></div><app-article-list id="list"></app-article-list></div><div class="col-md-3"><div class="sidebar"><p>Popular Tags</p><div class="tag-list" id="tags"></div></div></div></div></div></div>';
  const renderTabs = () => {
    $('tabs').innerHTML = (me ? '<li class="nav-item"><a class="nav-link" data-feed="yours">Your Feed</a></li>' : '') +
      '<li class="nav-item"><a class="nav-link' + (tag ? '' : ' active') + '" data-feed="global">Global Feed</a></li>' +
      (tag ? '<li class="nav-item"><a class="nav-link active"><i class="ion-pound"></i> ' + esc(tag) + '</a></li>'
           // live-site quirk: an empty, hidden tag tab that is still marked .active
           : '<li class="nav-item" style="display:none"><a class="nav-link active"><i class="ion-pound"></i> </a></li>');
    $('tabs').querySelector('[data-feed=global]').onclick = () => { tag = null; renderTabs(); articleList($('list'), ''); };
  };
  renderTabs();
  POPULAR_FETCH().then(({ tags }) => {
    $('tags').innerHTML = tags.map(t => '<a class="tag-default tag-pill">' + esc(t) + '</a>').join('');
    $('tags').querySelectorAll('a').forEach(a => a.onclick = () => { tag = a.textContent; renderTabs(); articleList($('list'), '&tag=' + encodeURIComponent(tag)); });
  });
  await articleList($('list'), '');
}

async function editor(slug) {
  let tags = [];
  outlet().innerHTML = '<div class="editor-page"><div class="container page"><div id="errs"></div><form><fieldset><input formcontrolname="title" class="form-control form-control-lg" placeholder="Article Title"><input formcontrolname="description" class="form-control" placeholder="What\'s this article about?"><textarea formcontrolname="body" class="form-control" rows="8" placeholder="Write your article (in markdown)"></textarea><input id="tagInput" class="form-control" placeholder="Enter tags"><div class="tag-list" id="tagPills"></div><button type="button" class="btn btn-lg pull-xs-right btn-primary" id="publish">Publish Article</button></fieldset></form></div></div>';
  const f = n => document.querySelector('[formcontrolname=' + n + ']');
  const renderTags = () => { $('tagPills').innerHTML = tags.map(t => '<span class="tag-default tag-pill"><i class="ion-close-round"></i>' + esc(t) + '</span>').join(''); };
  if (slug) {
    const r = await call('GET', '/articles/' + slug);
    const a = r.data.article; f('title').value = a.title; f('description').value = a.description; f('body').value = a.body; tags = [...a.tagList]; renderTags();
  }
  $('tagInput').addEventListener('keyup', e => { if (e.key === 'Enter' && e.target.value.trim()) { tags.push(e.target.value.trim()); e.target.value = ''; renderTags(); } });
  $('publish').onclick = async () => {
    const article = { title: f('title').value, description: f('description').value, body: f('body').value, tagList: tags };
    const r = slug ? await call('PUT', '/articles/' + slug, { article }) : await call('POST', '/articles/', { article });
    if (r.ok) go('/article/' + r.data.article.slug); else $('errs').innerHTML = errorsHtml(r.data.errors);
  };
}

async function article(slug) {
  const r = await call('GET', '/articles/' + slug);
  if (!r.ok) { outlet().innerHTML = '<p>Not found</p>'; return; }
  const a = r.data.article;
  const owner = me && me.username === a.author.username;
  const controls = owner
    ? '<span><a class="btn btn-sm btn-outline-secondary" href="/editor/' + a.slug + '"><i class="ion-edit"></i> Edit Article</a><button class="btn btn-sm btn-outline-danger del"><i class="ion-trash-a"></i> Delete Article</button></span>'
    : '<span><button class="btn btn-sm btn-outline-secondary"><i class="ion-plus-round"></i> Follow ' + esc(a.author.username) + '</button><button class="btn btn-sm btn-outline-primary"><i class="ion-heart"></i> Favorite Article</button></span>';
  const meta = '<app-article-meta><div class="article-meta"><a href="/profile/' + encodeURIComponent(a.author.username) + '"><img alt="" src="' + esc(a.author.image) + '" width="30"></a><div class="info"><a class="author" href="/profile/' + encodeURIComponent(a.author.username) + '">' + esc(a.author.username) + '</a><span class="date">' + date(a.createdAt) + '</span></div>' + controls + '</div></app-article-meta>';
  outlet().innerHTML = '<div class="article-page"><div class="banner"><div class="container"><h1>' + esc(a.title) + '</h1>' + meta + '</div></div><div class="container page"><div class="row article-content"><div class="col-md-12"><div>' + a.body.split(/\n\n+/).map(p => '<p>' + esc(p) + '</p>').join('') + '</div>' + tagsHtml(a.tagList, true) + '</div></div><hr><div class="article-actions">' + meta + '</div></div></div>';
  outlet().querySelectorAll('.del').forEach(b => b.onclick = async () => { const d = await call('DELETE', '/articles/' + a.slug); if (d.ok) go('/'); });
}

function settings() {
  outlet().innerHTML = '<div class="settings-page"><div class="container page"><h1 class="text-xs-center">Your Settings</h1><div id="errs"></div><form><fieldset><input formcontrolname="image" class="form-control" placeholder="URL of profile picture"><input formcontrolname="username" class="form-control form-control-lg" placeholder="Username"><textarea formcontrolname="bio" class="form-control form-control-lg" rows="8" placeholder="Short bio about you"></textarea><input formcontrolname="email" type="email" class="form-control form-control-lg" placeholder="Email"><input formcontrolname="password" type="password" class="form-control form-control-lg" placeholder="New Password"><button type="submit" class="btn btn-lg btn-primary pull-xs-right">Update Settings</button></fieldset></form><hr><button class="btn btn-outline-danger" id="logout">Or click here to logout.</button></div></div>';
  const f = n => document.querySelector('[formcontrolname=' + n + ']');
  outlet().querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const user = Object.fromEntries(['image', 'username', 'bio', 'email', 'password'].map(k => [k, f(k).value]));
    const r = await call('PUT', '/user', { user });
    if (r.ok) { me = r.data.user; window.__navBroken = true; go('/profile/' + encodeURIComponent(me.username)); } else $('errs').innerHTML = errorsHtml(r.data.errors);
  };
  $('logout').onclick = () => { localStorage.removeItem('jwtToken'); me = null; go('/'); };
}

async function profilePage(username) {
  const r = await call('GET', '/user');
  const u = r.ok && r.data.user.username === username ? r.data.user : { username, bio: '', image: '' };
  outlet().innerHTML = '<div class="profile-page"><div class="user-info"><div class="container"><img class="user-img" alt="" src="' + esc(u.image) + '"><h4>' + esc(u.username) + '</h4><p>' + esc(u.bio) + '</p><a class="btn btn-sm btn-outline-secondary action-btn" href="/settings"><i class="ion-gear-a"></i> Edit Profile Settings</a></div></div><div class="container"><div class="articles-toggle"><ul class="nav nav-pills outline-active"><li class="nav-item"><a class="nav-link active">My Posts</a></li><li class="nav-item"><a class="nav-link">Favorited Posts</a></li></ul></div><app-article-list id="list"></app-article-list></div></div>';
  articleList($('list'), '&author=' + encodeURIComponent(username));
}

async function route() {
  await header();
  const p = location.pathname;
  let m;
  if (p === '/') return home();
  if (p === '/editor') return editor();
  if ((m = /^\/editor\/(.+)$/.exec(p))) return editor(m[1]);
  if ((m = /^\/article\/(.+)$/.exec(p))) return article(m[1]);
  if (p === '/settings') return settings();
  if ((m = /^\/profile\/(.+)$/.exec(p))) return profilePage(decodeURIComponent(m[1]));
  outlet().innerHTML = '<h1>' + (p === '/login' ? 'Sign in' : 'Sign up') + '</h1>';
}
route();
</script></body></html>`;

const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    await new Promise((r) => setTimeout(r, 40)); // a little latency, like a real backend
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (url.pathname.startsWith('/images/')) {
        res.writeHead(200, { 'Content-Type': 'image/gif' });
        return res.end(PIXEL);
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(SPA);
    } catch (e) {
      send(res, 500, { error: String(e) });
    }
  })
  .listen(PORT, () => console.log(`mock conduit on http://localhost:${PORT}`));
