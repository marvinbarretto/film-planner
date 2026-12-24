# film-data

Builds the film graph: one SQLite file holding titles, people and the credits that join them, so you can go
from a film to its director to their other films. Data comes from TMDb.

```
watchlist.json ─┐
                ├─→ src/build.ts ─→ out/films.db + out/report.md
TMDb API ───────┘
```

## Run it

Needs Node 22.18 or later, and nothing else at run time: Node runs the TypeScript and has SQLite built in.

```bash
npm ci
```

```bash
TMDB_API_KEY=... npm run build
```

`TMDB_TOKEN` (TMDb's "API Read Access Token") works in place of the key. A full build takes about 20 minutes.
For a quick one of about three minutes, set `MOVIE_PAGES=5 TV_PAGES=2`.

Behind a proxy, such as a Claude cloud session, also set `NODE_USE_ENV_PROXY=1`. There the real token is added
on the way out, so `TMDB_TOKEN` can be any placeholder.

```bash
npm run path -- "Interstellar" "L.A. Confidential"
```

## How it works

1. **Pass 1** takes the most-voted titles on TMDb: 10,000 films and 1,000 series.
2. **Pass 2** adds every watchlist title pass 1 missed, then the other films by the watchlist's directors.
3. **A search index** covers every title and person, ignoring accents, dots and hyphens. To add it to a
   `films.db` that is already built, run `npm run index`.
4. **The report** lists what is missing, which titles are dead ends, and anything on the watchlist to check.

The schema, with the reason for each table, is in `schema.sql`.

## Rules

- **`out/` is never committed.** It is rebuilt from scratch each time. TMDb allows its data to be kept for six
  months at most, and a full rebuild means nothing in the file can be older than the build.
- **Nothing personal goes in the graph or in `watchlist.json`.** This repository is public. Who suggested a film,
  and any notes, stay in the Google Sheet.
- **Titles are matched once.** `watchlist.json` pins each one to a TMDb id. A title with `"id": null` is looked up
  by name and year; if nothing fits, the report says so and nothing is guessed.
- **Whatever shows this data must credit TMDb, and JustWatch for where to watch.**

## Limits

- `watchlist.json` was made from the Google Sheet once. New rows in the sheet do not reach it yet.
- Where to watch is UK only.
- Crew is limited to the main roles (see `ROLE_BY_JOB` in `src/parse.ts`), and series keep their top 50 cast.
- Nothing runs this on a schedule yet. `film-web/` reads the result; the live website still uses the old `films.json`.
