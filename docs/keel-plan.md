# Keel: A working canvas for saved ideas

## First release: save → sort → use

Keel should turn the reference you saved last week into something you can use today. Keep Pinfield’s pan, zoom, and piles for exploring. Add a faster list for finding the one thing you remember, especially on a phone.

- **Threads:** paste a post link, add a short “why I saved it” note, and file it. Text or an excerpt is optional and supplied by you.
- **Instagram Reels:** paste a Reel link, note the hook, cut, pacing, or visual trick, and open the original when needed. A link card must work without a thumbnail, transcript, or preview.
- **Both:** remove tracking from links, recognize duplicates across supported URL forms, and preserve existing notes on repeat import. Keep an inbox and lightweight project labels. Start with a few, such as Overhead, Turtle Tuesday, and MaxQ, when the app is in private use.
- **Use it:** select a reference or small pile and copy a source-linked brief to Keel. Include the source, your notes, and a possible use. Leave unverified details out. One useful example: turn a Reel’s scene transition and a Threads post’s opening into a small Turtle Tuesday motion brief, without copying either piece.

## Workstreams

| Workstream | Deliverable | Pass condition |
| --- | --- | --- |
| Source research | Verify supported imports and URL formats | No invented saves API; short share URLs can remain unresolved with a manual path to the permalink |
| Engineering | Local-first Pinfield adaptation with Threads and Reels | Import both, keep edits through reload, skip duplicates, export and delete; no outbound requests just to show a board |
| Keel workflow | Brief format and a small trial | Find and turn one saved item into a useful brief in under a minute; no changes to the live Keel setup |
| Review | Phone/keyboard walkthrough and privacy check | Capture works without drag; unrelated URLs are rejected; fixture-only build; no credentials, private captures, or publish workflow on the prototype branch |

## Rollout

1. **Prototype.** Work in the code-only fork on a review branch. Keep the MIT notice. Remove or disable inherited public publishing and use synthetic fixtures only. Keep mutable references in browser storage, outside builds and GitHub.
2. **Small private trial.** Try five handpicked Threads links and five Reels, including a duplicate, a short share link, and an unavailable original. Test from a phone and a laptop. Use JSON export as a deliberate backup, not a sync service.
3. **Keel handoff.** Start with an intentional copy/export, not another inbox or daily notification. If the trial saves time, fold up to three source-linked suggestions into the existing Keel brief only when they match active work. No new scheduled feed until that is worthwhile.

## Leave out for now

Personal saved-list scraping, sign-in automation, X ingestion, video mirroring, automatic transcripts, third-party embeds, public hosting, shared libraries, and auto-posting. Meta’s documented [Threads endpoints](https://developers.facebook.com/documentation/threads/reference) and [Instagram professional-account API](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login) do not expose personal saved lists. Revisit a narrowly scoped, verified export format only if it removes real work.

Upstream reference: [pulssart/pinfield](https://github.com/pulssart/pinfield).
