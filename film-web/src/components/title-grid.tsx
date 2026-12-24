import Link from "next/link";
import type { TitleCard } from "@/lib/queries";
import { Poster } from "./poster";
import styles from "./title-grid.module.css";

interface Props {
  titles: (TitleCard & { character?: string | null })[];
  /** Off on your own list, where every title would carry the mark. */
  markList?: boolean;
}

export function TitleGrid({ titles, markList = true }: Props) {
  return (
    <ul className={styles.grid}>
      {titles.map((title, index) => (
        <li key={title.id}>
          <Link href={`/${title.id}`} className={styles.card}>
            <Poster path={title.poster} name={title.name} sizes="(max-width: 40rem) 30vw, 11rem" eager={index < 6} />
            <span className={styles.name}>{title.name}</span>
            <span className={styles.detail}>{[title.year, title.character].filter(Boolean).join(", ")}</span>
            {markList && title.onList && <span className={styles.onList}>On your list</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
