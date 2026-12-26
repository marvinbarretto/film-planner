# film-web

The film graph as a website: search for a title, open it, tap anyone in the credits, tap another of their titles.

## Run it

Needs Node 24, and the film graph at `../film-data/out/films.db`. Build that with
[film-data](../film-data/README.md), or copy in one you already have. To keep it elsewhere, set `FILMS_DB`.

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:3000. After replacing `films.db`, restart the server: it keeps the old file open.

`npm run dev` checks and compiles as it goes, so it is slower. `npm run build` then `npm start` shows the real speed.

## Put it on Vercel

`films.db` ships inside the site, since nothing writes to it. It isn't in git, so a deploy from a GitHub push would have
no data: build here and upload the result. Leave the Vercel project unconnected to GitHub.

```bash
mkdir -p data && cp ../film-data/out/films.db data/
rm -f .env.local
npx vercel@latest build && npx vercel@latest deploy --prebuilt --target=preview
```

- **`FILMS_DB` is set to `data/films.db`** in the Vercel project, for preview and production.
- **`.env.local` goes first** because the Vercel CLI writes a login token there, and the build would ship it.
- **Every address needs a Vercel login for now.** To open the site to everyone, change Deployment Protection in the
  project settings to Standard, then deploy with `--prod`.

## Where things are, next to Angular

| Here | What it does | In Angular |
|---|---|---|
| `src/app/layout.tsx` | Header and footer around every page | `AppComponent` with a `<router-outlet>` |
| `src/app/person/[id]/page.tsx` | The page at `/person/525`; the folder is the route | A route `person/:id` and its component |
| `src/app/[kind]/[id]/page.tsx` | The page at `/movie/157336` or `/tv/1438` | A route `:kind/:id` |
| `src/lib/data.ts` | What pages call to get data | A service, but imported, not injected |
| `src/lib/queries.ts` | The SQL | What the API behind that service would do |
| `src/components/search-box.tsx` | The only component here that runs in the browser | Any component; `debounceTime` is a `setTimeout` |

The big difference is that **components run on the server unless a file says `"use client"`**. A page can be `async` and
read the database directly, so there is no API, no `HttpClient` and no `subscribe`. The browser gets finished HTML.
Only the search box needs the browser, because it reacts to typing.

## Choices worth knowing

- **Pages wait for their data** (`instant = false`) instead of showing a loading message. A query takes a few
  milliseconds, and React keeps a loading message up for at least 300. If this moves to a slow database, change it back.
- **`await io()` before every query.** Without it, Next.js runs the query during the build and never again.
- **Posters come straight from TMDb** in the size needed, through `src/lib/tmdb-image.ts`.
- **A name is a link only if it leads somewhere**, meaning the person worked on another title here.

Check a change with `npm run typecheck`, `npm run lint` and `npm test`.

Before this goes public, TMDb also asks for its logo in the credits. The footer has the wording but not the logo.
