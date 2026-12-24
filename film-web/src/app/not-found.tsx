import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <>
      <h1>Not found</h1>
      <p>That film or person isn’t here. Search for another, or <Link href="/">go to your list</Link>.</p>
    </>
  );
}
