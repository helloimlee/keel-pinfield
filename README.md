# Keel Board

A local-first prototype for saving Threads posts and Instagram Reels on a visual canvas. Built from [Pinfield](https://github.com/pulssart/pinfield), with its original MIT license and Space Grotesk font license preserved.

## Run locally

Requires Node 18 or newer. No npm dependencies, account, or API key.

```sh
npm test
npm run dev
```

Open http://127.0.0.1:4173/ and choose **Add links**. Use the platform's **Copy link** option for the original post or Reel. Some share redirects need to be opened first to get the full post URL. Paste several direct links at once, optionally add a note, or import a plain text URL list. The board preserves Pinfield's drag, zoom, arrangement and theme stacks. Sort by type separates Reel links from text cards; Settings filters the two sources. To change a note, remove a saved card, or export a backup, open **Add links** again. **Copy for Keel** copies the original URL and your note for you to paste manually; it never sends anything.

## Data boundaries

- Nothing is fetched from social platforms until the user opens the original link. The board does not collect account saves, use cookies, scrape, download media, autoplay video, or publish.
- Each item stores a canonical URL, platform, local timestamp, and optional note in browser local storage. It is not encrypted from other users or software with access to that browser profile. Query and fragment data are stripped.
- JSON backup imports accept a Keel export, a JSON list of links or records with a `url` and optional `note`. The file chooser caps input at 1 MB and the board holds up to 250 links. Duplicate links do not replace notes. Export includes links and notes, not board positions; handle it as private data.
- `npm run build` writes only application files and default theme/UI config. It never packages saved content. Hosted publishing and the upstream collector are disabled in this prototype.
