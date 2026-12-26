# PW IOI Business Club

A student-facing programme and a private workspace for the Business Club at PW Institute of Innovation. The site uses Node.js, server-rendered HTML, browser JavaScript and SQLite. All artwork, scripts and fonts are local. There are no runtime packages to download.

## Run locally

Install Node.js 24 LTS (24.2 or later). From the project directory, run

```sh
npm run member -- add editor
npm start
```

Choose a private password of at least 12 characters when prompted. The server also runs with no accounts configured. No member, shared password or public sign-up is included.

- Open [the student site](http://127.0.0.1:3000/) to see the public pages.
- Open [the club workspace](http://127.0.0.1:3000/club) to sign in. Share this path with authorised members. Public pages contain no login link.
- For development, run `npm run dev`. Restart the server after changes to assets in `public/`.

## Publish the club programme

The first run creates the 12-month plan and six proposed activities. The four flagships are Finance 101, Market Masters, Zero to Founder and Campus Startup Expo. The two additional activities are Trading floor and Zero to Hero. No dates, member profiles, finished work or attendance figures are assumed. Review the proposed activities before launch. Save any unapproved activity as a draft.

1. **Events** — create an event, select a month, artwork and optional practice activity. Enter the schedule in India Standard Time. A draft stays in the workspace. Publish it as upcoming to make it visible to students.
2. **After the event** — change the status to Completed, add a recap and optional topics, and choose whether to mark that month complete. Publish once to update the event and the roadmap together. Event status is explicit. A date passing never fabricates a recap.
3. **Roadmap** — maintain the focus, output and progress for each month. The counter tracks completed months independently from the event count.
4. **Student work** — add an approved HTTPS link, summary and month. Published work appears in Recaps. Obtain consent for any material featuring students. Confirm the destination is publicly shareable.
5. **Review and Playbook** — keep monthly observations, procedures and handover notes private to members. Keep credentials and sensitive financial records out of shared notes.

When two members edit the same entry, the second save prompts a reload. Removing an event removes its recap. To hide it temporarily, use Draft. Published changes appear on the next page request.

The public practice activities run entirely in the browser. Finance 101 has an adjustable budget. Trading floor replays 25 fictional sessions and lets students compare paper decisions. Zero to Hero follows a coffee stall from discovery to launch. The practice activities place no real orders and retain no student data. The candle intro plays once per tab. A key or tap skips it and reduced-motion preferences disable autoplay.

## Member accounts

Use the same database path as the server. Each named member can edit club content. Only a server operator can issue, reset or revoke accounts.

```sh
npm run member -- list
npm run member -- add another-editor
npm run member -- reset another-editor
npm run member -- remove another-editor
```

Resetting or removing an account invalidates its sessions. Sessions expire after eight hours. Passwords are salted and hashed using scrypt. The database also contains private notes. Keep it outside public assets and Git.

## Build and test

```sh
npm ci
npm test
npm run build
```

Tests use isolated databases and a local HTTP server. The build checks script syntax, required artwork, fonts and route rendering, then copies the runtime into `dist/`. Run `node dist/src/server.js` from the repository root to use the same local database as `npm start`. Build outputs are disposable. Keep persistent storage outside `dist/`.

## Hosting

Use a single Node service with a persistent, writable directory and an HTTPS reverse proxy. GitHub Pages cannot run the member workspace or SQLite. No hosting account is required to run the project locally.

| Setting | Use |
| --- | --- |
| `NODE_ENV` | Set to `production` for a hosted service. |
| `PUBLIC_ORIGIN` | Exact external HTTPS origin without a trailing slash. Required in production for form origin checks and secure cookies. |
| `DB_PATH` | Persistent SQLite file, e.g. `/var/lib/club/club.sqlite`. Defaults to `data/club.sqlite` under the working directory. |
| `HOST` | Defaults to `127.0.0.1`. Use `0.0.0.0` on container hosts that require it. |
| `PORT` | Defaults to `3000`. |

Build with `npm ci && npm test && npm run build`, then start with `node dist/src/server.js`. Run the member command on the host with the same `DB_PATH`. Keep the proxy’s request origin intact. The process limits login attempts by socket address, so clients behind a proxy share a limit. Apply per-client limits at the proxy as well.

Back up with an SQLite-aware backup tool or stop the process before copying the database and any sidecar files. Restore to a separate path and verify before switching the service. Changing the seed in `src/plan.js` only affects new databases.

## Layout

- `src/server.js` handles HTTP requests, assets, form origin checks and sessions.
- `src/database.js` and `src/plan.js` define the initial programme and persistence.
- `src/public.js`, `src/layout.js` and `src/labs.js` render the student pages.
- `src/workspace.js` and `src/auth.js` provide editing, validation and access control.
- `public/` contains the painted artwork, animations, interactive labs and local DM Sans and Fraunces fonts. The font licences are in `public/fonts/`.
