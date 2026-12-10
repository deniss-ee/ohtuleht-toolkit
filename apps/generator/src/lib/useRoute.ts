// Where the app is, kept in step with the address (lib/route.ts says what the address looks like).
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getLang, setLang, subscribeLang, type PageId, type ToolInfo } from "@/content";
import { buildSearch, parseRoute, type BrandTab } from "@/lib/route";

export interface Place {
  page: PageId;
  tool: ToolInfo["id"] | null; // open tool in the Tools section
  tab: BrandTab;
  topic: string | null; // open topic of the guide
  step: number | null; // the step of that topic to scroll to
}

// onHistory: the person pressed Back or Forward in the browser.
export function useRoute(onHistory: () => void) {
  const lang = useSyncExternalStore(subscribeLang, getLang); // render everything again when the language changes
  const link = useRef(parseRoute(location.search)).current; // where the address says to start
  // The address says where to start; a plain address opens the Home page.
  const [place, setPlace] = useState<Place>({ page: link.page ?? "home", tool: link.tool, tab: link.tab, topic: link.topic, step: link.step });
  const move = (to: Partial<Place>) => setPlace((now) => ({ ...now, ...to }));
  const { page, tool, tab, topic, step } = place;

  // The last page that was not the video editor (its Back goes there).
  const before = useRef<PageId>("home");
  useEffect(() => {
    if (page !== "video") before.current = page;
  }, [page]);

  // The address follows the app, so it can be copied and sent. A new place is a new history entry (Back works);
  // changing only the language replaces the entry.
  const placeKey = useRef<string | null>(null);
  useEffect(() => {
    const search = buildSearch(page, tool, tab, lang, topic, step);
    const key = `${page}/${tool}/${tab}/${topic}`;
    if (search !== location.search) history[placeKey.current === null || placeKey.current === key ? "replaceState" : "pushState"](null, "", search);
    placeKey.current = key;
  }, [page, tool, tab, lang, topic, step]);

  // Back and Forward buttons of the browser.
  const onHistoryRef = useRef(onHistory);
  onHistoryRef.current = onHistory;
  useEffect(() => {
    const onPop = () => {
      const r = parseRoute(location.search);
      onHistoryRef.current();
      setPlace({ page: r.page ?? "home", tool: r.tool, tab: r.tab, topic: r.topic, step: r.step });
      if (r.lang && r.lang !== getLang()) setLang(r.lang);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return { ...place, move, make: link.make, videoBack: () => move({ page: before.current }) };
}
