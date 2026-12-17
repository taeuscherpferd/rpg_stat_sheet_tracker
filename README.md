# RLRPG Skill Sheet

RLRPG turns real-world practice into a personal RPG skill ledger. It tracks levels, linked-skill XP, manual activity, Focused Practice sessions, and automation events in a local SQLite database. Manual and automation entries default to a configurable maximum of 2,000 XP per entry. Awarded XP animates into each affected skill bar at a deliberate pace, including linked awards and progress across multiple levels, while each affected skill receives one confetti celebration comparing its former and final level. Focused Practice uses a repeating, configurable Pomodoro countdown with a circular remaining-time indicator and a chime at each completed interval, pauses while a completed session is being logged, resumes if logging is canceled, allows either an entire inaccurate session or individual completed intervals to be discarded from the completion menu, remembers each user's last practiced skill in local storage, and presents earned XP in a dismissible skill-card overlay without leaving the Focus page. Skills support tags, optional emojis, and an individually customizable color shared by the header and XP bar. Skill selectors display names before emojis so browser type-to-search works by skill name. The main skill sheet can be filtered by skill name, code, or tag and sorted by name or level.

The Character page lets each signed-in user create a character by choosing a name, gender, and class. The class defaults to Adventurer with no placeholder option. Woman and man choices map to Mira and Rowan respectively; Rowan wears a green T-shirt and brown shorts. The portrait updates to reflect gender and class. Adventurers carry a sword, Warriors a battle axe, Rangers a bow, Mages a staff, and Rogues daggers. Use Change character to edit the description (up to 1,000 characters), then Save changes. Descriptions support line breaks and can be cleared. Character details, including the description, are saved per account in that browser. Existing characters retain their default description until edited. The latest supplied transparent sheet contains six complete poses. The idle uses the first pose with a continuous 1.8-second breathing motion, easing between 100% and 97.5% height around the foot baseline. This keeps the feet and horizontal position fixed and avoids jumps between separate drawings. Reduced-motion preferences disable the animation. The atlas frames share a ground line and align the green-shirt torso. To rebuild the transparent sprite atlas from `frontend/src/assets/characters/character-sprite-source.png` on Windows, run `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/prepare-character-sprites.ps1`. Frames use 160 × 208 cells with a shared foot baseline and horizontal torso center.

Character portraits include six backgrounds: Greenwood Forest (0 XP), Mountain Pass (5,000 XP), Moonlit Lake (15,000 XP), Desert Ruins (30,000 XP), Coastal Cliffs (60,000 XP), and Starlit Sky (100,000 XP). Background and title controls appear only while creating or changing a character. The editor fields are ordered Character title, Name, Gender, and Class; background preview choices appear above the character portrait. Choose any available background directly from the six labeled preview tiles. Backgrounds unlock using the sum of total XP across all skills, including archived skills. Locked tiles show their requirement and progress and cannot be selected. If XP is corrected below the selected background requirement, the portrait falls back to Greenwood Forest. Character title replaces the old fixed company label: The default title is blank (No title), and each earned achievement on Skills unlocks its name as a title. Unfinished achievements appear as locked options; renamed achievements update the displayed title, and removed or revoked achievements clear the displayed title. Save changes/Create character commits appearance choices along with other character details; Keep current character discards all draft changes. The normal character page displays the saved background and title without editing controls. Preferences are stored per account in the same browser.

## Setup

Requirements: Node.js 24+ and pnpm 11+.

```bash
pnpm install
pnpm dev
```

The React client runs at `http://localhost:5173` and proxies API requests to Express at `http://localhost:3000`. Register from the first screen; the browser remembers the resulting 30-day session locally.

For a production build:

```bash
pnpm smoke
pnpm --filter @rlrpg/backend start
```

The smoke command builds every workspace package, starts the compiled backend
against a temporary database, and verifies its health endpoint. Express serves
`frontend/dist` in production. Set `PORT` to change the HTTP port and
`DATABASE_PATH` to choose the SQLite file location. The backend uses Node 24's
built-in `node:sqlite` module, so no native database package or separate SQLite
installation is required.

## Progressive Web App

The production frontend is an installable PWA. Its service worker precaches the
application shell, fonts, icons, and visual assets, but deliberately excludes all
`/api` routes. Installation and service workers require a trusted HTTPS origin
outside local development; `localhost` is the only HTTP exception.

After one successful authenticated load, the frontend saves a versioned snapshot
of the user profile, skills, activities, achievements, XP history, and Focused Practice settings in
IndexedDB. If the server cannot be reached later, the app opens that snapshot in
read-only mode and shows when it was last synchronized. API key metadata is not
saved offline. Write controls and exports remain unavailable until connectivity
returns, at which point the app refreshes the snapshot automatically. Logging out
or receiving a confirmed authentication rejection clears both the browser session
and the offline snapshot.

To test the service worker locally, create a production build and serve the full
application through Express rather than Vite's development server:

```bash
pnpm build
pnpm --filter @rlrpg/backend start
```

Open `http://localhost:3000`, complete one online sign-in, and then use the
browser's Application and Network developer tools to inspect installation,
service-worker updates, storage, and offline startup.

## Commands

- `pnpm test`: run frontend and backend tests.
- `pnpm lint`: run ESLint and TypeScript checks.
- `pnpm build`: type-check and build all packages.
- `pnpm smoke`: build and verify the compiled production server.
- `pnpm format:check`: verify Prettier formatting.

## Homelab Deployment

The homelab pipeline deploys a pushed `main` commit over SSH. The target fetches
and builds the commit, then PM2 runs one Express process that serves both the API
and frontend. Releases are immutable; the SQLite database and backups live in a
separate shared directory.

The target container requires:

- Node.js 24 or newer, pnpm 11 or newer, Git, curl, `flock`, and PM2.
- SSH access from the development machine.
- Read access to this GitHub repository. Configure a read-only GitHub deploy key
  on the container when the repository is private.
- A writable application root, `/srv/rlrpg` by default.

Node may be installed with NVM. The remote deployment explicitly loads
`$HOME/.nvm/nvm.sh` and selects Node 24 when Node, pnpm, or PM2 is unavailable
in the non-interactive SSH environment. Because NVM global packages are scoped
to a Node installation, prepare the deployment user with:

```bash
nvm install 24
nvm alias default 24
npm install --global pnpm@11 pm2
```

Copy the deployment configuration and update the SSH host, application path,
port, and repository URL:

```bash
cp .env.deploy.example .env.deploy
pnpm deploy:homelab:check
```

The SSH host can be an alias from `~/.ssh/config`. The deployment configuration
is intentionally ignored by Git. Do not put a private SSH key or other secrets
in that file.

Deploy the current commit with:

```bash
pnpm deploy:homelab
```

Deployment requires a clean working tree and requires local `HEAD` to match the
pushed `origin/main`. Before connecting, it runs the full test, lint, and format
checks. The target builds a new release while the current release remains live,
then briefly stops PM2 to create a verified database snapshot and activate the
release. `/api/health` must report the expected commit within 30 seconds or the
previous release and database are restored automatically.

After the first successful deployment, install the nightly database backup:

```bash
pnpm deploy:homelab:setup
```

Setup installs a systemd timer when systemd and passwordless administrative
access are available. Otherwise it installs a user crontab entry. Backups run at
03:00, use SQLite's online backup API, pass an integrity check before completion,
and are retained for 14 days. Pre-deployment snapshots retain the latest ten;
the latest three application releases are retained.

The default layout on the container is:

```text
/srv/rlrpg/
  current -> releases/<timestamp>-<commit>
  releases/
  repository.git/
  shared/
    rlrpg.db
    backups/deploy/
    backups/scheduled/
```

PM2 is saved after each successful deployment. Run `pm2 startup` once under the
deployment user, following the command PM2 prints, so the saved process list is
restored after a container reboot. Useful diagnostics are:

```bash
pm2 status
pm2 logs rlrpg
curl http://127.0.0.1:3000/api/health
systemctl status rlrpg-backup.timer  # when systemd was selected
crontab -l                           # when cron was selected
```

For a manual data restore, stop `rlrpg`, copy a verified `.db` snapshot over
`shared/rlrpg.db`, remove any adjacent `rlrpg.db-wal` and `rlrpg.db-shm` files,
and start the process again. Keep the process stopped for the entire restore.
Normal failed deployments perform this sequence automatically.

The application listens directly on the configured private container port. Use
the Proxmox or container firewall to restrict it to trusted LAN and VPN subnets.
This deployment does not configure public ingress, DNS, a reverse proxy, or TLS.
Place a TLS-terminating reverse proxy such as Caddy, Traefik, or Nginx in front of
the application before installing the PWA from another device.

## Automation API

Under Settings → Automation, choose **Writer** to create a key that can create skills, manage activity cards, and award XP. Existing writer keys also have these permissions. The key is displayed once and stored only as a hash. Interactive documentation is available at `/api/docs`; the OpenAPI document is `/api/openapi.json`.

Discover a skill:

```bash
curl -H "Authorization: Bearer $RLRPG_API_KEY" \
  "http://localhost:3000/api/v1/automation/skills?q=korean"
```

Create a fully configured skill with a writer key:

```bash
curl -X POST "http://localhost:3000/api/v1/automation/skills" \
  -H "Authorization: Bearer $RLRPG_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"Korean","code":"KOR","emoji":"🇰🇷","tags":["language"],"headerColor":"#334b3f","startingLevel":5,"links":[{"targetSkillId":"REPLACE_WITH_EXISTING_SKILL_UUID","percentage":20}]}'
```

The `createSkill` operation accepts every setting from the skill creation dialog:

| Field           | Rules / default                                                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`          | Required; 1–80 UTF-16 code units after trimming                                                                                                 |
| `code`          | Required; exactly three uppercase letters or digits; unique per user, including archived skills                                                 |
| `emoji`         | Optional; null by default, up to 16 UTF-16 code units after trimming                                                                            |
| `tags`          | Up to eight tags, each 1–24 UTF-16 code units after trimming; unique ignoring case; defaults to `[]`                                            |
| `headerColor`   | Six-digit hex color for both header and XP bar; defaults to `#334b3f`                                                                           |
| `startingLevel` | Integer from 1 to 9999; defaults to 1; initializes XP without history entries or linked awards                                                  |
| `links`         | Up to three distinct active skills owned by this user, each with a `targetSkillId` UUID and integer `percentage` from 1 to 30; defaults to `[]` |

Use `listSkills` to resolve link target IDs before creating the skill, or omit `links` if none are needed. Success returns HTTP 201 with the skill's ID, saved configuration, and current progression. Reader keys receive 403; invalid settings receive 400, missing or foreign link targets receive 404, and duplicate codes or archived link targets receive 409. Skill creation does not use `Idempotency-Key`: a repeated code returns 409 without creating another skill. After an uncertain response, query by code to check whether creation succeeded.

Award XP safely from a retryable script:

```bash
curl -X POST "http://localhost:3000/api/v1/automation/xp-entries" \
  -H "Authorization: Bearer $RLRPG_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: anki-korean-2026-07-15" \
  -d '{"skillCode":"KOR","xp":50,"activity":"Anki deck completion"}'
```

For direct XP, an assistant should call `listSkills` first, select the stable skill UUID or unique three-character code, and then call `addXp`. Reusing an idempotency key with the same payload returns the original entry; changing the payload returns HTTP 409.

### Manage and log activities from an agent

Reader and writer keys can call `GET /api/v1/automation/activities` (`listActivities`). The response is an array of cards for active skills, in saved order within each skill. Each card has an `id` (ULID), `skillId`, `name`, and `xp`. Match `skillId` against `listSkills` to distinguish cards with similar names.

```bash
curl -H "Authorization: Bearer $RLRPG_API_KEY" \
  "http://localhost:3000/api/v1/automation/activities"
```

Writer keys can create, edit, and remove cards. The paths below are relative to `/api/v1/automation`. Managing a card preserves past completions and awards no XP.

| Method and path                   | Operation        | Request and result                                                                                    |
| --------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------- |
| `POST /activities`                | `createActivity` | Supply `name`, `xp`, and exactly one of `skillCode` or `skillId`. Returns the new card with HTTP 201. |
| `PUT /activities/{activityId}`    | `updateActivity` | Supply both `name` and `xp`. Returns the updated card with HTTP 200. Skill, ID, and order stay fixed. |
| `DELETE /activities/{activityId}` | `deleteActivity` | Removes the card and returns HTTP 204.                                                                |

For example, create a Korean study card with the following request.

```bash
curl -X POST "http://localhost:3000/api/v1/automation/activities" \
  -H "Authorization: Bearer $RLRPG_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"skillCode":"KOR","name":"Complete daily Anki reviews","xp":50}'
```

Names must contain 1–80 characters after trimming. XP must be a positive integer within the account limit. Each successful creation appends a new card. Creation does not use `Idempotency-Key`, so check `listActivities` before retrying an uncertain creation. Reader keys receive HTTP 403 for writes, missing or foreign records return 404, and archived skills return 409.

With a writer key, set `ACTIVITY_ID` to the selected card's `id` and `EVENT_ID` to a unique identifier for this completion. Call `POST /api/v1/automation/activities/{activityId}/log` (`logActivity`) with no body.

```bash
curl -X POST "http://localhost:3000/api/v1/automation/activities/$ACTIVITY_ID/log" \
  -H "Authorization: Bearer $RLRPG_API_KEY" \
  -H "Idempotency-Key: $EVENT_ID"
```

The server uses the saved name, XP, current skill links, and account date. A successful log returns HTTP 201 with the XP entry, including `source: "activity"`, the card's `activityId`, and the API key name in `origin`. It counts once toward the daily counter and updates XP-based streaks. Read `streakCount` and `bestStreak` through `listSkills` or `getSkill`. Use `queryXpHistory` with `source=activity` for completions.

The optional `Idempotency-Key` header accepts 1–200 characters. Retry the same completion with the same API key and event ID to receive the existing entry (HTTP 200), even after midnight or a card edit. Reusing the event ID for a different card or a direct XP award returns HTTP 409. Removing the XP entry also removes its retry record. Without the header each successful call logs a separate completion.

## Data and Exports

SQLite migrations run automatically at startup. XP totals and levels are derived from the award ledger, while linked awards retain the percentages active when the entry was created. Settings provides separate skills, achievements, and XP-history CSV downloads. Export all three to retain the skill ledger and achievement catalog. The achievements CSV includes earned and unearned achievements, including archived skills, with stable skill IDs, descriptions, emoji or embedded image data, XP rewards, bonus award text, earned dates, and linked XP-entry IDs. Obtained achievement awards also appear in the XP-history CSV. CSV files are portable data exports; the app does not currently import them. For a directly restorable backup, use the SQLite database backup described above, which includes achievements and their linked ledger entries.

The application is designed for trusted self-hosted use. Keep the database file and API keys private and terminate TLS at a reverse proxy when exposing it beyond localhost.

Account usernames can be changed under Settings → Account. Usernames must be between 3 and 40 characters and remain unique regardless of letter casing.

### Skill details and activities

Open a skill to see **Activities**, **Achievements**, and **History**. The plus button on the skill sheet still opens the manual XP form. In Activities, use the empty plus tile to create a card. Select its name, pencil, or daily count to edit it. Drag a card to reorder it, or use **Move earlier** and **Move later** in the editor.

On a card, only **+XP** logs a completion. Each press records the saved name and XP, applies the skill's current links, and counts once for that card on the account's calendar date. Repeated completions are allowed. Renaming, reordering, or removing a card leaves past XP intact. Correct or delete a log in History to change its date or award. Manual entries with the same name do not affect the counter.

The following endpoints require a session bearer token. Paths are relative to `/api/skill-activities`. A card contains `id` (ULID), `skillId`, `name`, and `xp`. Names are trimmed to 1–80 characters and XP must be a positive integer within the account's manual limit.

| Method and path          | Request and result                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `GET /`                  | Lists the account's cards in saved order per skill.                                                                 |
| `POST /:skillId`         | Send `{ "name": "Sketch study", "xp": 50 }` to create a card. Returns 201 and the card.                             |
| `PUT /:skillId/:id`      | Send the same fields to update a card. Returns the saved card.                                                      |
| `PUT /:skillId/order`    | Send `{ "ids": [...] }` with each current card ID exactly once. Returns 204, or 409 for an incomplete or stale set. |
| `DELETE /:skillId/:id`   | Removes a card and retains its ledger entries. Returns 204.                                                         |
| `POST /:skillId/:id/log` | No body required. The server chooses the account date and saved award. Returns 201 and the new XP entry.            |

The existing `GET /api/activities?skillId=...` still provides manual entry suggestions. Session and automation history include `activityId` (null for other sources) and support the new `activity` source. Use `source=activity` to filter automation history to quick logs. Activity cards and their order are included in SQLite backups and version 3 offline snapshots. Older snapshots open with an empty card list until the next sync. Offline access remains read-only.

### Automatic streaks and history

A skill earns one streak day whenever it receives positive XP, including linked awards, manual entries, activities, automation, Focused Practice, and achievements. Starting levels, zero XP, and future dates do not count. A run through yesterday stays current until the account misses a full day. Hover, click, focus, or tap the flame on a skill or in its header to see current and best runs, including zero.

Startup migrates the database in a transaction, preserves existing XP entries and awards, and removes the obsolete streak flag and its triggers. Skill responses include `streakCount` and `bestStreak`. XP entries no longer return or require a `streak` field. The full ledger determines streaks even when history is filtered.

Search History in Settings or on a skill. Use the funnel to apply or clear source filters, inclusive list dates, and the Settings skill filter. The dot indicates active filters. The view button switches between the list and calendar. The calendar retains search and source filters, and the list restores its date range when you switch back. Select the month heading to jump to a month, or use the arrows and **Today**. Open a day and use its arrows to cross month or year boundaries. **Calendar** returns to the month of the displayed date. Skill-specific totals show only that skill's direct and linked XP.

### Achievements and skill history

Create achievements with an emoji or uploaded image, description, XP reward, and optional bonus award text. XP inputs for achievements, logging, and history edits accept whole-number digits only, reject exponent letters and pasted non-digits, and can be cleared while typing. For achievement rewards, enter 0 for no reward or type a new amount before saving. Unearned achievements appear faded. Marking an achievement obtained creates a ledger entry and awards XP using the skill's current links. Undoing it, or deleting that ledger entry, removes all its XP awards and returns the achievement to unearned. Obtained achievements must be undone before their rewards can be edited. Bonus award text describes a reward; it does not add extra XP.

Reader and writer automation keys can query all of their user's history:

```http
GET /api/v1/automation/xp-entries?skillCode=MRK&from=2026-10-05&to=2026-10-05
GET /api/v1/automation/xp-entries?skillCode=TOP&limit=1
GET /api/v1/automation/xp-entries?activity=throwing&limit=1
```

The response includes `entries`, `total`, `totalXp`, `totalMinutes`, `latestPracticeDate`, `timezone`, and pagination fields `limit`, `offset`, and `nextOffset`. Totals cover all matches, including pages not returned. Date bounds are inclusive. With a skill filter, XP includes direct and linked awards to that skill; minutes and latest practice date count entries logged directly for that skill. Achievement rewards are excluded from latest practice date. Results include archived skills. Optional filters: `skillId`, `skillCode`, `from`, `to`, `activity` (case insensitive substring), and `source`. Follow `nextOffset` until null to read all results. `GET /api/v1/automation/xp-entries/:entryId` also reads entries from every source owned by the user. See `/api/docs` for the full API contract.
