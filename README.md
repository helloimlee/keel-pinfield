# Pinfield

A white board for posts you saved. Drag the cards, pan and zoom the canvas, arrange them, sort them by media, or stack them by theme. Each visitor’s layout stays in their browser.

![Pinfield](docs/preview.png)

The published site only contains the posts that are on the board. A full download from X stays in `data/cache/`, which is gitignored and is not copied into the build.

## Quick start

```bash
git clone <your-repo>
cd pinfield
npm install
cp .env.example .env
```

Edit `pinfield.config.json` (title, label, how many posts, themes). Put X OAuth tokens in `.env` only if you want your own posts. Without tokens, the sample posts are enough:

```bash
npm run dev
```

Open the URL it prints. `npm run build` writes the static site to `dist/`.

## Fetch your posts

`npm run fetch` calls the X API v2 with OAuth 2.0 user context. Bookmarks and likes are not available to an app-only bearer token.

Create an app at the X developer portal and turn on user authentication. Request these scopes:

`bookmark.read` `like.read` `tweet.read` `users.read` `offline.access`

Put the client id, client secret, access token, and refresh token in `.env` (see `.env.example`). Set `X_USER_ID` or `xUserId` in the config, or `X_HANDLE` / `xHandle`. If both are empty, the script asks X who the token belongs to.

The script stores remote image URLs on `pbs.twimg.com` and the highest-bitrate mp4 on `video.twimg.com`. It does not download media files.

Output:

- `data/cache/bookmarks.json`
- `data/cache/likes.json`

Then `npm run build` keeps the newest bookmarks (default 30, X and Threads together) plus up to 20 likes. A post that is both bookmarked and liked is shown once, as a bookmark. Set `likeLimit` to `0` to skip likes. Set `threads` to `false` to skip Threads.

X rotates refresh tokens. When that happens, the new token is written to `data/cache/oauth.json` (gitignored). Copy it into `X_REFRESH_TOKEN` before the next run.

## Threads

There is no public API for saved Threads posts. Export them yourself and save the file as `data/cache/threads.json` (or replace `data/sample/threads.json` while you are trying the template). Local images can live under `media/threads/` or `media/sample/`.

```json
{
  "generated_at": "2026-06-08T10:00:00.000Z",
  "items": [
    {
      "url": "https://www.threads.com/@handle/post/example",
      "author_name": "Name",
      "author_handle": "handle",
      "date": "2026-06-08T09:00:00.000Z",
      "added_at": "2026-06-08T10:00:00.000Z",
      "text": "Post text",
      "source": "threads",
      "media": [
        { "type": "photo", "src": "media/threads/example.webp", "width": 800, "height": 800, "alt": "" }
      ]
    }
  ]
}
```

## Deploy

The site is static. Build with `npm run build` and publish the `dist/` folder. `Referrer-Policy: no-referrer` is set for Vercel, Netlify, and Cloudflare so embedded video can load.

- **Vercel.** Import the repo. Framework preset: Other. Build command: `npm run build`. Output: `dist`. Add the same names from `.env.example` as environment variables if the build should fetch first (`npm run fetch && npm run build`).
- **Netlify.** `netlify.toml` already sets the build command, the publish folder, and the referrer header.
- **Cloudflare Pages.** Build command `npm run build`, output directory `dist`. `src/_headers` is copied into the build.
- **GitHub Pages.** Use the included workflow. In the repo settings, set Pages to deploy from GitHub Actions.

## Schedule

`.github/workflows/update.yml` runs `npm run fetch` and `npm run build` every day at 12:00 UTC, then deploys `dist/` to GitHub Pages. The cron is the same hint as `schedule` in `pinfield.config.json`. Change both if you want a different hour.

Repository secrets: `X_CLIENT_ID`, `X_CLIENT_SECRET`, `X_ACCESS_TOKEN`, `X_REFRESH_TOKEN`. Optional: `X_USER_ID`, `X_HANDLE`.

Delete the `deploy` job if you publish somewhere else. Keep the `build` job so the fetch still runs.

## Customize

`pinfield.config.json` holds the visible name (`title`, `label`), the description, limits, the Threads switch, and every button label. Rebuild after editing it.

`data/themes.json` is the theme list. Each theme has an `id`, a `label`, and `keywords`. The first matching theme in the array wins a tie, except `other`, which is the fallback. `order` is the left-to-right pile order. A post is classified in the browser from its text, author, and links, so a new keyword applies on the next reload.

## The board

Cards can be dragged. Drag empty space to pan, and pinch or use the buttons to zoom. Media cards resize from any corner, in proportion. Text cards do not. Arrange packs a masonry. Sort groups videos, GIFs, images, galleries, and text. Stack piles cards by theme; click a pile to fan it out, click again to restack, and drag the top card to pull it out.

The gear opens settings, saved for that visitor: appearance (light, dark, or the system setting), likes, X, Threads, autoplay, and reduced animation. Reduced animation also follows the operating system unless you turn the switch on. Reset layout asks before it clears saved positions and sizes. The fullscreen button uses the Fullscreen API, including the WebKit-prefixed calls Safari on Mac still needs. The icon switches when you enter or leave, including when you press Escape. The button is hidden when the browser cannot do it, such as Safari on iPhone.

Sample posts and the drawings in `media/sample/` are fake. Replace them by fetching, or by editing the files under `data/sample/`.

## En français

Pinfield est un tableau blanc pour les posts que vous enregistrez. Copiez `.env.example` vers `.env`, réglez `pinfield.config.json`, puis lancez `npm install`, `npm run fetch` et `npm run dev`. `npm run build` produit le site statique dans `dist/`. Les jetons X restent dans les variables d’environnement, jamais dans le dépôt. Le bouton engrenage ouvre les réglages (apparence, j’aime, sources, lecture automatique, animations). Le bouton plein écran agrandit toute la page. Les thèmes se règlent dans `data/themes.json`.
