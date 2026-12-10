import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from "react";
import { toast } from "sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { contentMarketing, editor, ui, type ToolInfo } from "@/content";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { Saved } from "@/lib/storage";
import type { BrandTab } from "@/lib/route";
import { AppShell } from "@/layout/AppShell";
import { DropZip } from "@/components/editor/DropZip";
import { on } from "@/lib/events";
import { useRoute } from "@/lib/useRoute";
import { clearWork, savedInfo, type SavedInfo } from "@/lib/saved";
import { formats, WorkEditor, type Work } from "@/formats";
import { Home, type Destination } from "@/pages/Home";

// Everything but the Home page is loaded when it is opened, so the first visit downloads little.
const page = <T extends Record<string, unknown>, K extends keyof T>(load: () => Promise<T>, name: K) => lazy(async () => ({ default: (await load())[name] as ComponentType<any> })) as unknown as T[K];
const ContentMarketingHome = page(() => import("@/pages/ContentMarketingHome"), "ContentMarketingHome");
const ToolsHome = page(() => import("@/pages/ToolsHome"), "ToolsHome");
const ImageCropper = page(() => import("@/pages/ImageCropper"), "ImageCropper");
const MovieBanner = page(() => import("@/pages/MovieBanner"), "MovieBanner");
const ArticleScraper = page(() => import("@/pages/ArticleScraper"), "ArticleScraper");
const PictureConverter = page(() => import("@/pages/PictureConverter"), "PictureConverter");
const SignatureGenerator = page(() => import("@/pages/SignatureGenerator"), "SignatureGenerator");
const UtmBuilder = page(() => import("@/pages/UtmBuilder"), "UtmBuilder");
const GiftCard = page(() => import("@/pages/GiftCard"), "GiftCard");
const VideoEditor = page(() => import("@/pages/VideoEditor"), "VideoEditor");
const BrandManual = page(() => import("@/pages/BrandManual"), "BrandManual");
const Guide = page(() => import("@/pages/Guide"), "Guide");

// The tools, by their id. onBrand: a link to a page of the brand manual.
const TOOLS: Record<ToolInfo["id"], ComponentType<{ onBack: () => void; onBrand: (tab: BrandTab) => void }>> = {
  "image-cropper": ImageCropper,
  "movie-banner": MovieBanner,
  "article-scraper": ArticleScraper,
  "picture-converter": PictureConverter,
  "email-signature": SignatureGenerator,
  "utm-builder": UtmBuilder,
  "gift-card": GiftCard,
};
function Tool({ id, ...props }: { id: ToolInfo["id"]; onBack: () => void; onBrand: (tab: BrandTab) => void }) {
  const Page = TOOLS[id];
  return <Page {...props} />;
}

// The banner code (drafts, templates, zip, saved work): loaded with the first banner, then kept.
const workLib = () => import("@/lib/work");

// While the first screen is read, the parts people open most (the start screens and the banner code) are fetched quietly in the background,
// so a click does not wait for a download. Heavier or rarer pages (gift card, brand manual, guide) still load when opened.
function prefetchCommon() {
  const run = () => {
    void import("@/pages/ContentMarketingHome");
    void import("@/pages/ToolsHome");
    void formats.banner.load();
    void workLib();
  };
  if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 2000);
}

// Says once (the id) that the browser could not keep the work, or only part of it.
function warnIfNotKept(saved: Saved) {
  if (saved !== "ok") toast.error(saved === "no-pictures" ? ui.notKeptPictures : ui.notKept, { id: "not-kept", duration: 10000 });
}

export function App() {
  useEffect(prefetchCommon, []);
  // After a publish an open tab asks for files that no longer exist: say so and offer a reload.
  useEffect(() => {
    const stale = () => toast.error(ui.errPage, { id: "stale", duration: Infinity, action: { label: ui.reload, onClick: () => location.reload() } });
    window.addEventListener("vite:preloadError", stale);
    return () => window.removeEventListener("vite:preloadError", stale);
  }, []);
  // Where the app is (the address follows). Back and Forward of the browser leave the editor first.
  const { page, tool, tab, topic, step, move, make, videoBack } = useRoute(() => close());
  const [work, setWork] = useState<Work>(null); // what is being edited: nothing (start screen) or one banner of one kind (formats/)
  const [saved, setSaved] = useState<SavedInfo | null>(savedInfo); // unfinished work from an earlier visit
  const edited = useRef(false); // changed since it was opened and not downloaded yet
  const workRef = useRef<Work>(null);
  workRef.current = work;
  const [notes, setNotes] = useState<string[]>([]); // things to check after opening an old banner
  const [quick, setQuick] = useState(false); // quick edit: a banner opened from a zip shows only its list until "All settings"

  // "To fix" pointed at a field that quick edit hides: show all settings.
  useEffect(() => on("show-all", () => setQuick(false)), []);
  const start = (w: Work, fromZip = false) => {
    setQuick(fromZip);
    edited.current = false;
    setWork(w);
  };
  const change = (w: Work) => {
    edited.current = true;
    setWork(w);
  };

  // There is one place for unfinished work. Before another banner takes it, remember what was there and offer it back.
  const setAside = async (): Promise<Work> => {
    await keep();
    return (await workLib()).loadWork();
  };
  const offerBack = (earlier: Work) => {
    if (!earlier) return;
    const bringBack = () => {
      move({ page: "content", tool: null });
      start(earlier);
      void workLib().then((m) => warnIfNotKept(m.saveWork(earlier)));
    };
    toast(ui.replaced, { id: "set-aside", duration: 15000, action: { label: ui.bringBack, onClick: bringBack } });
  };

  const create = async (typeId: string) => {
    const earlier = await setAside();
    start((await workLib()).newWork(typeId));
    offerBack(earlier);
  };
  // A direct link to a new banner (?make=...).
  useEffect(() => {
    if (make) void create(make);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keeps the unfinished work in the browser and refreshes the "Continue" card.
  const keep = async () => {
    const w = workRef.current;
    if (w) warnIfNotKept((await workLib()).saveWork(w));
    setSaved(savedInfo());
  };

  // A zip may be a header bar, an image slider or an articles banner made with this tool (or an old Swiper banner).
  const open = async (file: File) => {
    const loading = toast.loading(editor.opening);
    try {
      const opened = await (await workLib()).openZip(file);
      const earlier = await setAside();
      // The editors live in Content marketing: a zip opened from any other page (Home, a drop anywhere) goes there.
      move({ page: "content", tool: null });
      start(opened.work, true);
      offerBack(earlier);
      if (opened.notes.length) setNotes(opened.notes);
      else toast.success(editor.imported);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : contentMarketing.uploadFailed);
    } finally {
      toast.dismiss(loading);
    }
  };

  // Unfinished work is kept in the browser: saved a moment after each change, and when leaving the editor.
  useEffect(() => {
    if (!work) return;
    const timer = setTimeout(() => void workLib().then((m) => warnIfNotKept(m.saveWork(work))), 600);
    return () => clearTimeout(timer);
  }, [work]);

  // Warn before closing the tab with changes that were not downloaded.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (workRef.current && edited.current) e.preventDefault();
    };
    const off = on("downloaded", () => (edited.current = false));
    window.addEventListener("beforeunload", warn);
    return () => {
      off();
      window.removeEventListener("beforeunload", warn);
    };
  }, []);

  function close() {
    void keep();
    edited.current = false;
    setWork(null);
  }

  const resume = async () => {
    const w = (await workLib()).loadWork();
    if (!w) return;
    move({ page: "content", tool: null });
    start(w);
  };
  // A card on the Home page: open that section, tool, tab or a new banner.
  const go = (to: Destination) => {
    void keep();
    move({ page: to.page, tool: to.tool ?? null, topic: null, step: null, ...(to.tab && { tab: to.tab }) });
    start(null);
    if (to.make) void create(to.make);
    window.scrollTo(0, 0);
  };
  const discard = () => {
    clearWork();
    setSaved(null);
  };

  return (
    <ThemeProvider>
      <TooltipProvider>
        <AppShell
          page={page}
          onNavigate={(p) => {
            close();
            move({ page: p, tool: null, topic: null, step: null });
          }}
        >
          <ErrorBoundary key={`${page}:${tool ?? ""}`}>
          <Suspense fallback={null}>
          {page === "home" && <Home saved={saved} onContinue={resume} onDiscard={discard} onGo={go} onUpload={open} />}
          {page === "content" &&
            (work ? (
              <WorkEditor work={work} onChange={change} onBack={close} quick={quick} onFull={() => setQuick(false)} />
            ) : (
              <ContentMarketingHome onCreate={create} onUpload={open} saved={saved} onContinue={resume} onDiscard={discard} />
            ))}
          {page === "tools" && (tool ? <Tool id={tool} onBack={() => move({ tool: null })} onBrand={(tab) => go({ page: "brand", tab })} /> : <ToolsHome onOpen={(tool) => move({ tool })} />)}
          {/* The video editor is full-screen; Back returns to the page it was opened from (Home when opened by a link). */}
          {page === "video" && <VideoEditor onBack={videoBack} />}
          {page === "guide" && <Guide topic={topic} step={step} onTopic={(id, s) => move({ topic: id, step: s ?? null })} />}
          {page === "brand" && <BrandManual tab={tab} onTab={(tab) => move({ tab })} />}
          </Suspense>
          </ErrorBoundary>
        </AppShell>
        <Dialog open={notes.length > 0} onOpenChange={(o) => !o && setNotes([])}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editor.legacyTitle}</DialogTitle>
              <DialogDescription>{editor.legacyIntro}</DialogDescription>
            </DialogHeader>
            <ul className="list-disc space-y-2 pl-5 text-sm">
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
            <DialogFooter>
              <Button onClick={() => setNotes([])}>{editor.legacyDone}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Toaster />
        <DropZip onZip={(f) => void open(f)} />
      </TooltipProvider>
    </ThemeProvider>
  );
}
