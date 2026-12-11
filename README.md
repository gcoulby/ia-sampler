<p align="center">
  <img src="brand/mark.svg" alt="" width="112" height="112">
</p>

<h1 align="center">Dig.</h1>

<p align="center"><strong>Crate digging for samples on the Internet Archive.</strong></p>

<p align="center">
  <a href="https://gcoulby.github.io/ia-sampler/"><strong>Open Dig</strong></a>
  ·
  <a href="#install-it-on-your-phone">Install on your phone</a>
  ·
  <a href="#development">Development</a>
</p>

---

You know the feeling: a charity shop record bin, a stack of sleeves nobody has touched in years, and somewhere in there a break, a vocal or a strange little string line that nobody else has sampled. Dig is that bin, filled from the Internet Archive's millions of forgotten recordings: vinyl rips, 78s, radio shows and film soundtracks.

Dig is a free web app. Pull a random handful of records or search for something specific, then audition it quickly. It works like a music player, but it is built for producers:

- set a loop on a waveform;
- change speed with the pitch following, as on a sampler;
- save finds;
- download the original lossless file;
- keep a log of what you have sampled, with notes and clearance status.

There is no account and no server. Everything runs in your browser and talks straight to archive.org. Your library and sample log stay on your device.

<p align="center">
  <img src="docs/screenshots/desktop-player.png" alt="Dig on desktop: a 1933 Mae West 78 in the full player, with a waveform, a loop set from 0:41.200 to 0:44.850 and a zoomed loop view" width="100%">
</p>

<p align="center">
  <img src="docs/screenshots/phone-search.png" alt="Search results on a phone, with artwork, title, artist and year" width="32%">
  &nbsp;
  <img src="docs/screenshots/phone-crate.png" alt="A random crate on a phone, shown as a 3D record bin to flip through" width="32%">
</p>

## What it does

**Search and browse.** One search box, audio or video, and filters for collection, genre, sort and decade. The Vinyl Box is the default; 78 RPM, George Blood, Old Time Radio, Netlabels, Prelinger and dozens more are in the Collection picker, and "All" searches the whole archive. Shuffle deals a random handful from every match. A Source choice at the top switches to Creative Commons sounds from Freesound or Wikimedia Commons (through Openverse), with their licences shown, or searches all of them at once. Crates can be dug from Freesound and Commons too. Tap a result and it plays.

**Random crates.** On the Dig page, "New crate" pulls 16 random records from the collections and decade you choose. Flip through them as cards, or rifle through a 3D record bin. Every crate is kept in Library, then Crates, until you delete it, so you can go back to one.

**Audition like a sampler.**
- **Waveform.** Tap or drag on it to seek.
- **Loop.** Set a loop start and end to the millisecond, nudge the points, and fine-tune in the zoomed loop view.
- **Speed.** 0.5x to 2x, with the pitch following the speed.
- **Moving around.** Next and previous step through a record's tracks, then on to the next record.

**Library.** Save a single track or a whole record with one tap. Add tags and filter by them. Your past crates are here too.

**Sample log.** Log a sample with:
- the date;
- a note (pad, project, section);
- the loop you used;
- a clearance status: unknown, uncleared, cleared or public domain. This is for your own tracking, not legal advice.

Tap an entry to reopen the track already looping that section. You can export the log as CSV or JSON.

**Download the original.** Download the original file, often a FLAC or WAV, rather than the MP3 used for streaming. Any lossless copies are offered too, and each file's format and size are shown before you download it.

**Works like an app.** Install it to your home screen. It opens without a connection, and you can control playback from the lock screen and headphones. On desktop: Space plays or pauses, the left and right arrows skip 10 s (add Shift to change track), and L turns the loop on or off.

## Install it on your phone

- **iPhone:** open [the app](https://gcoulby.github.io/ia-sampler/) in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open it in Chrome and tap **Install app** (or menu, then **Add to Home screen**).

## Your data

Saves, crates, the sample log and cached waveforms are stored in your browser (IndexedDB) on that device only. Clearing the site's data deletes them. Use **Backup** in the Library to export everything (saves, sample log and crates) to one file, and import it on another device or after clearing your browser. Importing adds to what is there and never deletes anything.

Dig makes requests only to archive.org, and to Openverse (api.openverse.org) with the Freesound and Wikimedia Commons file hosts when you search those. It has no analytics and no tracking.

## A note on rights

The Internet Archive hosts material under many different terms. Some of it is public domain, but much of it is not, even when it is free to stream. Check the rights before you release anything that uses a sample. Freesound and Wikimedia Commons sounds show their Creative Commons licence: many do not allow commercial use (NC) or changes (ND), and most ask for credit (BY). Dig's clearance field helps you keep track; it does not tell you whether something is cleared.

Dig is an independent project and is not affiliated with the Internet Archive. Please support them at [archive.org/donate](https://archive.org/donate).

## Development

You need Node 22.12 or later and [pnpm](https://pnpm.io) 11.

```sh
pnpm install
pnpm dev          # dev server at http://localhost:5173
pnpm dev --host   # also reachable from your phone on the same network
pnpm test         # unit tests (Vitest)
pnpm lint         # oxlint
pnpm build        # type-check and build to dist/
pnpm preview      # serve the build, with the service worker
```

The service worker only runs in production builds, and only over HTTPS or on localhost. So `pnpm dev --host` on a phone works for everything except offline use.

### Stack

- **Core:** React 19, TypeScript (strict) and Vite.
- **UI:** Tailwind CSS v4 with shadcn/ui (Base UI), and lucide icons.
- **Audio:** the Web Audio API for waveforms, and one shared `<audio>` element for playback.
- **Storage:** IndexedDB through [`idb`](https://github.com/jakearchibald/idb).
- **Offline and installing:** a hand-written service worker and web manifest. There is no router library and no backend.

### Layout

```
src/
  api/        Internet Archive and Openverse clients: search, metadata, file URLs, parsing
  audio/      playback, waveform peaks, loop logic
  db/         IndexedDB schema and queries
  features/   home, crate (the Dig page), player, library, samplelog, download
  components/ shared UI
  lib/        small utilities
public/       manifest, service worker, icons, social image
brand/        identity sources (see below)
scripts/      render-brand.mjs
```

All requests to archive.org go through `src/api`. [`CLAUDE.md`](CLAUDE.md) holds the detailed design notes, including what was learnt about the Internet Archive's APIs:
- CORS behaviour per host;
- the 10,000-result paging limit;
- `.mp4` files served without CORS;
- why crates use a seeded random generator rather than IA's random sort.

### Deploying

Every push to `main` runs [`.github/workflows/pages.yml`](.github/workflows/pages.yml). It lints, tests and builds, then publishes `dist/` to GitHub Pages. Pull requests get the same checks without deploying. Pages must have **GitHub Actions** set as its source (Settings, then Pages).

The build uses relative paths, so it works from any folder. The social-preview tags need the full public URL, which is set in [`.env`](.env) as `VITE_SITE_URL`. Change it if you deploy somewhere else.

## Identity

- **Name:** Dig, written as the wordmark **Dig.**: Geist Bold with tight tracking and an amber full stop. It was called Crate while it was being built. The random-records page is also called Dig: you dig through a crate.
- **Mark:** a record lifted out of a crate, the same picture as the 3D record bin on the Dig page.

| | Colour | Use |
|---|---|---|
| Amber | `#f4a72a` | Label, crate, accents (the app's `--primary`) |
| Ink | `#141414` | Background |
| Vinyl | `#050505` | Record |

Sources live in [`brand/`](brand):
- `mark.svg` is the mark on its own.
- [`public/icons/icon.svg`](public/icons/icon.svg) is the app icon: the mark centred on ink, sized to survive Android's round mask.
- `og.html` lays out the 1200×630 social preview.
- The small favicon and in-app mark ([`src/components/Logo.tsx`](src/components/Logo.tsx)) are simplified drawings for small sizes.

After changing any of them, re-render the PNGs with a local Chrome:

```sh
pnpm brand                                # Google Chrome in its usual place
CHROME=/path/to/chrome pnpm brand         # or any Chromium
```
