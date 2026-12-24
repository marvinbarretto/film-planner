-- The film graph. Titles and people are the nodes; credits are the links between them.
-- It is rebuilt from scratch on every run and never migrated, so nothing in it can be
-- older than the last build (TMDb's terms cap stored data at six months).
-- Nothing personal belongs here: who suggested a film, and any notes, live with the watchlist.

CREATE TABLE titles (
  id            TEXT PRIMARY KEY,           -- TMDb's own path: 'movie/157336', 'tv/1438'
  kind          TEXT NOT NULL CHECK (kind IN ('movie', 'tv')),
  name          TEXT NOT NULL,
  original_name TEXT,
  language      TEXT,
  year          INTEGER,
  release_date  TEXT,
  runtime       INTEGER,                    -- minutes; one episode for tv
  overview      TEXT,
  rating        REAL,
  votes         INTEGER NOT NULL DEFAULT 0,
  poster_path   TEXT,
  backdrop_path TEXT,
  trailer_key   TEXT,                       -- YouTube video id
  imdb_id       TEXT,                       -- these two join to MovieLens and Wikidata
  wikidata_id   TEXT
);

CREATE TABLE people (
  id         INTEGER PRIMARY KEY,           -- TMDb person id
  name       TEXT NOT NULL,
  photo_path TEXT
);

CREATE TABLE credits (
  title_id  TEXT NOT NULL REFERENCES titles (id),
  person_id INTEGER NOT NULL REFERENCES people (id),
  role      TEXT NOT NULL CHECK (role IN ('actor', 'director', 'creator', 'writer', 'author',
              'cinematographer', 'composer', 'editor', 'designer', 'producer')),
  character TEXT,                           -- actors only
  billing   INTEGER,                        -- actors only; 0 is top billing
  PRIMARY KEY (title_id, person_id, role)
) WITHOUT ROWID;

-- The primary key answers "who made this?"; this answers "what else did they make?".
CREATE INDEX credits_by_person ON credits (person_id, role);

CREATE TABLE title_genres (
  title_id TEXT NOT NULL REFERENCES titles (id),
  genre    TEXT NOT NULL,
  PRIMARY KEY (title_id, genre)
) WITHOUT ROWID;

CREATE TABLE keywords (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE title_keywords (
  title_id   TEXT NOT NULL REFERENCES titles (id),
  keyword_id INTEGER NOT NULL REFERENCES keywords (id),
  PRIMARY KEY (title_id, keyword_id)
) WITHOUT ROWID;

CREATE INDEX title_keywords_by_keyword ON title_keywords (keyword_id);

-- Where to watch, UK only. The old app merged these kinds and called them all "free".
CREATE TABLE availability (
  title_id TEXT NOT NULL REFERENCES titles (id),
  service  TEXT NOT NULL,
  kind     TEXT NOT NULL CHECK (kind IN ('subscription', 'free', 'ads', 'rent', 'buy')),
  PRIMARY KEY (title_id, service, kind)
) WITHOUT ROWID;

-- title_search and person_search are added at the end of a build, by src/search.ts.

CREATE TABLE watchlist (
  title_id TEXT PRIMARY KEY REFERENCES titles (id)
) WITHOUT ROWID;

CREATE TABLE meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
) WITHOUT ROWID;
