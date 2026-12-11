# CLAUDE.md

## Project

A Spotify-simple web app for browsing and playing audio and video from the Internet Archive (IA). Built for digging through old vinyl rips, radio and film audio, and quickly auditioning material to sample on an Akai MPC.

Name: **Dig** (renamed from the working name Crate on 2026-12-09, briefly Rummage). The point is to digitise finding a gem in a charity shop record bin. The random-records page is also called **Dig**: you dig through a **crate**. One random set of records is a crate, in the UI ("New crate", "Your crates", the Library's Crates tab) and in code (`features/crate`, `CrateRecord`, `buildCrate`, the `crates` store). Never call a crate "a dig".

Stored data keeps its old internal names, which must not change, or existing libraries are orphaned:
- the IndexedDB database `crate`;
- the `crate:` localStorage keys.

The owner is a producer, not a casual listener. Speed of audition, saving finds, and tracking what has been sampled matter more than polish or social features.

## Primary use case

1. Open the app on a phone.
2. Browse IA audio and video, or pull a random "crate" of records.
3. Tap to play instantly, scrub with a waveform, loop a section if possible.
4. Save anything good to a library.
5. Download the original file (or play out over USB to the MPC).
6. Log which tracks have been sampled, with notes.

## Scope

In scope:

- IA audio and video (mediatype `audio` and `movies`), plus Creative Commons audio from Openverse (Freesound and Wikimedia Commons; added 2026-12-11, see below)
- Search, browse by collection, random crate
- Playback with waveform scrubber (audio)
- Saved library and sample log, stored locally
- Download original file button

Out of scope for v1:

- Accounts, sync, social features
- Any IA content that is not audio or video (books, software, images, web)
- Native iOS app (revisit after the web version proves useful)
- Uploading anything to IA
- Any backend server

## Stack

- pnpm for packages (`pnpm dev`, `pnpm build`, `pnpm lint`)
- Vite 8 + TypeScript 7 (strict). Path alias `@/` maps to `src/`.
- React 19
- Tailwind v4 (via `@tailwindcss/vite`) with shadcn/ui (`base-nova` style, built on Base UI, lucide icons). Add components with `pnpm dlx shadcn@latest add <name>`.
- Lint with oxlint (the Vite default).
- Routing: a small hash router in `src/lib/router.ts`. Do not add a routing library for three tabs.
- Playback: one module-level `<audio>` element (`src/audio/element.ts`) wrapped by `PlayerProvider`, used through `usePlayer()`. `preservesPitch = false`, so speed changes pitch like a sampler.
- Web Audio API for waveform and playback analysis
- IndexedDB (via `idb` or Dexie) for library and sample log
- PWA: web manifest and service worker so it installs to the iOS home screen
- No backend. All requests go from the browser straight to archive.org.

Keep dependencies minimal. Prefer the platform over a library where it is reasonable.

## Other sources

### Openverse (added 2026-12-11)

`src/api/openverse.ts`; `src/api/sources.ts` routes loading, page links, artwork and downloads by source. Checked live:

- api.openverse.org needs no key. Anonymous limits: 100 requests a minute, 1,000 a day, 20 results a page, 240 results a search (12 pages; the count shows "240+"). Search results are cached, and records seen in results are kept so playing one costs no request.
- Tracks carry the identifier `ov:{uuid}`, so saves, the queue, the sample log, crates and backups need no changes. One file per track, named from the title and type.
- Home: a **Source** dropdown at the top (All sources, Internet Archive, Freesound, Wikimedia Commons; the owner asked for a top-level source choice with an All option, 2026-12-11). Internet Archive is the default.
  - With an Openverse source, Audio/Video, Collection, Genre, Sort and Decade give way to a **Licence** select (Any, Commercial use = `license_type=commercial`, Public domain = `license=cc0,pdm`).
  - **All sources** searches the archive and, for audio, both Openverse sources, spread through the archive results (`interleave` in `useSearch.ts`). The Collection filter stays as its sub-filter and narrows the archive's part (the owner asked for this, because the whole archive is mostly radio and podcasts); genre and decade are hidden, since Openverse has neither. An Openverse failure there leaves the archive results showing.
  - With nothing typed, Openverse always returns the same 240 tracks, so a browse searches a word **dealt** from the shuffle key (`dealtTerm`, from `DIG_TERMS` in `features/crate/digTerms.ts`), shown on the results line; the dice deals another.
- **Crates** can draw from Freesound and Wikimedia Commons (`openverseCrateSources`, group "Creative Commons (Openverse)"). Openverse has no random sort and a 240 cap, so a draw searches up to four random words from `DIG_TERMS` (about one per three records wanted), each on a random one of its first three pages (`openverseSample` in `buildCrate.ts`). Genre and decade do not apply to them.
- Freesound (`cdn.freesound.org`) and Commons (`upload.wikimedia.org`) send CORS headers and answer Range requests, so playback, waveform, loops and pitched speed all work.
- **Jamendo is left out**: its media host sends its CORS header only some of the time (its cache ignores Origin), so tracks failed at random in the CORS-mode audio element. IA's own Jamendo collection plays reliably.
- Commons files are often Ogg, Opus, FLAC or WAV, which iOS may not play. Commons makes an MP3 copy of every audio file at `/transcoded/{path}/{file}.mp3` (checked for each type); that is what plays (`ovStreamUrl`). Download offers the original and the MP3.
- Openverse links Freesound's MP3 **preview**, not the upload; downloads say so and link to the Freesound page for the original (needs a Freesound login).
- The licence shows under the title in the full player, linking to the source page, and in the download and log sheets. CC0 and the Public Domain Mark start the sample log's clearance on Public domain.
- The Library of Congress API refused requests from outside a browser (403); not pursued.

### Bing (not possible)

Asked 2026-12-11. Microsoft retired the Bing Search APIs in August 2025; their replacement runs through Azure agents and needs a server and billing. Bing's own pages send no CORS headers, and its video results are mostly YouTube anyway.

### YouTube (not built)

Discussed 2026-12-11; set aside by the owner the same day. Playing needs only the official embedded player; searching needs a YouTube Data API key in the page (free quota, about 100 searches a day). Embedded playback cannot give a waveform, pitched speed, background playback on iOS or downloads (against YouTube's terms; do not build ripping).

## Internet Archive API notes

Verify each of these against live responses before building on them. Do not trust this file over what the API actually returns.

- Search: `https://archive.org/advancedsearch.php?q=...&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=year&rows=50&page=1&output=json`
- Item metadata (file list, derivatives): `https://archive.org/metadata/{identifier}`
- File download or stream: `https://archive.org/download/{identifier}/{filename}`
- Thumbnail: `https://archive.org/services/img/{identifier}`
- Collections live in `src/api/collections.ts`. **`the-vinyl-box` is the owner's most important collection** (about 1,120 audio items, mostly FLAC vinyl rips with VBR MP3 derivatives) and is the default. They are shortcuts only: the app must keep working across the whole archive ("All audio", "All video").
- About 40 collections (2026-12-09), each with a `group` (Records, Tapes, Styles, Radio and spoken word, Sounds, Free music; Archive film, TV and adverts, Films and cartoons). Each was checked live: it exists, holds items of its kind, and a random sample of its items had public, playable files. Collections whose samples had no playable files (NASA audio, radio promos, German vinyl) were left out. `album_recordings` (LP Records, ~32k) is the parent of the `vinyl_*` LP collections.
- More added the same day: Edison, Australian (NFSA) and Bowling Green 78s, Bop Street and Recycled Records, the ARChive of Contemporary Music, Dirty South and Hispanic hip hop tapes, Vaporwave, Airchecks, the Radio Aporee sound map, Universal Newsreels, NASA and Sports.
- The **Live Music Archive** (`etree`, ~300k concerts) is mediatype `etree`, not `audio` (`mediatypeFor` in `collections.ts`). It is reached only by picking it, so it does not swamp "All".
- **Genres** (`src/api/genres.ts`, ~50 audio, 15 video) filter on IA's free-text `subject` field. The LP collections use Discogs-style tags ("funk / soul", "stage & screen"), so each genre is an OR of terms, checked live for counts and top results. Music genres add `AND NOT collection:librivoxaudio`, because LibriVox subjects ("comedy", "march", "house") swamp them. Coverage is uneven: a genre narrows, it never finds everything. Notable: about 2,700 78s are tagged "Library Music" (KPM and others).
- Home: the Source dropdown (see Other sources), then a row of filters that wraps onto a second line rather than scrolling sideways: Audio/Video, Collection and Genre. Sort (Best match, Most played, Newly added, Oldest, Newest, Shuffle) and Decade selects sit on the results line. Year sorts add `year:[1 TO 3000]` so items with no year do not come first. Shuffle deals a random sample from every match (not only the first 10,000), with a dice button to deal again. Until a sort is picked, browsing (empty search box) uses Shuffle, with a new key each time the app opens, so Home is never the same twice; typing switches to Best match.
- Home suggestions ("More like {title}", `useSuggestions.ts`): while browsing, six items IA judges similar to one random saved or sampled record. They come from IA's related-items service, `https://be-api.us.archive.org/mds/v1/get_related/all/{identifier}` (CORS `*`, about six hits, often none, no creator or year), then one `advancedsearch` on `identifier:("a" OR "b")` for display fields (`related` and `lookupItems` in `ia.ts`). Up to four records are tried before the section stays away. Records already in the library are left out, and the dice picks another record.
- Dig: Collections (a filter button, several picks), then Genre and Decade selects. It is stored in the crate spec and applies to the crate's collections of its own kind.
- **No horizontally scrolling chip strips for filters** (the owner found them awkward on phone and desktop). A filter is a pill showing its value (`FilterButton`) that opens `PickerSheet`: every option in its groups, with a find box (one pick on Home, several on Dig, with a sticky Done). Short lists (sort, decade, the Dig genre) are native selects (`SelectChip`), so phones get their own picker.
- Some items are huge (for example `Trancemaster`: 787 MP3s nested in folders). Do not assume one file per item.
- IA's precomputed "Columbia Peaks" (`.afpk`) files are served without CORS and use an undocumented format, so they cannot replace decoding the MP3 for waveforms.
- Prefer the VBR MP3 derivative for streaming and waveform generation. Offer the original (often FLAC, WAV or 78 rip) only on download.

### Spike findings (2026-12-09, desktop Chrome headless, curl, and iOS Safari on the owner's iPhone: all browser tests pass on both)

Spike page: `spike/index.html` (throwaway). Run `python3 -m http.server 5299` in `spike/` and open it.

- CORS is fine everywhere that matters. `advancedsearch`, `metadata`, `download` (302 and the final host) all send `Access-Control-Allow-Origin: *`. Full `fetch` of the MP3 plus `decodeAudioData` works (5.7 MB, 3.7 min decoded in ~370 ms). `<audio crossOrigin="anonymous">` works, so `MediaElementAudioSourceNode` is available.
- Downloads redirect to `dn*.ca.archive.org` as well as `dn*.us.archive.org`. Do not hard-code a host.
- The dn hosts answer `OPTIONS` preflight with **405**. Only make simple requests to them: no custom headers. A single `Range: bytes=a-b` works in both Chrome and iOS Safari (206, no preflight), so chunked range decoding for long files is viable.
- **`.mp4` files are served without CORS headers** (MP3 and OGV have them). Never set `crossOrigin` on the video element, or playback fails with a format error. Video audio therefore cannot go through Web Audio. Found in step 3. The spike missed it because its video test did not use CORS mode.
- Thumbnails (`services/img`) have no CORS header. Fine for `<img>`, but they cannot be read into a canvas.
- `length` in metadata comes in mixed formats: seconds (`"181.27"`) or `"mm:ss"` (`"03:01"`). Parse both, and expect `hh:mm:ss` too.
- Items often hold several VBR MP3s (for example different EQ transfers of one 78). Originals are often huge WAVs, around 280 MB for 3 min. Always show the size before downloading.
- Collections exist (item counts): 78rpm 334k, georgeblood 187k, oldtimeradio 58k, audio_music 556k, netlabels 81k, prelinger 10.6k. Collections can contain other media types (a book turned up in 78rpm), so always filter by `mediatype`.
- Deep paging: `advancedsearch` returns a `DEEP_PAGING` error past 10,000 results (`page*rows > 10000`).
- `sort[]=random` works, but seeded variants (`random_1234`) are rejected, and results are cached server-side per exact URL. Repeating a URL returns the same "random" set. Unknown query params are rejected, so you cannot add a cache-buster. **But the query text is free:** a clause excluding an identifier nobody uses (`NOT identifier:dig-shuffle-{key}`, `shuffleClause` in `ia.ts`) changes the URL without changing the matches, so each key gets a fresh random sample of *all* matches, in one request (checked 2026-12-11: 78rpm, all 14M audio items, and with genre and year filters). The same key repeats the same sample. Random pages are stable per URL; de-duplicate across pages anyway.
- The scrape API (`services/search/v1/scrape`) is **unreliable**. It returned results for a different, earlier query several times, and once an empty set. Do not use it without checking that the results match the query.
- Decision for crates (revised 2026-12-11): the paging approach only ever reached the first 10,000 items of a collection (3% of 78rpm), so crates now use the shuffle clause. Store the resulting identifier list with the seed, so reopening a crate never depends on the index staying the same.

Known risks to test early:

- **CORS.** Confirm that search, metadata, and file fetches work from a browser origin. Confirm that `download` redirects to a `dn*.us.archive.org` host that also allows CORS. If audio fetches are blocked, waveform generation needs a fallback (see below).
- **Deep paging.** `advancedsearch` limits how far you can page. Test it. If random offsets fail past a threshold, use the scraping API or narrow queries instead.
- **Messy metadata.** Artist, title, year and cover art are uploader-written and often missing or wrong. Never assume a field exists. Always have a fallback display (identifier, filename).
- **Rate limits.** Be polite. Debounce search, cache responses, avoid fetching metadata for items the user has not opened.

## Features

### 1. Home and search

- Single search box, audio/video toggle, collection and genre filters.
- Results as a compact list: small artwork, title, creator, year, duration if known.
- Tapping a result starts playback immediately. No intermediate detail page.

### 2. Crate browser

- "New crate" button generates a random set of about 12 to 20 records from chosen collections and optional decade filter.
- Show as a stack or horizontal flip-through, each item with artwork, title, year.
- Swipe or tap to flip through, tap to play, save button on each.
- Crate is reproducible: store the seed so the user can reopen the same crate.

As built (step 6):

- Choices: any of the collections, All audio / All video, Freesound or Wikimedia Commons (`everything`, `openverseCrateSources` and `crateSources` in `collections.ts`; at least one), an optional genre and an optional decade. They are kept in localStorage. A crate is 16 records.
- `src/features/crate/seed.ts` (pure, tested):
  1. mulberry32 is seeded from a random 32-bit seed (shown in base 36, such as `at104a`).
  2. For each slot it picks a collection, with equal weight so the Vinyl Box is not drowned by 78rpm (`planDraws`).
  3. Each collection gives one random sample of 50 from all its matches (`sort: 'random'`, shuffle key `drawKey(seed, i)`).
  4. It takes distinct items at random from each sample, topping up from leftovers.
- `buildCrate` makes one request per collection in the crate, usually under 1 s in all.
- Crates are stored in IndexedDB (`crates`, db version 3) with their identifier lists. Every one is kept until deleted (no cap; each is a few KB), and the latest reopens on load. Reopening never re-queries IA. `useCrates` is a module-level store shared by the Dig page and the Library.
- While a crate is showing, the choices fold into one line (a summary such as "The Vinyl Box · Funk · 1970s" that opens them, beside a compact New crate button), to leave room for browsing. The intro shows only before the first crate.
- UI: a horizontal snap strip of cards (artwork, play, save), an n / N counter, "Play all" (queues the crate), and a "Your crates" link.
- Library has a **Crates** tab (`CratesList.tsx`): every crate, newest first. Tap a crate to reopen it on the Dig page; "..." offers Play all and Delete. The tab is in the address (`#/library/crates`; the old `#/library/digs` still works).
- The route is `#/dig`; the old `#/crate` still works through an alias in `lib/router.ts`.
- Two views, toggled at the top right and remembered: **Cards** (the snap strip) and **Rifle through** (`CrateRifle.tsx`), a 3D record bin.
  - Flipped records stay in the crate: they lean towards you (at most about 40 degrees) and are painted under the front panel, which hides their lower part, so nothing passes through the box. The front panel is wide enough to cover their sides in perspective.
  - Each sleeve pivots on its bottom edge. Its pose is a function of its distance from the current position (`sleeveStyle`). The stage has CSS `perspective`, and paint order comes from z-index (no `preserve-3d`, which sorts unreliably on Safari).
  - Controls: drag down or swipe left to flip records towards you; a flick carries on up to 4 records. The wheel and arrow keys also flip. Tap the front record to play it, or tap one peeking out behind to jump there.
  - The stage blocks native image drag, because it cancels the pointer mid-flip. A pointer cancel is never treated as a tap.

### 3. Player

- Layout (Spotify pattern): a player bar is always at the bottom with the transport, so it never scrolls away. On phones it is two rows (artwork and title with a queue button, then scrubber and transport) above the bottom nav. From `md` up it is three columns (now playing; transport over a thin scrubber; loop, speed, queue, expand), and the nav becomes a left rail.
- The full player (artwork, waveform, loop editor, speeds) opens in the main content area, not over the whole screen, so the bar stays visible.
- The queue is a side panel that opens from the bar on any screen: beside the content from `lg` up, over the content area on phones.
- Waveform scrubber for audio. Tap or drag to seek.
- Play, pause, back 10s, forward 10s.
- Loop region (set A and B points). This is high value for sample hunting. In the UI they are called **Loop start** and **Loop end**, never A/B. Each has a typed time field (m:ss.mmm, or plain seconds), ±10 ms nudges, and a Set button that marks the playhead. With a loop on, Play always starts from the loop start. The loop only wraps while playing, so you can seek freely while paused.
- Queue: tapping a result queues the whole result list from that point. Next/previous track go through the record's files first, then move to the next or previous record. Previous restarts the track if more than 3 s in. Transport: previous track, back 10 s, play, forward 10 s, next track.
- Playback speed control, since pitched-up and pitched-down auditioning is common for sampling. It is in the player bar on every screen (a native select, so phones get their own picker) and as buttons just under the waveform in the full player.
- Video items: standard video player with the same controls minus waveform.
- Media Session API wired up for lock screen controls.

### 4. Library

- Save any item with one tap.
- Simple lists: Saved, Sampled. Optional user tags.
- Stores identifier, title, creator, year, the chosen file, and thumbnail URL.

As built (step 5):

- A save is one item pinned to one file (the one playing), keyed `{identifier}/{file}` in the IndexedDB `saved` store (db version 2). On a 142-track compilation you save the track, not the record.
- Save is the + / tick (`SaveToggle`). In the player bar, full player and queue tracks it pins the file. On search rows, crate cards and queue "Next up" rows it saves the whole record (no file; shown as "Whole record", and every file plays). A whole-record save and a track save of the same item are separate entries.
- Playing from the library queues the visible (filtered) list. Each entry plays only its saved file (`TrackStub.onlyFile`), so next and previous move between saved entries. If the file has gone from the item, all its files play.
- Library page: newest first, a text filter (title, creator, file, tags), tag chips, and a "..." per row for tags and Remove. Tags are trimmed and de-duplicated ignoring case.
- State lives in a module-level store (`useLibrary`, `useSyncExternalStore`), so every save button stays in step.

### 5. Sample log

- Mark an item as sampled with a date and free-text note (MPC pad, project name, section used).
- Optionally store the loop region (A and B timestamps) that was sampled.
- Show a clearance reminder field: "cleared / uncleared / public domain / unknown". Default to unknown. This is for the owner's own tracking, not legal advice.
- Export log as JSON or CSV.

As built (step 7):

- Entries live in the IndexedDB `samples` store (db version 4), keyed by id (`randomUUID`, with a fallback because the phone can reach the dev server over plain http). A track can have several entries, one per chop.
- Each entry holds: the date (local YYYY-MM-DD), a note, an optional loop `{ start, end }` in seconds, and a clearance (`unknown` by default). Display fields are copied, as for saves.
- Logging: "Log sample" in the full player opens a `<dialog>` sheet (`components/Sheet.tsx`). It offers the current loop, ticked by default. It shows "Sampled once" or "Sampled n times" for the playing file.
- Library has Saved and Sampled tabs. Sampled has a text filter (including notes), clearance chips, and "..." to edit or delete.
- Tapping an entry reopens the file starting on its loop, with the loop on (`TrackStub.startLoop`, applied in `playFile` only for the pinned file).
- Export (of the filtered list):
  - CSV: RFC 4180 quoting, a UTF-8 BOM and CRLF for Excel. Fields starting with `= + - @` get a leading `'`, so uploader-written titles cannot run as formulas. Loop times are given as both m:ss.mmm and seconds, and each row has its item URL.
  - JSON: `{ app, kind: 'sample-log', version: 1, exportedAt, samples }`.
  - Touch devices get the share sheet, because download links are unreliable in iOS home-screen apps. Everything else gets a download.

### Backup

- Library has a **Backup** button (`features/backup`). Export writes one JSON file, `{ app, kind: 'backup', version: 1, exportedAt, saved, samples, crates }`, through `saveFile` (the share sheet on touch devices). Waveform peaks are left out; they rebuild.
- Import merges and never deletes: new saves and crates are added; a sample log entry already present is replaced only by a newer edit of itself (`updatedAt`). Each store has a `merge…` function that waits for its first load.
- The file is untrusted: `parseBackup` rebuilds every record field by field, drops malformed ones (and says how many), refuses other files and newer versions, and rebuilds thumbnails from the identifier rather than trusting the URL in the file.

### 6. Download

- Button to download the original file, not the MP3 derivative.
- Show file format and size before downloading.

As built (step 8):

- "Download" in the full player opens a sheet for the playing file. IA derivatives carry an `original` field naming their source file. `downloadOptions` (in `src/api/parse.ts`, tested) follows that chain to the uploaded original, then lists it with every audio (or video) file made from it. Order: original first, then lossless copies (IA often makes a FLAC from an uploaded WAV), then by size. The chain-following guards against broken and circular links.
- Each row shows the format (WAV, FLAC, MP3 (VBR)), Original or Lossless, and the size. It has a Download button and an Open link (a plain link to the file, for anything the in-app path cannot handle).
- IA sends no `Content-Disposition`, and cross-origin `a[download]` is ignored, so the file is fetched (a simple CORS request, with streamed progress and Cancel) and then saved:
  - Desktop Chrome: `showSaveFilePicker`, opened before any await so the click still counts, then streamed straight to disk. Nothing large is held in memory.
  - Other desktops: into a Blob, then `a[download]` with the real filename.
  - Touch devices: into a Blob, then a "Save file" button. The share sheet needs a fresh tap, and the one that started the download has expired by the time it finishes. Over 400 MB the in-app download is disabled on touch devices to avoid running out of memory, and the Open link is offered instead.
- Closing the sheet cancels a download in progress. `saveFile` in `src/lib/save.ts` is shared with the sample log export.

### 7. PWA, Media Session, polish

As built (step 9):

- `public/manifest.webmanifest` (standalone, dark, relative `start_url` and `scope`) plus iOS tags in `index.html` (`apple-touch-icon`, `apple-mobile-web-app-*`, black-translucent status bar; the layout already pads for safe areas). The icon is the mark (a record lifted out of a crate) on an amber background, so it stands out on a dark home screen; `public/icons/icon.svg` is the source. The PNGs (180 for iOS, 192, 512, with 512 also marked maskable because the record sits inside the safe zone) were rendered from it with the headless test Chrome; re-render them if it changes.
- Vite `base: './'`, so the build runs from any folder, such as a GitHub Pages project path.
- `public/sw.js` is hand-written (no plugin). It is registered only in production builds and needs HTTPS or localhost, so it does nothing over the LAN dev server.
  - Pages are network first, falling back to the cached shell, so the app opens offline and updates arrive on the next load.
  - Hashed assets are cache first (newest 80 kept).
  - Everything on archive.org is left alone (range requests, huge files, and opaque thumbnails that eat quota).
  - Bump the cache names to force a clean cache.
- Height: in an iOS home-screen app with the translucent status bar, `height: 100%` stops short of the bottom by the status bar's height. `index.css` uses `100vh` under `display-mode: standalone`.
- Media Session (`features/player/useMediaSession.ts`): title, artist, album and artwork; play, pause, previous and next track, and seek-to; position state; and the tab title. On a record with several files the file is the title and the record is the album. Skip ±10 s handlers are deliberately left out, because iOS would show them in place of previous and next.
- Desktop keys (`useShortcuts.ts`), only when nothing is focused and no dialog is open: Space plays or pauses, the left and right arrows skip 10 s, Shift with an arrow changes track, and L toggles the loop.

### Identity and deployment

- Name **Dig**, wordmark "Dig." (Geist Bold, capital D, amber full stop). Tagline: "Crate digging for samples on the Internet Archive." The mark is a record lifted out of a crate. Colours: amber `#f4a72a`, ink `#141414`, vinyl `#050505`.
- The sources are in `brand/`: `mark.svg` and `og.html` (the social image). The app icon is `public/icons/icon.svg`. `pnpm brand` (`scripts/render-brand.mjs`, which drives a local Chrome over CDP with no dependencies) re-renders the icon PNGs and `public/og.png`.
- Every place the mark appears uses the same design: a black record, and a dark crate with an amber edge. The app icon puts it on amber, and `brand/mark.svg` (used in `og.png`) leaves the background out. The favicon and the in-app logo (`components/Logo.tsx`) are one small drawing, the record alone on an amber tile, because at small sizes the record over the crate reads as a padlock. Keep them in step by hand: change one, change them all.
- Social tags in `index.html` use `%VITE_SITE_URL%` from `.env` (the Pages URL), because Open Graph needs absolute URLs.
- After changing icons, bump the cache names in `public/sw.js`. iOS only refreshes a home-screen icon when the app is added again.
- Deploy: `.github/workflows/pages.yml` lints, tests, builds and deploys on push to `main`. Pull requests only build. Pages source is "GitHub Actions"; the site is https://gcoulby.github.io/ia-sampler/.
- `packageManager` in package.json pins pnpm for CI.

## Waveform approach

1. Fetch the small MP3 derivative.
2. Decode with `AudioContext.decodeAudioData`.
3. Reduce to a fixed number of peak buckets (about 400 to 800).
4. Cache the peaks in IndexedDB keyed by identifier and filename.
5. Draw on canvas, with a progress overlay.

As built (step 4):

- Decoding goes through `OfflineAudioContext` at 6 kHz (falling back to 22.05 kHz), which resamples while decoding and cuts memory roughly eightfold. That matters on iOS.
- Peaks are 50 per second (20 ms), with a minimum of 800, so the zoomed loop view has real detail. They are cached in IndexedDB (`idb`) under `v2:{identifier}/{filename}`. Bump the version if the format changes.
- The waveform is only generated while the full player is open, to save bandwidth. It is a second download alongside the stream, so on a slow IA day it can take 10 s or more. A pulsing placeholder shows meanwhile.
- Files over 30 min or 80 MB get a plain progress bar. Chunked range decoding is not built yet.
- Loop: A/B points snap together as on a sampler (setting B starts the loop). The loop is enforced every animation frame while visible and on `timeupdate` when the screen is off. A zoomed view (the loop plus half its length either side) appears under the main waveform when both points are set, with draggable markers.

Fallbacks:

- If CORS blocks the fetch, draw a plain progress bar with no waveform and note the limitation. Do not build a proxy server without asking.
- For very long files (over about 30 minutes), skip full decode and show a simple scrubber, or decode in chunks using range requests.

## Design

- Dark, flat, minimal. Close to Spotify's layout: bottom nav (Home, Dig, Library), mini-player above it.
- Large tap targets. Designed for one-handed phone use first, desktop second.
- No onboarding, no empty-state marketing copy.
- Fast. Show something within a second. Use skeletons rather than spinners.
- Use the `frontend-design` skill if available, but keep the Spotify-like simplicity as the constraint.

## Project structure

Suggested layout, adjust if there is a good reason:

```
src/
  api/        IA client (search, metadata, file URL helpers)
  audio/      playback, waveform generation, loop logic
  db/         IndexedDB schema and queries
  features/   home, crate, player, library, samplelog
  components/ shared UI
  lib/        small utilities
public/
  manifest.webmanifest
```

## Conventions

- TypeScript strict mode on.
- Every IA response is untrusted and partial. Validate and default every field.
- Keep IA and Openverse access in `src/api` only. UI code never builds their URLs by hand.
- British English in all user-facing copy and comments.
- No emojis in the UI.
- Small commits with plain messages.
- Write tests for the IA client parsing, peak generation, and the crate seed logic. Skip UI tests for v1.

## Build order

1. **Spike (do this first, report back).** Single throwaway page that tests: search from the browser, metadata fetch, audio streaming, `decodeAudioData` on a derivative MP3, and CORS on all of it. Tell the owner what works and what is blocked before building anything else.
2. App shell, routing, bottom nav, mini-player.
3. Search and playback.
4. Waveform scrubber and loop region.
5. Library (save, list).
6. Crate browser.
7. Sample log and export.
8. Download original.
9. PWA install, Media Session, polish.

## Working agreement

- Ask before adding a backend, a paid service, or any dependency that is large or hard to remove.
- If the spike shows CORS blocks a core feature, stop and present options rather than quietly working around it.
- Prefer a rough working version of each step over a polished partial one.
- Keep this file updated when decisions change.

## Open questions

- Native iOS later, or stay as a PWA? Decide after using the web version for a few weeks.
- Which collections give the best crate results? Tune after the spike.
- Is background audio reliable enough in an installed iOS PWA? Test early on a real device.
