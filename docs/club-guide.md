# PW IOI Business Club · Maintainer guide

[← Back to the club overview](../README.md)

A student-facing programme and a private workspace for the Business Club at PW Institute of Innovation. The site uses Node.js, server-rendered HTML, browser JavaScript and SQLite. All artwork, scripts and fonts are local. The production function uses the Vercel Blob SDK for private storage.

## 2026–27 edition

Run the project with Node 24. From the project root, run `npm ci`, `npm test`, `npm run build` and `npm start`. Open http://127.0.0.1:3000. To use the local president panel, stop the server, run `npm run member -- add president` and restart. This has no effect on production.

### Publish club content

- In **Events**, confirm the schedule in India Standard Time and add the venue. A planned, undated event accepts expressions of interest. Once dated, registration opens until the start time. Contact interested students from **Members & attendance** so they can confirm through their dashboards. No automatic mail is sent. Undated practice activities stay separate.
- **Members & attendance** shows applications, event rosters and CSV downloads. Verify the student before approval. Use the event selector to mark attendance or undo a check-in. Removing a student also removes their progress and bookings.
- In **Community**, choose a team member, achievement or campus photo. Add the approved name and role or caption. Check permission to publish or keep it as a draft. Photos use browser WebP encoding, with a total compressed gallery limit of about 2.25 MB. Photos only appear on the site when approved. Replace the background film separately as described below.
- In **Student work**, publish an approved HTTPS link, month and short summary. The same record appears on Recaps and in the filterable project portfolio.
- Applicants and event guests receive a private dashboard key. Save it privately and log out on shared devices. The cookie lasts 30 days. The key remains valid until the student record is deleted. There is no email verification or automatic key recovery. A student who loses all access should contact the president for identity verification. Deleting and reapplying also loses that student's progress. Membership is separate from president access. Progress is self-reported and does not update the public roadmap.
- Production participation data uses a separate private Blob at `pw-ioi/participation-v1.json`. The initial limit is 2,000 student records. Keep exports private. Local SQLite schema additions run at startup. Back up local files and private production storage before deploying. The existing club snapshot accepts older records without highlights. Preview deployments do not accept writes.

## Vercel deployment

[Open the production site](https://businessclub-one.vercel.app). The connected Vercel project builds the `main` branch. The build command is `npm run build`. Only `public/` is served as static content. Rewrites send the student pages and club workspace to `api/index.js` on Node.js 24.

### President sign-in

The [admin panel](https://businessclub-one.vercel.app/club) accepts the configured president’s username and password directly. Both are case-sensitive in production. President access has no setup code or browser-based registration. Credentials from older storage snapshots are ignored.

To change the password or hand the club over, use a fresh local database on a trusted machine. Run `npm ci`, then `npm run member -- add president` with your chosen username. Run `node tools/member.js export` to generate a JSON object of usernames and salted scrypt hashes. Keep it private.

Set the production-only sensitive variable `CLUB_MEMBERS` to that JSON object in **Vercel → Settings → Environment Variables**, then redeploy. Keep only the president’s account. If a legacy installation has multiple accounts, `CLUB_PRESIDENT` must name exactly one authorised login. The app checks this on existing sessions too. Retire outdated deployments during account changes. An empty object disables sign-in.

The private production Blob store is connected using Vercel's default storage variables. A request loads a snapshot into an isolated SQLite database. Each write checks the last ETag before saving. Two simultaneous updates can trigger a conflict, which requires reloading the form. Preview deployments use the initial plan and cannot edit production through the app. Local database edits do not automatically transfer to Vercel.

## Contact and student privacy

Students can [connect with the president](https://businessclub-one.vercel.app/#connect) without an account. The form requests a name, email, topic, message and optional course and year. Submissions go directly to **Admin panel → Inbox**. The president can open a reply in their email app, mark a message handled, reopen it, or permanently delete it. Email delivery is manual. **Download CSV** exports the inbox for import into a private Google Sheet. There is no automatic Google sync.

Production stores these messages separately in the private `pw-ioi/inbox-v1.json` blob. The public timetable never includes these records. Previews cannot submit. On a single server, messages live in the local SQLite database. Treat the database, storage access, backups and exported files as private student data. Remove messages and copies when no longer needed.

The small-club inbox holds up to 1,000 messages. Delete resolved messages to make space. Within ten minutes, the form deduplicates identical notes and accepts up to three messages per email address and sixty overall. If delivery fails, the enhanced form retains the text for a retry. The app does not verify ownership of email addresses.

## Run locally

Install Node.js 24 LTS (24.2 or later). From the project directory, run

```sh
npm ci
npm run member -- add president
npm start
```

Choose a private password of at least 12 characters when prompted. The server also runs with no accounts configured. No member, shared password or public sign-up is included.

- Open [the student site](http://127.0.0.1:3000/) to see the public pages.
- Open [the club workspace](http://127.0.0.1:3000/club) to sign in. Only the president can open the admin tools. The link is in the public footer.
- For development, run `npm run dev`. Restart the server after changes to assets in `public/`.

## Publish the club programme

The first run creates the 12-month plan and six proposed activities. The four flagships are Finance 101, Market Masters, Zero to Founder and Campus Startup Expo. The two additional activities are Trading floor and Zero to Hero. No dates, member profiles, finished work or attendance figures are assumed. Review the proposed activities before launch. Save any unapproved activity as a draft.

1. **Events** — use **+ New event** to create an event, select a month, artwork and optional practice activity. Enter the schedule in India Standard Time. A draft stays in the workspace. Publish it as upcoming to make it visible to students.
2. **After the event** — change the status to Completed, add a recap and optional topics, and choose whether to mark that month complete. Publish once to update the event and the roadmap together. Event status is explicit. A date passing never fabricates a recap.
3. **Roadmap** — maintain the focus, output and progress for each month. The counter tracks completed months independently from the event count.
4. **Student work** — add an approved HTTPS link, summary and month. Published work appears in Recaps. Obtain consent for any material featuring students. Confirm the destination is publicly shareable.
5. **Review and Playbook** — keep monthly observations, procedures and handover notes private to the president. Keep credentials and sensitive financial records out of shared notes.

If two tabs edit the same entry, the second save prompts a reload. In Events, select **Delete** next to an event, review the title, then **Delete permanently** to remove the event and its recap. To hide it temporarily, use Draft. Published changes appear on the next page request.

The homepage introduces five tracks. Business has a coffee stall pricing case and Marketing has a campaign poster builder. Startups follows an idea through five stages. Finance has a budget worksheet. Trading has 25 fictional sessions and a paper trade exercise. Each activity connects to the roadmap, the public event list and the next track. The practice activities run in the browser and retain no student data. The club welcome plays once per tab and skips on a key, tap or reduced-motion preference.

The Events page puts undated Trading floor simulations and Zero to Hero startup programmes in Practice activities. Assigning a date moves them into the calendar. The home page shows up to four upcoming calendar entries, prioritising scheduled dates. The club workspace can attach any of the five activities to an event.

## Homepage video and animation

The homepage plays a locally hosted, silent, 16-second MP4 montage after the welcome. It pauses when off screen or in a background tab. Visitors can pause and resume manually. Reduced motion or a browser data-saving preference starts the video paused. A local poster works without JavaScript. The page uses natural scrolling to animate the title, illustration and colour fills.

The montage and poster use illustrative stock footage under the [Pexels licence](https://www.pexels.com/license/). The people shown do not represent actual club members. Sources include Yan Krukau’s [library](https://www.pexels.com/video/8199398/), [discussion](https://www.pexels.com/video/8196807/) and [class project](https://www.pexels.com/video/8198508/) clips, and Diva Plavalaguna’s [group cheer](https://www.pexels.com/video/6193681/).

To use club footage, replace `public/media/campus.mp4` and `public/media/campus.webp`. Four equal scenes drive the captions in `public/film.js`. Keep the video silent and obtain permission from all participants.

## Local account management

Use the same database path as the server. One account is treated as the president. With multiple accounts, set `CLUB_PRESIDENT` to select the one allowed to sign in. Only a server operator can issue, reset or revoke accounts.

```sh
npm run member -- list
npm run member -- add next-president
npm run member -- reset next-president
npm run member -- remove next-president
```

Resetting or removing an account invalidates its sessions. Sessions expire after eight hours. Passwords are salted and hashed using scrypt. The database also contains private notes and student messages. Keep it outside public assets and Git.

## Build and test

```sh
npm ci
npm test
npm run build
```

Tests use isolated databases and a local HTTP server. The build checks script syntax, required artwork, fonts and route rendering, then copies the runtime into `dist/`. Run `node dist/src/server.js` from the repository root to use the same local database as `npm start`. Build outputs are disposable. Keep persistent storage outside `dist/`.

## Alternative single-server hosting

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
- `src/public.js`, `src/welcome.js`, `src/layout.js`, `src/tracks.js` and `src/labs.js` render the student pages.
- `src/workspace.js`, `src/inbox.js` and `src/auth.js` provide editing, validation and access control.
- `public/` contains the painted artwork, animations, interactive labs and local DM Sans and Fraunces fonts. The font licences are in `public/fonts/`.
