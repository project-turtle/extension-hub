# Extension Hub

An index of [Turtle Shell](https://github.com/project-turtle/turtle-shell) extensions: browse,
search and submit. The site hosts **no packages or images**. Turtle Shell installs and updates
extensions straight from GitHub Releases (`turtle-ext install github:owner/repo`), so a listing
is a cache of its repository:

- the latest release's `.turtle-ext` is downloaded once and checked with the shell's own rules
  (`src/lib/server/package.ts` ports `inspectZip()` / `findRoot()` / `manifest.validate()`);
- the icon, screenshots and README images load from `raw.githubusercontent.com` at the
  release's commit, so authors change them by publishing a release;
- new extensions wait in a hidden moderation queue; later releases are indexed on their own
  (a moderator can hold updates for one extension).

Stack: Bun, SvelteKit 3, shadcn-svelte, Drizzle on libSQL (a local file or Turso), Better Auth
(GitHub only), Vercel by default with a Node/Bun build for self-hosting.

## Develop

```sh
bun install
cp .env.example .env     # fill in the GitHub OAuth app, BETTER_AUTH_SECRET, MODERATORS
bun run db:migrate       # creates local.db
bun run dev
```

GitHub OAuth app: <https://github.com/settings/developers> → New OAuth App, callback URL
`http://localhost:5173/api/auth/callback/github`. Add a `GITHUB_TOKEN` (a fine-grained PAT with
no permissions) or GitHub allows only 60 API requests an hour.

```sh
bun run check        # types
bun run lint
bun run test         # unit tests; LIVE=1 bun run test also talks to GitHub
```

Schema changes: edit `src/lib/server/db/schema.ts`, then `bun run db:generate` and commit the
new file in `drizzle/`. `bun run auth:schema` regenerates Better Auth's tables.

## Deploy on Vercel + Turso

1. `turso db create exthub --location <near your Vercel region>`, then
   `turso db show exthub --url` and `turso db tokens create exthub`.
2. Apply migrations: `DATABASE_URL=libsql://… DATABASE_AUTH_TOKEN=… bun run db:migrate`
   (again after every schema change, before deploying).
3. Import the project in Vercel and set the variables from `.env.example`:
   `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `ORIGIN` (`https://your.domain`),
   `BETTER_AUTH_SECRET`, `GITHUB_CLIENT_ID`/`SECRET` (a production OAuth app with callback
   `https://your.domain/api/auth/callback/github`), `GITHUB_TOKEN`, `CRON_SECRET`, `MODERATORS`.
4. `vercel.json` defines a daily Vercel Schedule (`sync`) that calls `/api/cron/sync` at 07:00 UTC.
   Vercel sends `CRON_SECRET` with it. Run it on demand with `vercel schedules invoke sync`.
   Authors can also press **Refresh now**.

## Self-host

```sh
ADAPTER=node bun run build
DATABASE_URL=file:/var/lib/exthub/exthub.db ORIGIN=https://your.domain … bun build/index.js
```

Put it behind Caddy or nginx for HTTPS, back up the database file (e.g. Litestream), and call
the sync from a timer:

```sh
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://your.domain/api/cron/sync
```

## For extension authors

What a repository needs (also on `/submit`):

1. Public, one extension per repository.
2. A published release with a `.turtle-ext` attached (`zip -r ../name.turtle-ext .`).
3. `manifest.json` committed in the repo, with the icon and screenshots next to it.
4. Optional site-only manifest fields (the shell ignores them):
   `"screenshots": ["docs/shot.png"]` and `"categories": ["utilities"]`
   (ids in `src/lib/manifest.ts`: `connectivity`, `sound-display`, `system`, `utilities`, `fun`,
   `other`; the same as Turtle Shell's Controls Palette sections, where the first one puts the
   extension's controls). Icons are `.svg` or `.png`; `*-symbolic.svg` icons are tinted
   for light and dark mode.

The **Install** button on a listing is a `turtle-ext://install?repo=owner/repo` link
(`src/lib/install.ts`). In a Turtle session the shell opens it with `turtle-ext open` and asks
before installing.

## Layout

| Path                           | What                                                        |
| ------------------------------ | ----------------------------------------------------------- |
| `src/lib/manifest.ts`          | Manifest rules (shared with the shell), categories          |
| `src/lib/server/package.ts`    | `.turtle-ext` checks                                        |
| `src/lib/server/github.ts`     | GitHub REST client (ETags, rate limits, capped downloads)   |
| `src/lib/server/indexer.ts`    | Repo → listing; sync                                        |
| `src/lib/server/extensions.ts` | Queries, submission, moderation                             |
| `src/lib/server/markdown.ts`   | README / release notes → sanitized HTML, links to GitHub    |
| `src/routes/`                  | Pages, `/api/v1/extensions` (public JSON), `/api/cron/sync` |
