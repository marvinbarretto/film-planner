import type { DatabaseSync } from "node:sqlite";

export type Role =
  | "director" | "creator" | "writer" | "author" | "actor"
  | "cinematographer" | "composer" | "editor" | "designer" | "producer";
export type OfferKind = "subscription" | "free" | "ads" | "rent" | "buy";

export interface TitleCard {
  id: string; // also its address here: "movie/157336"
  name: string;
  year: number | null;
  poster: string | null;
  onList: boolean;
}

export interface Credit {
  personId: number;
  name: string;
  role: Role;
  character: string | null;
  /** How many other titles here this person worked on. At 0, tapping the name would lead nowhere. */
  others: number;
}

export interface TitleDetail extends TitleCard {
  kind: "movie" | "tv";
  originalName: string | null;
  runtime: number | null;
  overview: string | null;
  rating: number | null;
  trailer: string | null;
  genres: string[];
  crew: Credit[];
  cast: Credit[];
  offers: { kind: OfferKind; services: string[] }[];
}

export interface PersonDetail {
  id: number;
  name: string;
  photo: string | null;
  groups: { role: Role | "self"; titles: (TitleCard & { character: string | null })[] }[];
}

export interface SearchResults {
  titles: TitleCard[];
  people: { id: number; name: string; photo: string | null; knownFor: string | null }[];
}

const CARD = `t.id, t.name, t.year, t.poster_path AS poster,
  EXISTS (SELECT 1 FROM watchlist w WHERE w.title_id = t.id) AS onList`;

const all = <T>(db: DatabaseSync, sql: string, ...values: (string | number)[]) =>
  db.prepare(sql).all(...values).map((row) => ({ ...row })) as T[];

/** SQLite has no true or false, only 1 and 0. */
const card = <T extends TitleCard>(row: T): T => ({ ...row, onList: Boolean(row.onList) });

export function watchlist(db: DatabaseSync): TitleCard[] {
  const sortName = (title: TitleCard) => title.name.replace(/^(the|an?) /i, "");
  return all<TitleCard>(db, `SELECT ${CARD} FROM titles t JOIN watchlist l ON l.title_id = t.id`)
    .map(card)
    .sort((a, b) => sortName(a).localeCompare(sortName(b), "en", { numeric: true }));
}

export function titleById(db: DatabaseSync, id: string): TitleDetail | null {
  const [row] = all<TitleDetail>(db, `
    SELECT ${CARD}, t.kind, t.original_name AS originalName, t.runtime, t.overview, t.rating, t.trailer_key AS trailer
    FROM titles t WHERE t.id = ?`, id);
  if (!row) return null;

  const credits = all<Credit>(db, `
    SELECT p.id AS personId, p.name, c.role, c.character,
      (SELECT count(DISTINCT o.title_id) - 1 FROM credits o WHERE o.person_id = p.id) AS others
    FROM credits c JOIN people p ON p.id = c.person_id
    WHERE c.title_id = ?
    -- Cast in billing order. Crew by who does that job most, so an actor who directed one episode comes last.
    ORDER BY c.billing, (SELECT count(*) FROM credits o WHERE o.person_id = p.id AND o.role = c.role) DESC`, id);
  const offers = all<{ kind: OfferKind; service: string }>(db,
    "SELECT kind, service FROM availability WHERE title_id = ? ORDER BY service", id);

  return {
    ...card(row),
    genres: all<{ genre: string }>(db, "SELECT genre FROM title_genres WHERE title_id = ?", id).map((g) => g.genre),
    crew: credits.filter((credit) => credit.role !== "actor"),
    cast: credits.filter((credit) => credit.role === "actor"),
    offers: (["subscription", "free", "ads", "rent", "buy"] as const)
      .map((kind) => ({ kind, services: withoutVariants(offers.filter((o) => o.kind === kind).map((o) => o.service)) }))
      .filter((offer) => offer.services.length > 0),
  };
}

/** Lists "Netflix" once, without "Netflix Standard with Ads" after it. A variant on its own stays. */
function withoutVariants(services: string[]): string[] {
  return services.filter((name) => !services.some((other) => name.startsWith(`${other} `)));
}

// Someone who both directed and produced a film is listed under the first of these.
const ROLE_ORDER: Role[] = [
  "director", "creator", "writer", "author", "actor", "cinematographer", "composer", "editor", "designer", "producer",
];

export function personById(db: DatabaseSync, id: number): PersonDetail | null {
  const [person] = all<Omit<PersonDetail, "groups">>(db, "SELECT id, name, photo_path AS photo FROM people WHERE id = ?", id);
  if (!person) return null;

  const rows = all<TitleCard & { role: Role; character: string | null }>(db, `
    SELECT ${CARD}, c.role, c.character FROM credits c JOIN titles t ON t.id = c.title_id
    WHERE c.person_id = ? ORDER BY t.release_date DESC`, id);
  rows.sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));

  const seen = new Set<string>();
  const groups = new Map<Role | "self", PersonDetail["groups"][number]["titles"]>();
  for (const { role, character, ...title } of rows) {
    if (seen.has(title.id)) continue;
    seen.add(title.id);
    const group = role === "actor" && /^(self|himself|herself|themselves)\b/i.test(character ?? "") ? "self" : role;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push({ ...card(title), character });
  }
  return {
    ...person,
    groups: [...groups]
      .map(([role, titles]) => ({ role, titles }))
      .sort((a, b) => Number(a.role === "self") - Number(b.role === "self") || b.titles.length - a.titles.length),
  };
}

/** "la conf" becomes "la"* "conf"*, which SQLite reads as: a word starting la, and a word starting conf. */
function toMatch(text: string): string {
  return (text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).map((word) => `"${word}"*`).join(" ");
}

export function search(db: DatabaseSync, text: string): SearchResults {
  const match = toMatch(text);
  if (!match) return { titles: [], people: [] };
  return {
    titles: all<TitleCard>(db, `
      SELECT ${CARD} FROM title_search s JOIN titles t ON t.id = s.title_id
      WHERE title_search MATCH ? ORDER BY lower(t.name) = lower(?) DESC, t.votes DESC LIMIT 24`, match, text.trim()).map(card),
    people: all(db, `
      SELECT p.id, p.name, p.photo_path AS photo,
        (SELECT t.name FROM credits c JOIN titles t ON t.id = c.title_id
          WHERE c.person_id = p.id AND (c.billing IS NULL OR c.billing < 5) ORDER BY t.votes DESC LIMIT 1) AS knownFor
      FROM (SELECT person_id FROM person_search WHERE person_search MATCH ? ORDER BY weight DESC LIMIT 8) s
      JOIN people p ON p.id = s.person_id`, match),
  };
}

export function builtAt(db: DatabaseSync): string {
  return all<{ value: string }>(db, "SELECT value FROM meta WHERE key = 'built_at'")[0]?.value ?? "";
}
