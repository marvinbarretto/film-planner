"use client";

import Form from "next/form";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import styles from "./search-box.module.css";

const PAUSE_MS = 200;

/** Searches as you type. The search lives in the address, so Back, refresh and sharing all work. */
export function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams().get("q") ?? "";
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Follow the address when it changes some other way, such as Back, but not while a search is about to go.
  useEffect(() => {
    if (!input.current || timer.current !== undefined) return;
    if (input.current.value.trim() !== query) input.current.value = query;
  }, [query, pathname]);

  function cancel() {
    clearTimeout(timer.current);
    timer.current = undefined;
  }
  useEffect(() => cancel, []);

  function searchSoon(text: string) {
    cancel();
    timer.current = setTimeout(() => {
      timer.current = undefined;
      const address = text.trim() ? `/?q=${encodeURIComponent(text.trim())}` : "/";
      // One Back should leave the search, not undo it letter by letter: only its first letter adds to the history.
      if (query) router.replace(address);
      else router.push(address);
    }, PAUSE_MS);
  }

  return (
    <Form action="/" replace={query !== ""} role="search" className={styles.form} onSubmit={cancel}>
      <input
        ref={input}
        type="search"
        name="q"
        defaultValue={query}
        onChange={(event) => searchSoon(event.target.value)}
        placeholder="Search films and people"
        aria-label="Search films and people"
        autoComplete="off"
        className={styles.input}
      />
    </Form>
  );
}
