import type { Metadata } from "next";
import Link from "next/link";
import { Poster } from "@/components/poster";
import { TitleGrid } from "@/components/title-grid";
import { getWatchlist, searchAll } from "@/lib/data";
import styles from "./page.module.css";

// Wait for the data, then show the page whole. SQLite answers in a few milliseconds, while a loading
// message would stay up for at least 300: React holds one that long once it appears, to avoid flicker.
export const instant = false;

const readQuery = async (searchParams: PageProps<"/">["searchParams"]) => String((await searchParams).q ?? "").trim();

export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const query = await readQuery(searchParams);
  return query ? { title: `“${query}”` } : {};
}

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const query = await readQuery(searchParams);
  return query ? <Results query={query} /> : <Watchlist />;
}

async function Watchlist() {
  const titles = await getWatchlist();
  return (
    <>
      <div className={styles.heading}>
        <h1>Your list</h1>
        <p>{titles.length} films and series to watch</p>
      </div>
      <TitleGrid titles={titles} markList={false} />
    </>
  );
}

async function Results({ query }: { query: string }) {
  const { titles, people } = await searchAll(query);
  if (titles.length + people.length === 0) {
    return (
      <div className={styles.heading}>
        <h1>No matches</h1>
        <p>Nothing here is called “{query}”. Try part of the name, or a person who worked on it.</p>
      </div>
    );
  }
  return (
    <div className={styles.results}>
      <h1 className={styles.hidden}>Results for “{query}”</h1>
      {titles.length > 0 && (
        <section>
          <h2>Films and series</h2>
          <TitleGrid titles={titles} />
        </section>
      )}
      {people.length > 0 && (
        <section className={styles.people}>
          <h2>People</h2>
          <ul>
            {people.map((person) => (
              <li key={person.id}>
                <Link href={`/person/${person.id}`} className={styles.person}>
                  <span className={styles.photo}><Poster path={person.photo} name="" sizes="3.5rem" /></span>
                  <span>
                    <span className={styles.personName}>{person.name}</span>
                    {person.knownFor && <span className={styles.knownFor}>{person.knownFor}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
