import CreatorSearch from "@/components/discovery/CreatorSearch";
import DiscoveryShell from "@/components/discovery/DiscoveryShell";
import { cleanQuery } from "@/components/discovery/searchQuery";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const cleaned = cleanQuery(query);

  // Keep standalone searches shareable without adding a history entry per letter.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if ((params.get("q") ?? "") !== cleaned) setParams(cleaned ? { q: cleaned } : {}, { replace: true });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [cleaned, params, setParams]);

  return (
    <DiscoveryShell title={cleaned ? `Search: ${cleaned}` : "Search"} search={false}>
      <CreatorSearch query={query} onChange={setQuery} />
    </DiscoveryShell>
  );
}
