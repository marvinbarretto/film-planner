import { io } from "next/cache";
import { cache } from "react";
import { openDb } from "./db";
import * as queries from "./queries";

// What the pages call. `io()` matters: SQLite answers at once, so without it Next.js would run these
// queries during `next build` and freeze the answers into the page. `cache` means a page and its
// metadata can both ask for the same film and share one answer.

export const getWatchlist = cache(async () => {
  await io();
  return queries.watchlist(openDb());
});

export const getTitle = cache(async (id: string) => {
  await io();
  return queries.titleById(openDb(), id);
});

export const getPerson = cache(async (id: string) => {
  await io();
  return /^\d+$/.test(id) ? queries.personById(openDb(), Number(id)) : null;
});

export const searchAll = cache(async (text: string) => {
  await io();
  return queries.search(openDb(), text);
});

export const getBuiltAt = cache(async () => {
  await io();
  return queries.builtAt(openDb());
});
