"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function DictionaryIndex() {
  const router = useRouter();

  useEffect(() => {
    let language = "id";
    try {
      if (localStorage.getItem("search-language") === "en") language = "en";
    } catch {
      // Storage may be disabled.
    }
    router.replace(`/dictionary/${language}`);
  }, [router]);

  return <p role="status" className="p-6">Opening dictionary…</p>;
}
