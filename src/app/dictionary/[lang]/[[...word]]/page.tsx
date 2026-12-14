import { notFound, redirect } from "next/navigation";
import DictionaryClient from "../../DictionaryClient";

type Props = {
  searchParams: Promise<{ root?: string | string[] }>;
  params: Promise<{ lang: string; word?: string[] }>;
};

export async function generateMetadata({ params }: Props) {
  const { word } = await params;
  return { title: `${word?.[0] ?? "Dictionary"} | Bahasa Builder` };
}

export default async function DictionaryPage({ params, searchParams }: Props) {
  const { lang, word = [] } = await params;
  if (lang !== "id" && lang !== "en") {
    // Old share links used /dictionary/<Indonesian word>.
    if (word.length) notFound();
    redirect(`/dictionary/id/${encodeURIComponent(lang)}`);
  }
  if (word.length > 1) notFound();

  const query = word[0]?.trim() ?? "";
  // Translation links carry the selected family across reloads and Back.
  const { root } = await searchParams;
  const expectedRoot =
    lang === "id" && typeof root === "string" ? root.trim() : "";

  return (
    <DictionaryClient
      key={JSON.stringify([lang, query, expectedRoot])}
      language={lang}
      word={query}
      expectedRoot={expectedRoot}
    />
  );
}
