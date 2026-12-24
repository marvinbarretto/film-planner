import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Poster } from "@/components/poster";
import { TitleGrid } from "@/components/title-grid";
import { getPerson } from "@/lib/data";
import type { PersonDetail } from "@/lib/queries";
import styles from "./page.module.css";

export const instant = false; // see app/page.tsx

type Props = PageProps<"/person/[id]">;

const HEADINGS: Record<PersonDetail["groups"][number]["role"], string> = {
  director: "Directed",
  creator: "Created",
  writer: "Wrote",
  author: "Wrote the original",
  actor: "Acted in",
  cinematographer: "Shot",
  composer: "Scored",
  editor: "Edited",
  designer: "Designed",
  producer: "Produced",
  self: "Appeared as themselves",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const person = await getPerson((await params).id);
  return { title: person?.name ?? "Not found" };
}

export default async function PersonPage({ params }: Props) {
  const person = await getPerson((await params).id);
  if (!person) notFound();
  const titles = person.groups.flatMap((group) => group.titles);
  const onList = titles.filter((title) => title.onList).length;
  return (
    <>
      <header className={styles.header}>
        {person.photo && <div className={styles.photo}><Poster path={person.photo} name={person.name} sizes="10rem" preload /></div>}
        <div>
          <h1>{person.name}</h1>
          <p className={styles.count}>
            {titles.length} {titles.length === 1 ? "title" : "titles"} here
            {onList > 0 && <>, <span className={styles.onList}>{onList} on your list</span></>}
          </p>
        </div>
      </header>
      {person.groups.map((group) => (
        <section key={group.role} className={styles.group}>
          <h2>{HEADINGS[group.role]} <span>{group.titles.length}</span></h2>
          <TitleGrid titles={group.titles} />
        </section>
      ))}
    </>
  );
}
