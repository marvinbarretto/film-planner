import Image from "next/image";
import styles from "./poster.module.css";

interface Props {
  path: string | null;
  name: string;
  /** How wide it is on screen, so the browser can pick the right size. */
  sizes: string;
  preload?: boolean;
  /** For pictures on the first screen. The rest load as you scroll to them. */
  eager?: boolean;
}

/** A film's poster or a person's photo. The name is always written next to it, so the picture needs no alt text. */
export function Poster({ path, name, sizes, preload, eager }: Props) {
  if (!path) return <span className={styles.missing} aria-hidden="true">{name}</span>;
  return (
    <Image
      src={path}
      alt=""
      width={342}
      height={513}
      sizes={sizes}
      preload={preload}
      loading={eager ? "eager" : undefined}
      className={styles.poster}
    />
  );
}
