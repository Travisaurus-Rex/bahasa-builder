"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import TranslationList from "@/components/dictionary/TranslationList";
import type { RootWordEntry, TranslationResponse } from "@/lib/ai/validation";
import LanguageToggle from "@/components/dictionary/LanguageToggle";
import SearchBar from "@/components/dictionary/SearchBar";
import Header from "@/components/dictionary/Header";
import ResultView from "./ResultView";

type Props = { language: "id" | "en"; word: string; expectedRoot?: string };
type Lookup =
  | { status: "idle" | "loading" | "empty" | "error" }
  | ({ status: "choices" } & TranslationResponse)
  | { status: "result"; entry: RootWordEntry };

export default function DictionaryClient({
  language,
  word,
  expectedRoot,
}: Props) {
  const router = useRouter();
  const [retry, setRetry] = useState(0);
  const [lookup, setLookup] = useState<Lookup>({
    status: word ? "loading" : "idle",
  });

  useEffect(() => {
    if (!word) return;
    const controller = new AbortController();

    async function loadEntry(term: string, root?: string) {
      const response = await fetch("/api/dictionary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(root ? { word: term, mode: "exact", root } : { word: term }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Lookup failed");
      const entry = await response.json();
      if (!controller.signal.aborted) setLookup({ status: "result", entry });
    }

    async function load() {
      try {
        if (language === "id") return await loadEntry(word, expectedRoot);

        const response = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ word }),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Translation failed");
        const { translations }: TranslationResponse = await response.json();
        if (controller.signal.aborted) return;
        if (translations.length === 0) {
          setLookup({ status: "empty" });
        } else if (translations.length === 1) {
          const option = translations[0];
          await loadEntry(option.word, option.root);
        } else {
          setLookup({ status: "choices", translations });
        }
      } catch {
        if (!controller.signal.aborted) setLookup({ status: "error" });
      }
    }

    void load();
    return () => controller.abort();
  }, [language, word, expectedRoot, retry]);

  function search(query: string) {
    if (query === word) {
      setLookup({ status: "loading" });
      setRetry((count) => count + 1);
      return;
    }
    router.push(`/dictionary/${language}/${encodeURIComponent(query)}`);
  }

  return (
    <main className="min-h-screen bg-background text-foreground font-mono">
      <Header />
      <div className="max-w-[808px] mx-auto px-6 py-4">
        <LanguageToggle language={language} />
        <SearchBar
          initialWord={word}
          language={language}
          onSearch={search}
          loading={lookup.status === "loading"}
        />
        <div className="mt-10">
          {lookup.status === "choices" && (
            <TranslationList query={word} translations={lookup.translations} />
          )}
          {lookup.status === "empty" && (
            <p role="status">No translation found. Check the spelling or try another word.</p>
          )}
          {lookup.status === "error" && (
            <p role="alert" className="text-sm text-red-600">
              Lookup failed. Please try again.
            </p>
          )}
          {lookup.status === "result" && <ResultView entry={lookup.entry} />}
        </div>
      </div>
    </main>
  );
}
