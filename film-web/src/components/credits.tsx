import Link from "next/link";
import type { Credit, Role } from "@/lib/queries";
import styles from "./credits.module.css";

const LEADING: [Role, string][] = [
  ["director", "Directed by"],
  ["creator", "Created by"],
  ["writer", "Written by"],
  ["author", "Based on work by"],
];
const CLOSING: [Role, string][] = [
  ["cinematographer", "Cinematography"],
  ["composer", "Music"],
  ["editor", "Edited by"],
  ["designer", "Production design"],
  ["producer", "Produced by"],
];
const MAX_NAMES = 6; // a long series can list dozens of directors
const MAX_CAST = 12;

/** Laid out like the credits at the end of a film: the job on the left, the name on the right. */
export function Credits({ crew, cast }: { crew: Credit[]; cast: Credit[] }) {
  if (crew.length + cast.length === 0) return null;
  const jobs = (labels: [Role, string][]) =>
    labels.map(([role, label]) => {
      const people = crew.filter((credit) => credit.role === role);
      return people.length > 0 && <Job key={role} label={label} people={people} />;
    });
  return (
    <section className={styles.credits}>
      <h2>Credits</h2>
      <p className={styles.hint}>Tap a name to see what else they made. The number is how many other titles are here.</p>
      <dl>
        {jobs(LEADING)}
        <Cast people={cast.slice(0, MAX_CAST)} />
        {jobs(CLOSING)}
      </dl>
      {cast.length > MAX_CAST && (
        <details className={styles.more}>
          <summary>The other {cast.length - MAX_CAST} in the cast</summary>
          <dl><Cast people={cast.slice(MAX_CAST)} /></dl>
        </details>
      )}
    </section>
  );
}

function Job({ label, people }: { label: string; people: Credit[] }) {
  return (
    <div className={styles.row}>
      <dt>{label}</dt>
      <dd>
        {people.slice(0, MAX_NAMES).map((person) => <Name key={person.personId} person={person} />)}
        {people.length > MAX_NAMES && (
          <details>
            <summary>{people.length - MAX_NAMES} more</summary>
            {people.slice(MAX_NAMES).map((person) => <Name key={person.personId} person={person} />)}
          </details>
        )}
      </dd>
    </div>
  );
}

function Cast({ people }: { people: Credit[] }) {
  return people.map((person) => (
    <div key={person.personId} className={styles.row}>
      <dt>{person.character}</dt>
      <dd><Name person={person} /></dd>
    </div>
  ));
}

function Name({ person }: { person: Credit }) {
  if (person.others === 0) return <span className={styles.name}>{person.name}</span>;
  return (
    <span className={styles.name}>
      <Link href={`/person/${person.personId}`}>{person.name}</Link>
      {"\u00a0"}
      <span className={styles.others}>{person.others}</span>
    </span>
  );
}
