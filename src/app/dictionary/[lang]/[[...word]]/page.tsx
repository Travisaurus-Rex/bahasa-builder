import { notFound, redirect } from "next/navigation";
import DictionaryClient from "../../DictionaryClient";

type Props = {
  params: Promise<{ lang: string; word?: string[] }>;
};

export async function generateMetadata({ params }: Props) {
  const { word } = await params;
  return { title: `${word?.[0] ?? "Dictionary"} | Bahasa Builder` };
}

export default async function DictionaryPage({ params }: Props) {
  const { lang, word = [] } = await params;
  if (lang !== "id" && lang !== "en") {
    // Old share links used /dictionary/<Indonesian word>.
    if (word.length) notFound();
    redirect(`/dictionary/id/${encodeURIComponent(lang)}`);
  }
  if (word.length > 1) notFound();

  const query = word[0]?.trim() ?? "";
  return (
    <DictionaryClient key={`${lang}:${query}`} language={lang} word={query} />
  );
}
