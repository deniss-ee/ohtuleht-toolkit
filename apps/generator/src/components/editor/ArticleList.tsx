import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Bookmark, ChevronDown, ChevronRight, ChevronUp, X, ClipboardPaste, ImageOff, ImagePlus, Loader2, Newspaper, Plus, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import type { ArticleItem } from "@ohtuleht/templates";
import { forDesktop, MIN_ARTICLES, MOBILE_SIZE, withPictureSize } from "@ohtuleht/templates";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/editor/ColorPicker";
import { IconChip } from "@/components/editor/IconChip";
import { DRAG_CLASSES, reorder, useDragSort } from "@/components/editor/useDragSort";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Hint } from "@/components/editor/Hint";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { editor as t } from "@/content";
import { emptyArticle, type HeaderFile } from "@/formats/banner/draft";
import { parseSnippets } from "@/lib/snippets";
import { DEFAULT_LIMIT } from "@ohtuleht/templates";
import { readableOn } from "@ohtuleht/templates";
import { useTheme } from "@/components/theme-provider";
import { ZoomPicture } from "@/components/editor/ZoomPicture";

// Thumbnail of the article image so people can see what they are adding.
function Thumb({ src, badge, badgeColor }: { src: string; badge: string; badgeColor?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const { resolvedTheme } = useTheme();
  const bad = !src || failed === src;
  return (
    <div className="relative aspect-[300/215] w-full self-start overflow-hidden rounded-md bg-muted @xl:w-56 @xl:shrink-0">
      {bad ? (
        <div className="flex h-full flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
          <ImageOff className="size-5" />
          {t.noImage}
        </div>
      ) : (
        <img src={src} alt="" className="h-full w-full object-cover" onError={() => setFailed(src)} />
      )}
      {badge && (
        <span className="absolute bottom-0 left-0 bg-background px-1.5 pt-1 text-[11px] font-bold leading-none" style={{ color: badgeColor ? readableOn(badgeColor, resolvedTheme === "dark" ? "#111113" : "#ffffff") : "var(--foreground)" }}>
          {badge}
        </span>
      )}
    </div>
  );
}

// Small picture for the closed row.
function MiniThumb({ src, aspect }: { src: string; aspect: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  const bad = !src || failed === src;
  return (
    <ZoomPicture src={bad ? undefined : src} aspect={aspect}>
      <div className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded bg-muted">
        {bad ? <ImageOff className="size-4 text-muted-foreground" /> : <img src={src} alt="" className="h-full w-full object-cover" onError={() => setFailed(src)} />}
      </div>
    </ZoomPicture>
  );
}

// One article: a single line in the list (picture, number, title, buttons). Opening it shows the whole form in a side panel
// that slides over the page from the left, over the list it came from (the "side peek" of Notion and Linear), at a width the form is made for; the banner stays
// in view on the left. The form stays in the page while closed (hidden), so "to fix" links can find its fields.
function ArticleRow({
  index,
  total,
  mobile,
  files,
  busy,
  onPicture,
  article,
  defaultBadge,
  defaultColor,
  open,
  onToggle,
  onPatch,
  onMove,
  onStep,
  drag,
  grip,
  onRemove,
}: {
  index: number;
  total: number;
  mobile: boolean;
  files: Record<string, HeaderFile>;
  busy: boolean;
  onPicture: (file: File) => void;
  article: ArticleItem;
  defaultBadge: string;
  defaultColor: string;
  open: boolean;
  onToggle: () => void;
  onPatch: (patch: Partial<ArticleItem>) => void;
  onMove: (dir: -1 | 1) => void;
  onStep: (dir: -1 | 1) => void; // open the article before or after this one
  drag: object; // drag and drop props for the row
  grip: ReactNode;
  onRemove: () => void;
}) {
  const id = `a${index}`;
  const shownBadge = article.badge?.trim() || defaultBadge;
  // The picture of the open version: mobile uses its own address when set, else the /webp/48/ form of the desktop one.
  const fileInput = useRef<HTMLInputElement>(null);
  const shownImage = mobile ? (article.imageMobile ?? (withPictureSize(article.image, MOBILE_SIZE) || article.image)) : forDesktop(article.image);
  const shownSrc = files[shownImage.trim()]?.dataUrl ?? shownImage; // an uploaded picture shows from the browser's copy
  const ownFile = !!files[shownImage.trim()];
  const incomplete = !article.title.trim() || !article.url.trim() || !shownImage.trim();
  return (
    <li {...drag} className={"rounded-lg border bg-card " + DRAG_CLASSES}>
      <div className="flex items-center gap-1 p-1.5">
        {grip}
        <button type="button" aria-expanded={open} aria-controls={`${id}-body`} className={"flex min-w-0 flex-1 items-center gap-3 rounded-md p-1 text-left hover:bg-muted/60" + (open ? " bg-muted" : "")} onClick={onToggle}>
          <MiniThumb src={shownSrc} aspect={mobile ? 267 / 400 : 300 / 215} />
          <span className="w-5 shrink-0 text-xs font-semibold text-muted-foreground">{index + 1}</span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{article.title.trim() || t.untitledArticle}</span>
          {incomplete && <TriangleAlert className="size-4 shrink-0 text-yellow-600" aria-label={t.articleIncomplete} />}
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </button>
        <div className="flex shrink-0">
          <Button variant="ghost" size="icon-sm" aria-label={t.moveUp} disabled={index === 0} onClick={() => onMove(-1)}>
            <ArrowUp className="size-4" />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={t.moveDown} disabled={index === total - 1} onClick={() => onMove(1)}>
            <ArrowDown className="size-4" />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={t.remove} onClick={onRemove}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>
      <div id={`${id}-body`} hidden={!open} role="dialog" aria-label={article.title.trim() || t.untitledArticle} className="fixed top-0 bottom-0 left-0 z-50 flex w-full max-w-[540px] flex-col border-r bg-card shadow-lifted lg:top-14 animate-in fade-in-0 slide-in-from-left-8 duration-200">
      <div className="flex items-center gap-1 border-b px-3 py-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-xs font-semibold text-muted-foreground">{index + 1}</span>
        <span className="min-w-0 flex-1 truncate px-1 font-semibold">{article.title.trim() || t.untitledArticle}</span>
        <Button variant="ghost" size="icon-sm" aria-label={t.previousArticle} disabled={index === 0} onClick={() => onStep(-1)}>
          <ChevronUp className="size-4" />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={t.nextArticle} disabled={index === total - 1} onClick={() => onStep(1)}>
          <ChevronDown className="size-4" />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={t.closeArticle} onClick={onToggle}>
          <X className="size-4" />
        </Button>
      </div>
      <div className="@container flex-1 overflow-y-auto p-4">
      <div className="flex flex-col gap-4 @xl:flex-row">
        <Thumb src={shownSrc} badge={shownBadge} badgeColor={article.badgeColor || defaultColor} />
        <div className="grid flex-1 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-title`}>{t.titleField}</Label>
            <Textarea id={`${id}-title`} rows={2} value={article.title} onChange={(e) => onPatch({ title: e.target.value })} />
          </div>
          <div className="grid gap-3 @3xl:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-url`}>{t.articleUrl}</Label>
              <Input id={`${id}-url`} placeholder="https://www.ohtuleht.ee/…" value={article.url} onChange={(e) => onPatch({ url: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-img`}>{mobile ? t.imageUrlMobile : t.imageUrl}</Label>
              <Input id={`${id}-img`} placeholder="https://p.ohtuleht.ee/…" value={shownImage} onChange={(e) => onPatch(mobile ? { imageMobile: e.target.value } : { image: e.target.value })} />
              <div className="flex flex-wrap items-center gap-2">
                <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPicture(f); }} />
                <Button type="button" variant="outline" size="sm" className="gap-2" disabled={busy} onClick={() => fileInput.current?.click()}>
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {busy ? t.preparing : ownFile ? t.pictureChange : t.pictureUpload}
                </Button>
                {mobile && article.imageMobile !== undefined && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => onPatch({ imageMobile: undefined })}>
                    {t.useDefault}
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{mobile ? t.imageMobileHint : t.imageDesktopHint}</p>
            </div>
          </div>
          <div className="grid gap-3 @md:grid-cols-[1fr_auto]">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-badge`}>{t.badgeField}</Label>
              <Input id={`${id}-badge`} placeholder={`${t.badgeDefault} (${defaultBadge || "—"})`} value={article.badge ?? ""} onChange={(e) => onPatch({ badge: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-color`}>{t.badgeColor}</Label>
              <div className="flex items-center gap-2">
                <ColorPicker label={t.badgeColor} value={article.badgeColor || defaultColor} onChange={(hex) => onPatch({ badgeColor: hex })} />
                <Button variant="ghost" size="sm" disabled={!article.badgeColor} onClick={() => onPatch({ badgeColor: undefined })}>
                  {t.useDefault}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>
      </div>
    </li>
  );
}

// Phone banner, long list: show all articles, or only so many per load (any number).
function LimitRow({ limit, onLimit }: { limit: number; onLimit: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null); // what is in the field while it is being typed
  const limited = limit > 0;
  const option = (on: boolean, label: string, pick: () => void) => (
    <button type="button" aria-pressed={on} onClick={pick} className={`h-7 rounded-full px-3 transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${on ? "bg-foreground/15 font-medium" : "text-muted-foreground hover:text-foreground"}`}>
      {label}
    </button>
  );
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="flex items-center gap-1">
        {t.limitTitle}
        <Hint text={t.limitHint} />
      </span>
      <div role="group" aria-label={t.limitTitle} className="ml-auto flex gap-0.5 rounded-full bg-foreground/[0.06] p-0.5 text-[13px]">
        {option(!limited, t.limitNone, () => onLimit(0))}
        {option(limited, t.limitSome, () => !limited && onLimit(DEFAULT_LIMIT))}
      </div>
      {limited && (
        // a text field with a number keyboard: no up and down arrows
        <Input
          aria-label={t.limitCount}
          inputMode="numeric"
          className="h-8 w-14 px-2 text-center tabular-nums"
          value={typed ?? String(limit)}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const digits = e.target.value.replace(/D/g, "").slice(0, 3);
            setTyped(digits);
            if (Number(digits) > 0) onLimit(Number(digits));
          }}
          onBlur={() => setTyped(null)}
        />
      )}
    </div>
  );
}

export function ArticleList({
  limit,
  onLimit,
  articles,
  mobile,
  files,
  onPicture,
  defaultBadge,
  defaultColor,
  onChange,
  onOpenBookmark,
}: {
  limit?: number;
  onLimit: (n: number) => void;
  articles: ArticleItem[];
  mobile: boolean;
  files: Record<string, HeaderFile>;
  onPicture: (index: number, file: File) => Promise<void>;
  defaultBadge: string;
  defaultColor: string;
  onChange: (next: ArticleItem[]) => void;
  onOpenBookmark: () => void;
}) {
  const [paste, setPaste] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false); // the paste box, folded once there are articles
  const [uploading, setUploading] = useState<number | null>(null); // the article whose picture is being prepared
  const [open, setOpen] = useState<number | null>(null); // one article open at a time keeps the list short
  const sort = useDragSort((from, to) => {
    onChange(reorder(articles, from, to));
    setOpen(null);
  });

  // "To fix" links jump to a field inside a closed article: open it first.
  useEffect(() => {
    const reveal = (e: Event) => {
      const m = /^a(\d+)-/.exec((e as CustomEvent<string>).detail);
      if (m) setOpen(Number(m[1]));
    };
    window.addEventListener("ol-reveal", reveal);
    return () => window.removeEventListener("ol-reveal", reveal);
  }, []);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const patch = (i: number, p: Partial<ArticleItem>) =>
    onChange(
      articles.map((a, j) => {
        if (j !== i) return a;
        const next = { ...a, ...p };
        // Drop empty optional fields so exported files stay clean.
        if (!next.badge?.trim()) delete next.badge;
        if (!next.badgeColor) delete next.badgeColor;
        return next;
      }),
    );
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= articles.length) return;
    const next = articles.slice();
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
    if (open === i) setOpen(j);
    else if (open === j) setOpen(i);
  };
  // Articles copied by the bookmark are added from the text. Returns false when the text holds none.
  const addFrom = (text: string): boolean => {
    const { articles: found, skipped } = parseSnippets(text);
    if (!found.length) return false;
    // New articles go first, so the newest one leads the banner.
    onChange([...found, ...articles]);
    if (open !== null) setOpen(open + found.length);
    toast.success(t.pasteAdded(found.length, skipped));
    return true;
  };
  const addSnippets = () => {
    if (!addFrom(paste)) {
      toast.error(t.pasteNothing);
      return;
    }
    setPaste("");
    setPasteOpen(false);
  };

  // Ctrl+V anywhere on the page, when no field has the focus: what the bookmark copied is added at once, with no click in the box and no button.
  // Text that is not from the bookmark is left alone (no message), and so is a paste into a field.
  const latest = useRef(addFrom);
  latest.current = addFrom;
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (text.trim() && latest.current(text)) e.preventDefault();
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <IconChip icon={Newspaper} tone="red" />
          <CardTitle className="flex items-center gap-1">
            {t.articlesTitle} <span className="font-normal text-muted-foreground">({articles.length})</span>
            <Hint text={t.articlesHint(MIN_ARTICLES)} />
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Lighter screens (docs/SIMPLIFY.md): the first steps and the bookmark button are in the empty preview; here only the
            paste box while there are no articles, then one small row (paste more, the bookmark) */}
        {articles.length > 0 && !pasteOpen ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button id="paste" variant="outline" size="sm" className="gap-2" onClick={() => setPasteOpen(true)}>
              <ClipboardPaste className="size-4" /> {t.pasteButton}
            </Button>
            <Button variant="ghost" size="sm" className="gap-2" onClick={onOpenBookmark}>
              <Bookmark className="size-4" /> {t.bookmarkShort}
            </Button>
          </div>
        ) : (
        <div className="space-y-2 rounded-xl bg-foreground/[0.04] p-4">
          <Label htmlFor="paste">{t.pasteLabel}</Label>
          <Textarea id="paste" rows={3} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={t.pastePlaceholder} className="font-mono text-xs" />
          <div className="flex flex-wrap items-center gap-3">
            <Button className="gap-2" disabled={!paste.trim()} onClick={addSnippets}>
              <ClipboardPaste className="size-4" /> {t.pasteButton}
            </Button>
          </div>
        </div>
        )}

        {mobile && articles.length > DEFAULT_LIMIT && <LimitRow limit={limit ?? DEFAULT_LIMIT} onLimit={onLimit} />}

        {articles.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{t.emptyArticles}</p>
        ) : (
          <ol className="space-y-2 lg:max-h-[70vh] lg:overflow-y-auto lg:pr-1">
            {articles.map((a, i) => (
              <ArticleRow
                key={i}
                index={i}
                total={articles.length}
                mobile={mobile}
                files={files}
                busy={uploading === i}
                onPicture={(file) => { setUploading(i); void onPicture(i, file).finally(() => setUploading(null)); }}
                article={a}
                defaultBadge={defaultBadge}
                defaultColor={defaultColor}
                open={open === i}
                onToggle={() => setOpen(open === i ? null : i)}
                onPatch={(p) => patch(i, p)}
                onMove={(d) => move(i, d)}
                onStep={(d) => setOpen(i + d)}
                drag={sort.item(i)}
                grip={sort.grip(i)}
                onRemove={() => {
                  onChange(articles.filter((_, j) => j !== i));
                  setOpen(open === null || open === i ? null : open > i ? open - 1 : open);
                }}
              />
            ))}
          </ol>
        )}
        <Button
          variant="outline"
          className="gap-2"
          onClick={() => {
            onChange([emptyArticle(), ...articles]);
            setOpen(0);
          }}
        >
          <Plus className="size-4" /> {t.addArticle}
        </Button>
      </CardContent>
    </Card>
  );
}
