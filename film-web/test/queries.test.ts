import assert from "node:assert/strict";
import { test } from "node:test";
// The graph's own code builds the test data, so a schema change over there breaks a test here.
import { createDb, titleSaver } from "../../film-data/src/db.ts";
import { parseTitle } from "../../film-data/src/parse.ts";
import { addSearch } from "../../film-data/src/search.ts";
import { film, person } from "../../film-data/test/fixtures.ts";
import { personById, search, titleById, watchlist } from "../src/lib/queries.ts";

const nolan = person(1, "Christopher Nolan");
const pearce = person(2, "Guy Pearce");
const services = (...names: string[]) => names.map((provider_name) => ({ provider_name }));

const db = createDb(":memory:");
const save = titleSaver(db);
save(parseTitle("movie", film(1, "The Prestige", { crew: [{ ...nolan, job: "Producer" }, { ...nolan, job: "Director" }] })));
save(parseTitle("movie", film(2, "Memento", {
  crew: [{ ...nolan, job: "Director" }],
  cast: [{ ...pearce, order: 0, character: "Leonard" }, { ...person(3, "One Timer"), order: 1, character: "Clerk" }],
}, {
  "watch/providers": { results: { GB: {
    flatrate: services("Netflix", "Netflix Standard with Ads", "Paramount+ Amazon Channel"), rent: services("Sky Store"),
  } } },
})));
save(parseTitle("movie", film(3, "Making Memento", {
  cast: [{ ...nolan, order: 0, character: "Self" }, { ...pearce, order: 1, character: "Self - Actor" }],
})));
db.exec("INSERT INTO watchlist (title_id) VALUES ('movie/1'), ('movie/2')");
addSearch(db);

test("a title counts where each name leads, and lists each service once", () => {
  const memento = titleById(db, "movie/2")!;
  assert.deepEqual(memento.crew.map((c) => [c.name, c.role, c.others]), [["Christopher Nolan", "director", 2]]);
  assert.deepEqual(memento.cast.map((c) => [c.name, c.others]), [["Guy Pearce", 1], ["One Timer", 0]]);
  assert.deepEqual(memento.offers, [
    { kind: "subscription", services: ["Netflix", "Paramount+ Amazon Channel"] },
    { kind: "rent", services: ["Sky Store"] },
  ]);
  assert.equal(memento.onList, true);
  assert.equal(titleById(db, "movie/999"), null);
});

test("a person's titles appear once each, with appearances as themselves last", () => {
  const groups = personById(db, 1)!.groups.map((g) => [g.role, g.titles.map((t) => t.name).sort()]);
  assert.deepEqual(groups, [["director", ["Memento", "The Prestige"]], ["self", ["Making Memento"]]]);
  assert.equal(personById(db, 999), null);
});

test("search finds titles and people, puts an exact name first, and survives punctuation", () => {
  assert.deepEqual(search(db, "memento").titles.map((t) => t.name), ["Memento", "Making Memento"]);
  assert.deepEqual(search(db, "nol").people.map((p) => p.name), ["Christopher Nolan"]);
  assert.deepEqual(search(db, `"'*()-`), { titles: [], people: [] });
  assert.equal(search(db, `mem"ento OR *`).titles.length, 0);
});

test("the list ignores a leading The", () => {
  assert.deepEqual(watchlist(db).map((t) => t.name), ["Memento", "The Prestige"]);
});
