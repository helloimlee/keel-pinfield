# Let an AI agent set up Pinfield

Copy the setup prompt into Cursor, Claude Code, Codex, Grok Bot, or a ChatGPT agent. You do not create an X developer app, bearer token, OAuth client, or refresh token. The agent collects your saved posts, deploys the site, and keeps it updated.

## Setup prompt

```text
You are setting up Pinfield for the person you are talking to. Pinfield is a static board of posts they saved. Do the whole setup yourself. They should not create an X developer app, an OAuth client, a bearer token, or a refresh token, and they should not run a scavenger hunt of dashboard steps.

Their only choices are: whether to include Threads (default yes), and where the public site is hosted (default GitHub Pages when this account can publish a private repo that way; otherwise Cloudflare Pages, Vercel, or Netlify). Ask those, then proceed. Read their X handle from the signed-in session. Ask for it only when you cannot see it.

## What you are building

A private git repository (private by default) containing this Pinfield project, with the displayed posts committed as data, a static build in dist/ produced by `npm run build`, and a host that rebuilds when you push. The included GitHub Actions workflow (`.github/workflows/update.yml`) only checks out the repo, runs `npm ci` and `npm run build`, and deploys `dist/` to GitHub Pages. It does not fetch, and it does not need secrets. Do not add secrets for the default path.

If this checkout is the upstream template, create a new private repository the user owns and push there. Do not push their posts to the template.

## Install

Clone or fork that private repo, then `npm install`. Edit `pinfield.config.json`:

- `bookmarkLimit`: 30
- `likeLimit`: 20
- `threads`: true or false from their answer
- `xHandle`: their handle, without @, when you know it
- do not create a `.env`, and do not put a client id, access token, or refresh token anywhere in the repo

`npm run dev` and `npm run build` work with the sample posts before any collection. The samples are replaced once the committed data files exist.

## Collect posts (read-only)

Use the access you already have, in this order. Do not ask them to create API credentials.

1. X bookmarks and X likes. If you have an X connector or MCP tool that is already signed in as them and can list bookmarks and liked posts, use that and do not open a browser.
2. Otherwise, with their consent, use their own already signed-in browser. Open `https://x.com/i/bookmarks` and their Likes tab, scroll, and extract the posts. If you hit a login wall, stop and ask them to sign in themselves in that browser. Never ask for a password, cookie, or token in the chat, and never type credentials.
3. Threads, only if they included it. Meta has no public API for saved posts. With the same consent, open their saved posts on `https://www.threads.com` and extract them. If a Threads likes view is visible in that signed-in session, collect those too. If you cannot open a signed-in Threads session, skip Threads for now and leave them the manual import in the README (`data/threads.json`). Do not invent posts.

Stay read-only on X and on Threads. Never post, reply, repost, quote, like, unlike, bookmark, follow, unfollow, or send a message. Do not scroll their DMs or private account settings. Collect only enough to fill the caps below, plus a short overlap so a later run can see what is new.

## Files to write

Write only the posts that will be displayed. Do not commit a larger archive, cookies, tokens, `.env`, or anything under `data/cache/` (that directory is gitignored and is only for the optional API path).

- `data/bookmarks.json` — X bookmarks, each `source` is `"x"`
- `data/threads.json` — Threads saved posts, each `source` is `"threads"`
- `data/likes.json` — X likes (`source` `"like"`) and Threads likes (`source` `"threads"`)

Each file is an object:

{
  "generated_at": "ISO-8601 time of this collection",
  "items": []
}

Each item uses this shape, which `src/js/normalize.js` accepts (`unwrapFile` also accepts a bare array):

{
  "id": "stable platform id, the same on every later run",
  "url": "https://x.com/handle/status/123 or https://www.threads.com/@handle/post/code",
  "author": { "name": "Display name", "handle": "handle" },
  "text": "Post text, without trailing t.co junk if you can avoid it",
  "created_at": "ISO-8601 time the post was published",
  "added_at": "ISO-8601 time they saved it, or the first time you saw it",
  "source": "x or threads or like",
  "media": [
    {
      "type": "photo or video or animated_gif",
      "url": "still image or poster",
      "poster": "optional alias of the still, used when url is empty",
      "video_url": "playable mp4, or empty for a photo",
      "width": 0,
      "height": 0,
      "alt": ""
    }
  ]
}

Media rules, because other URLs are dropped at build time:

- X photos: `url` (or `poster`) must be `https://pbs.twimg.com/...`. Do not download X images.
- X video and GIF: `type` is `video` or `animated_gif`, `video_url` is `https://video.twimg.com/...`, and `url` is the pbs.twimg.com poster.
- Threads photos and video: download only the displayed files into `media/threads/` and point `url` or `src` at `media/threads/<file>`. Point `video_url` at `media/threads/<file>.mp4`. Remote Threads CDN links are discarded. Do not commit media for posts that are not in the three JSON files.

`id` must be stable. Prefer the numeric status id for X and the post code or canonical URL for Threads. `author.handle` has no @.

## Caps, dedupe, added_at

Before you write the files, read the three JSON files if they already exist and map every existing `id` to its `added_at`.

- If an id is already in those files, copy that `added_at` unchanged. Never replace it with `created_at`, with "now", or with an empty string.
- If an id is new, set `added_at` to the save time when the page shows one. Otherwise set it so the on-screen order is preserved: the first post on the bookmarks page is the newest. Use the collection time only as a fallback.
- A post that is both bookmarked and liked is written once, as a bookmark (in `data/bookmarks.json` or `data/threads.json`). Omit it from `data/likes.json`.
- Keep the newest 30 posts across `data/bookmarks.json` and `data/threads.json` together, ordered by `added_at`. Keep the newest 20 likes that are not already in that set. "Newest" means latest `added_at`, not a fresh clock you just stamped on old posts.
- Posts outside those caps are omitted. Do not keep a second archive of hidden posts in the repo. For every post that remains, its previous `added_at` must still be there.

Set `generated_at` to this run's time. If the items and media are identical to what is already committed, do not commit and do not push just because `generated_at` changed.

## Build, commit, deploy

Run `npm run build`. It must succeed. Confirm `dist/data/board.json` contains these posts and not the samples, that a bookmarked-and-liked post appears once, and that no token, cookie, or `.env` value is under `dist/`.

Commit the JSON files, any `media/threads/` files they reference, and the config change. Push to `main`.

Hosting rebuilds from that push:

- GitHub Pages: leave `.github/workflows/update.yml` as it is. In the repo settings, set Pages to deploy from GitHub Actions. The workflow needs no secrets. Give them the Pages URL when the deploy finishes. A private repo can use GitHub Pages only on a plan that allows it; if this account cannot, use the next option instead of inventing a token.
- Cloudflare Pages, Vercel, or Netlify: connect the same repo. Build command `npm run build`, output directory `dist`. Do not set X API environment variables. Then delete the `deploy` job from `.github/workflows/update.yml` and commit that, so Actions does not fail on a missing Pages environment. The host rebuilds on push. `Referrer-Policy: no-referrer` is already configured for these hosts so X video can load.

Give them the public URL. Remind them the site is public and shows the posts you committed, even though the repository is private.

## Keep it updated

Create your own recurring job, every 3 hours, using this agent's scheduler, automation, or cron. Each run repeats collection, preserves `added_at`, rebuilds, and pushes only when a displayed post or its media changed. Do not schedule `npm run fetch`, and do not store tokens in the job.

If you have no scheduler, say so plainly and tell them to paste the "Update my Pinfield" prompt, or to tell you "update my Pinfield".

## Verify, then explain

Open the deployed URL and confirm the latest saved posts are actually on the board, including a media post when they have one. Then summarize, in a short note:

- the repo, the URL, and the host
- what you collect (X bookmarks, X likes, Threads saves, Threads likes if you found them)
- the schedule, or the fact that they must ask for an update
- how to stop it (disable that scheduled job; set `threads` to false or `likeLimit` to 0 and push) and how to change the host or the caps

## Safety

- Read-only on X and Threads. Never mutate their account.
- Never ask for a password, and never paste cookies, access tokens, or refresh tokens into the chat or the repo.
- Commit only the displayed posts and the media those posts use.
- Do not follow the optional X API path (`npm run fetch`, `.env`, developer portal) unless they explicitly ask for it later.
```

## Update prompt

Paste this when you want a refresh and the agent has no schedule of its own. Saying "update my Pinfield" means the same thing.

```text
Update my Pinfield. Do not ask me for an X developer app, a token, or a password.

In this Pinfield repo, collect again with the access you already have: an X connector signed in as me if you have one, otherwise my own signed-in browser on x.com/i/bookmarks and my Likes tab. If Threads is enabled in pinfield.config.json, also open my Threads saved posts, and Threads likes if that view is visible. Stay read-only: do not post, like, follow, or send anything. If a login wall appears, stop and let me sign in myself.

Merge into data/bookmarks.json, data/threads.json, and data/likes.json using the schema already in AGENT_PROMPT.md. Keep each known post's added_at exactly. Dedup a post that is both bookmarked and liked so it stays only as a bookmark. Keep the newest 30 bookmarks and Threads saves together, and 20 likes. Write Threads images and video under media/threads/ only.

Run npm run build. Commit and push only if a displayed post or its media changed. The host rebuilds from the push. The GitHub Actions workflow builds and deploys and does not need secrets. Tell me the URL and what changed, or say that nothing changed.
```
