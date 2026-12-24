"use client";

const SIZES = [92, 154, 185, 342, 500, 780];

/** Turns a TMDb path such as "/abc.jpg" into the address of the smallest version that is wide enough. */
export default function tmdbImage({ src, width }: { src: string; width: number }) {
  const size = SIZES.find((candidate) => candidate >= width) ?? 780;
  return `https://image.tmdb.org/t/p/w${size}${src}`;
}
