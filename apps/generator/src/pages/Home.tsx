import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronRight, Clapperboard, Video, Crop, Eye, FileSearch, FileText, Gift, Images, BookOpen, Layers, Link2, MonitorSmartphone, Search, Lightbulb, Newspaper, Palette, PanelTop, PenLine, Replace, Shapes, Smartphone, Type, type LucideIcon } from "lucide-react";
import { ContinueCard } from "@/components/editor/ContinueCard";
import { OpenZipCard } from "@/components/editor/OpenZipCard";
import { BannerPicture, PictureTile } from "@/components/editor/BannerPicture";
import { Input } from "@/components/ui/input";
import { brandManual, contentMarketing, guide, home as t, nav, tools, videoSubs, type PageId, type ToolInfo } from "@/content";
import type { BrandTab } from "@/lib/route";
import type { SavedInfo } from "@/lib/saved";

// Where a card leads. `make` opens a new banner of that type.
export interface Destination {
  page: PageId;
  tool?: ToolInfo["id"];
  tab?: BrandTab;
  make?: string;
}

// One icon and destination per card id (the texts are in content: home.groups).
const ITEMS: Record<string, { icon: LucideIcon; to: Destination }> = {
  "articles-1250x400": { icon: Newspaper, to: { page: "content", make: "articles-1250x400" } },
  "articles-mobile": { icon: Smartphone, to: { page: "content", make: "articles-mobile" } },
  "image-slider-1250x400": { icon: Images, to: { page: "content", make: "image-slider-1250x400" } },
  "image-slider-600x500": { icon: Smartphone, to: { page: "content", make: "image-slider-600x500" } },
  "frame-banner": { icon: Layers, to: { page: "content", make: "frame-banner" } },
  "responsive-banner": { icon: MonitorSmartphone, to: { page: "content", make: "responsive-banner" } },
  "header-bar": { icon: PanelTop, to: { page: "content", make: "header-bar" } },
  "movie-banner": { icon: Clapperboard, to: { page: "tools", tool: "movie-banner" } },
  "image-cropper": { icon: Crop, to: { page: "tools", tool: "image-cropper" } },
  "article-scraper": { icon: FileSearch, to: { page: "tools", tool: "article-scraper" } },
  "picture-converter": { icon: Replace, to: { page: "tools", tool: "picture-converter" } },
  "utm-builder": { icon: Link2, to: { page: "tools", tool: "utm-builder" } },
  "gift-card": { icon: Gift, to: { page: "tools", tool: "gift-card" } },
  "video-editor": { icon: Video, to: { page: "video" } },
  "email-signature": { icon: PenLine, to: { page: "tools", tool: "email-signature" } },
  guide: { icon: BookOpen, to: { page: "guide" } },
  colours: { icon: Palette, to: { page: "brand", tab: "colours" } },
  logos: { icon: Shapes, to: { page: "brand", tab: "logos" } },
  fonts: { icon: Type, to: { page: "brand", tab: "fonts" } },
  eye: { icon: Eye, to: { page: "brand", tab: "eye" } },
};

// The first screen: what is here, and one click to each thing.
export function Home({ saved, onContinue, onDiscard, onGo, onUpload }: { saved: SavedInfo | null; onContinue: () => void; onDiscard: () => void; onGo: (to: Destination) => void; onUpload: (file: File) => void }) {
  const [query, setQuery] = useState("");
  const box = useRef<HTMLInputElement>(null);
  // The "/" key jumps to the search box (unless a field already has the focus).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        e.preventDefault();
        box.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const q = query.trim().toLowerCase();
  const groups = t.groups.map((g) => ({ ...g, items: q ? g.items.filter((i) => `${i.name} ${i.text}`.toLowerCase().includes(q)) : g.items })).filter((g) => g.items.length > 0);
  // Home is the way into the four sections, not a copy of them (v2 feedback): one card per section with its own short list of
  // what is inside. A search shows the matching banners and tools from every section as tiles.
  const sections: { page: PageId; picture: string; title: string; intro: string; groups: string[] }[] = [
    { page: "content", picture: "articles-1250x400", title: contentMarketing.title, intro: contentMarketing.intro, groups: ["banners"] },
    { page: "video", picture: "video-editor", title: videoSubs.title, intro: t.groups.find((g) => g.id === "video")?.items[0]?.text ?? "", groups: ["video"] },
    { page: "tools", picture: "image-cropper", title: tools.title, intro: tools.intro, groups: ["pictures", "marketing"] },
    { page: "brand", picture: "colours", title: brandManual.title, intro: brandManual.intro, groups: ["brand"] },
    { page: "guide", picture: "guide", title: guide.title, intro: guide.intro, groups: ["guide"] },
  ];
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">{t.title}</h1>
        <p className="text-muted-foreground">{t.intro}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {saved && <ContinueCard saved={saved} onContinue={onContinue} onDiscard={onDiscard} />}
        <OpenZipCard onUpload={onUpload} />
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input ref={box} type="search" aria-label={t.search} className="h-11 rounded-xl bg-card pl-10 shadow-panel" placeholder={t.searchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {q ? (
        groups.length === 0 ? (
          <p className="rounded-xl bg-foreground/[0.04] p-6 text-center text-sm text-muted-foreground">{t.noResults(query.trim())}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {groups.flatMap((g) =>
              g.items.map((i) => {
                const item = ITEMS[i.id];
                if (!item) return null;
                return <PictureTile key={i.id} id={i.id} title={i.name} text={i.text} onOpen={() => onGo(item.to)} />;
              }),
            )}
          </div>
        )
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sections.map((sec) => {
            const off = nav.find((n) => n.id === sec.page)?.ready === false;
            const items = t.groups.filter((g) => sec.groups.includes(g.id)).flatMap((g) => g.items);
            return (
              <section key={sec.page} className="flex flex-col gap-3 rounded-xl bg-card p-3 shadow-panel ring-1 ring-foreground/[0.07]">
                <button type="button" disabled={off} onClick={() => onGo({ page: sec.page })} className="group grid gap-3 rounded-lg text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:grid-cols-[minmax(0,14rem)_1fr] sm:items-center">
                  <BannerPicture id={sec.picture} />
                  <span className="grid gap-1 px-1">
                    <span className="flex items-center gap-1.5 text-lg font-semibold">
                      {sec.title}
                      <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </span>
                    <span className="text-sm text-muted-foreground">{sec.intro}</span>
                  </span>
                </button>
                {items.length > 1 && (
                  <ul className="flex flex-wrap gap-1.5 px-1 pb-1" aria-label={sec.title}>
                    {items.map((i) => {
                      const item = ITEMS[i.id];
                      if (!item) return null;
                      const Icon = item.icon;
                      return (
                        <li key={i.id}>
                          <button type="button" onClick={() => onGo(item.to)} title={i.text} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground ring-1 ring-foreground/[0.06] transition-colors hover:bg-card hover:shadow-panel focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                            <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                            {i.name}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Folded: tips are for whoever looks for them, not on the way of everybody (docs/SIMPLIFY.md) */}
      <details className="group rounded-xl bg-card p-5 shadow-panel ring-1 ring-foreground/[0.07]">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
          <Lightbulb className="size-4 text-muted-foreground" aria-hidden /> {t.tipsTitle}
          <ChevronRight className="size-4 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden />
        </summary>
        <ul className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {t.tips.map((tip) => (
            <li key={tip} className="flex gap-2">
              <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              {tip}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
