import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { TranslationOption } from "@/lib/ai/validation";

interface TranslationListProps {
  query: string;
  translations: TranslationOption[];
}

export function translationHref({ word, root }: TranslationOption) {
  return `/dictionary/id/${encodeURIComponent(word)}?root=${encodeURIComponent(root)}`;
}

export default function TranslationList({
  query,
  translations,
}: TranslationListProps) {
  return (
    <section aria-labelledby="translation-heading">
      <h1
        id="translation-heading"
        className="mb-5 text-2xl leading-tight [overflow-wrap:anywhere] sm:text-3xl"
        style={{ fontFamily: "var(--font-serif)" }}
      >
        What do you mean by “{query}”?
      </h1>
      <ul className="space-y-2">
        {translations.map((option) => (
          <li key={option.word}>
            <Link
              href={translationHref(option)}
              className="group flex min-h-20 items-center justify-between gap-4 border-b-2 border-l-4 border-[var(--border-strong)] bg-card px-4 py-3 transition-colors hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-offset-2 sm:px-6"
            >
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span
                  lang="id"
                  className="block text-2xl leading-tight"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  {option.word}
                </span>
                <span
                  className="mt-1 block text-sm leading-relaxed"
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  {option.explanation}
                </span>
              </span>
              <ArrowRight
                aria-hidden="true"
                className="size-5 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
