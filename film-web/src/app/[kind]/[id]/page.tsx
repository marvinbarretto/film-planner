import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Credits } from "@/components/credits";
import { Poster } from "@/components/poster";
import { getBuiltAt, getTitle } from "@/lib/data";
import type { OfferKind, TitleDetail } from "@/lib/queries";
import styles from "./page.module.css";

export const instant = false; // see app/page.tsx

type Props = PageProps<"/[kind]/[id]">;

// The address is the title's id, "movie/157336", so an address for anything else simply isn't found.
const findTitle = async (params: Props["params"]) => {
  const { kind, id } = await params;
  return getTitle(`${kind}/${id}`);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const title = await findTitle(params);
  return title ? { title: title.name, description: title.overview } : { title: "Not found" };
}

export default async function TitlePage({ params }: Props) {
  const title = await findTitle(params);
  if (!title) notFound();
  return (
    <article className={styles.title}>
      <div className={styles.poster}>
        <Poster path={title.poster} name={title.name} sizes="(max-width: 48rem) 40vw, 20rem" preload />
      </div>
      <div className={styles.about}>
        <h1>{title.name}</h1>
        {title.originalName && title.originalName !== title.name && <p className={styles.original}>{title.originalName}</p>}
        <p className={styles.facts}>{facts(title)}</p>
        {title.onList && <p className={styles.onList}>On your list</p>}
        {title.overview && <p className={styles.overview}>{title.overview}</p>}
        {title.trailer && <p><a href={`https://www.youtube.com/watch?v=${title.trailer}`}>Watch the trailer</a></p>}
        <WhereToWatch title={title} />
      </div>
      <Credits crew={title.crew} cast={title.cast} />
    </article>
  );
}

function facts({ kind, year, runtime, genres, rating }: TitleDetail): string {
  const hours = runtime ? [Math.floor(runtime / 60), runtime % 60] : [0, 0];
  const length = [hours[0] && `${hours[0]}h`, hours[1] && `${hours[1]}m`].filter(Boolean).join(" ");
  return [
    kind === "tv" ? `Series, ${year}` : year,
    length && (kind === "tv" ? `${length} episodes` : length),
    genres.join(", "),
    rating ? `${rating.toFixed(1)} out of 10` : null,
  ].filter(Boolean).join(" · ");
}

const OFFER_LABELS: Record<OfferKind, string> = {
  subscription: "Subscription",
  free: "Free",
  ads: "Free with ads",
  rent: "Rent",
  buy: "Buy",
};

async function WhereToWatch({ title }: { title: TitleDetail }) {
  const checked = new Date(await getBuiltAt()).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return (
    <section className={styles.watch}>
      <h2>Where to watch</h2>
      {title.offers.length > 0 ? (
        <dl>
          {title.offers.map(({ kind, services }) => (
            <div key={kind}>
              <dt>{OFFER_LABELS[kind]}</dt>
              <dd>{services.join(", ")}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>Not listed on any service in the UK.</p>
      )}
      <p className={styles.checked}>
        UK, checked {checked}. <a href={`https://www.themoviedb.org/${title.id}/watch?locale=GB`}>Check again</a>
      </p>
    </section>
  );
}
