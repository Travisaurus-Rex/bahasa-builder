"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { Spinner } from "../ui/spinner";

interface SearchBarProps {
  initialWord: string;
  language: "id" | "en";
  onSearch: (word: string) => void;
  loading: boolean;
}

export default function SearchBar({ initialWord, language, onSearch, loading }: SearchBarProps) {
  const [input, setInput] = useState(initialWord);

  const handleSubmit = () => {
    if (input.trim()) onSearch(input.trim());
  };

  return (
    <div className="flex" style={{ border: "2px solid var(--border-strong)" }}>
      <input
        type="text"
        aria-label={language === "id" ? "Search Indonesian" : "Search English"}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
        placeholder={language === "id" ? "Type any Indonesian word..." : "Type an English word..."}
        disabled={loading || language === "en"}
        className="min-w-0 flex-1 px-4 py-4 text-base outline-none bg-background text-foreground placeholder:text-muted-foreground disabled:opacity-50"
        style={{
          fontFamily: "var(--font-mono)",
          borderRight: "2px solid var(--border-strong)",
        }}
      />
      <button
        aria-label="Search"
        onClick={handleSubmit}
        disabled={language === "en" || loading || !input.trim()}
        className="px-4 md:px-8 py-4 text-sm font-bold uppercase tracking-widest bg-foreground text-background hover:opacity-80 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        {loading ? (
          <span className="flex items-center gap-1">
            <span className="hidden sm:inline">Searching</span>
            <Spinner />
          </span>
        ) : (
          <>
            <Search className="w-5 h-5 sm:hidden" />
            <span className="hidden sm:inline">Search</span>
          </>
        )}
      </button>
    </div>
  );
}
