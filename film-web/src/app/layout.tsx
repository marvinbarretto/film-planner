import type { Metadata, Viewport } from "next";
import { Sofia_Sans, Sofia_Sans_Extra_Condensed } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { SearchBox } from "@/components/search-box";
import "./globals.css";
import styles from "./layout.module.css";

const text = Sofia_Sans({ variable: "--font-text", subsets: ["latin", "latin-ext"] });
const display = Sofia_Sans_Extra_Condensed({ variable: "--font-display", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "Film planner", template: "%s · Film planner" },
  description: "Films, the people who made them, and where to watch them.",
};

export const viewport: Viewport = { themeColor: "#0f1a17", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${text.variable} ${display.variable}`}>
      <body>
        <header className={styles.header}>
          <Link href="/" className={styles.home}>Film planner</Link>
          <Suspense>
            <SearchBox />
          </Suspense>
        </header>
        <main className={styles.main}>{children}</main>
        <footer className={styles.footer}>
          <p>
            This product uses the <a href="https://www.themoviedb.org">TMDB</a> API but is not endorsed or certified by
            TMDB. Where to watch comes from <a href="https://www.justwatch.com/uk">JustWatch</a>.
          </p>
        </footer>
      </body>
    </html>
  );
}
