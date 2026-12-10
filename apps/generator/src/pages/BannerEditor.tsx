import { useEffect, useMemo, useRef, useState } from "react";
import { BarDownloads, BarMore } from "@/components/editor/EditorBar";
import { ArrowLeft, CheckCircle2, Download, FileArchive, FlaskConical, ImagePlus, Loader2, Megaphone, Palette, PanelRight, PanelTop, SlidersHorizontal, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { DEFAULT_LIMIT, resolveTheme } from "@ohtuleht/templates";
import type { ArticlesBannerConfig, ThemeColors } from "@ohtuleht/templates";
import { ArticleList } from "@/components/editor/ArticleList";
import { BookmarkletDialog } from "@/components/editor/BookmarkletHelp";
import { AutoColorField, ColorField } from "@/components/editor/ColorField";
import { FormatSwitch } from "@/components/editor/FormatSwitch";
import { HeaderThumb } from "@/components/editor/HeaderThumb";
import { goTo, HoverPill } from "@/components/editor/HoverPill";
import { Preview } from "@/components/editor/Preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { editor as t } from "@/content";
import { Toggles } from "@/layout/AppShell";
import { adFileOf, articleFilesIn, articleFilesOf, bytesOf, logoFileOf, exampleDraft, FORMATS, problems, renderExport, renderPreview, switchFormat, type Draft } from "@/lib/banner";
import { setFile } from "@/lib/files";
import { formatSize } from "@/lib/format";
import type { Optimised } from "@/lib/optimise";
import { Collapsible, Section, SwitchRow } from "@/components/editor/FormParts";
import { Choice } from "@/components/editor/Fields";
import { useSaveShortcut } from "@/components/editor/useSaveShortcut";
import { downloadBothZip, downloadZip, fileToAd, fileToArticle, fileToHeader, fileToLogo } from "@/lib/zip";
import { QuickPanel } from "@/components/editor/QuickBar";
import { DOTS_STYLE } from "@/components/editor/SettingsTabs";
import { FullPreview } from "@/components/editor/FullPreview";
import { Hint } from "@/components/editor/Hint";

const BUDGET_KB = 100;

// Tells the person what the optimiser saved (nothing is said when the picture was already as small as it gets).
const reportOptimised = (o: Optimised) => {
  if (o.after < o.before) toast.success(t.optimised(formatSize(o.before), formatSize(o.after)));
};

function ColorSet({ title, mode, config, onChange }: { title: string; mode: "light" | "dark"; config: ArticlesBannerConfig; onChange: (c: ThemeColors) => void }) {
  const mobile = config.format === "articles-mobile"; // titles are white on the picture: no title or hover colour. The label colour is the label's background there.
  const colors = config.theme[mode];
  const resolved = resolveTheme(config, mode);
  const set = (key: keyof ThemeColors) => (hex: string) => onChange({ ...colors, [key]: hex });
  const reset = (key: "badge" | "headerBg" | "headerText") => () => {
    const next = { ...colors };
    delete next[key];
    onChange(next);
  };
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ColorField label={t.colorBg} value={colors.bg} onChange={set("bg")} />
      {!mobile && <ColorField label={t.colorText} value={colors.text} onChange={set("text")} />}
      {!mobile && <ColorField label={t.colorHover} value={colors.hover} onChange={set("hover")} />}
      {!(mobile && mode === "dark") && <AutoColorField label={t.colorBadge} value={mobile ? (colors.badge ?? config.primary) : resolved.badge} custom={colors.badge !== undefined} onChange={set("badge")} onReset={reset("badge")} />}
      <AutoColorField label={t.colorHeader} value={resolved.headerBg} custom={colors.headerBg !== undefined} onChange={set("headerBg")} onReset={reset("headerBg")} />
      <AutoColorField label={t.colorHeaderText} value={resolved.headerText} custom={colors.headerText !== undefined} onChange={set("headerText")} onReset={reset("headerText")} />
    </div>
  );
}

const SPEEDS = [
  { label: t.speedFast, ms: 150 },
  { label: t.speedNormal, ms: 250 },
  { label: t.speedSlow, ms: 500 },
];
const nearestSpeed = (ms: number) => SPEEDS.reduce((best, s) => (Math.abs(s.ms - ms) < Math.abs(best.ms - ms) ? s : best)).ms;

// Full-screen editor: covers the menu so the preview can use the whole width.
const SETTINGS_TABS = ["campaign", "header", "more"] as const;

// `quick`: opened from a zip, so only the preview and the articles show until "All settings" is pressed.
// How many articles the phone banner shows per load: any number, 0 = all. While it is being typed the field keeps
// what is in it (also when empty); the setting follows every whole number.
function LimitField({ total, value, onChange }: { total: number; value: number; onChange: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <div className="mb-4 space-y-1.5">
      <div className="flex items-center gap-1">
        <Label htmlFor="limit">{t.limit(total)}</Label>
        <Hint text={t.limitHint} />
      </div>
      <Input
        id="limit"
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        className="w-28"
        value={typed ?? String(value)}
        onChange={(e) => {
          setTyped(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value.trim() && Number.isInteger(n) && n >= 0) onChange(n);
        }}
        onBlur={() => setTyped(null)}
      />
    </div>
  );
}

export function BannerEditor({ draft, onChange, onBack, quick = false, onFull }: { draft: Draft; onChange: (d: Draft) => void; onBack: () => void; quick?: boolean; onFull?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState<"header" | "ad" | "logo" | "example" | null>(null); // pictures are being prepared
  const [bookmarkOpen, setBookmarkOpen] = useState(false);
  const [tab, setTab] = useState<(typeof SETTINGS_TABS)[number]>("campaign"); // the settings tab on the right
  // "To fix" pointed at a field in another tab: open that tab (HoverPill's goTo sends the tab's name).
  useEffect(() => {
    const show = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if ((SETTINGS_TABS as readonly string[]).includes(id)) setTab(id as (typeof SETTINGS_TABS)[number]);
    };
    window.addEventListener("ol-show-tab", show);
    return () => window.removeEventListener("ol-show-tab", show);
  }, []);
  const [pinned, setPinned] = useState(false); // "Keep preview in view" is always off to start with; the person turns it on
  const fileInput = useRef<HTMLInputElement>(null);
  const adInput = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const c = draft.config;
  const set = (patch: Partial<Draft["config"]>) => onChange({ ...draft, config: { ...c, ...patch } });
  const setBehavior = (patch: Partial<Draft["config"]["behavior"]>) => set({ behavior: { ...c.behavior, ...patch } });

  const issues = problems(draft);
  const weightKb = useMemo(() => (bytesOf(renderExport(draft)) + (c.header.type === "image" ? (draft.files.header?.bytes.length ?? 0) : 0) + (adFileOf(draft)?.bytes.length ?? 0) + (logoFileOf(draft)?.bytes.length ?? 0) + articleFilesOf(draft).reduce((n, f) => n + f.bytes.length, 0)) / 1024, [draft, c.header.type]);

  // Runs a slow job (pictures are optimised in the browser) and shows a spinner on its button meanwhile.
  const work = async (what: "header" | "ad" | "logo" | "example", job: () => Promise<void>) => {
    setWorking(what);
    try {
      await job();
    } finally {
      setWorking(null);
    }
  };

  const onHeaderFile = (file: File | undefined) =>
    file &&
    work("header", async () => {
      const { headerFile, avg, optimised } = await fileToHeader(file);
      reportOptimised(optimised);
      onChange({ ...setFile(draft, "header", headerFile), config: { ...c, header: { type: "image", src: headerFile.name, href: c.header.href, avg } } });
    });

  const onLogoFile = (file: File | undefined) =>
    file &&
    work("logo", async () => {
      const { logoFile, optimised } = await fileToLogo(file);
      reportOptimised(optimised);
      onChange({ ...setFile(draft, "logo", logoFile), config: { ...c, headerLogo: logoFile.name } });
    });
  const removeLogo = () => onChange({ ...setFile(draft, "logo", null), config: { ...c, headerLogo: undefined } });

  const onAdFile = (file: File | undefined) =>
    file &&
    c.ad &&
    work("ad", async () => {
      const { adFile, width, optimised } = await fileToAd(file);
      reportOptimised(optimised);
      onChange({ ...setFile(draft, "ad", adFile), config: { ...c, ad: { ...c.ad!, src: adFile.name, width } } });
    });

  // An own picture for one article, for the version being edited (desktop: image, mobile: imageMobile).
  const onArticlePicture = async (index: number, file: File) => {
    const { articleFile, optimised } = await fileToArticle(file);
    reportOptimised(optimised);
    const mobile = c.format === "articles-mobile";
    const articles = c.articles.map((a, i) => (i === index ? { ...a, ...(mobile ? { imageMobile: articleFile.name } : { image: articleFile.name }) } : a));
    onChange({ ...setFile(draft, articleFile.name, articleFile), config: { ...c, articles } });
  };

  const loadExample = () =>
    work("example", async () => {
      onChange(await exampleDraft(c.format));
      toast.success(t.exampleLoaded);
    });

  const download = async (both = false) => {
    setBusy(true);
    try {
      await (both ? downloadBothZip(draft) : downloadZip(draft));
    } finally {
      setBusy(false);
    }
  };

  useSaveShortcut(() => void download(), issues.length === 0 && !busy);

  return (
    <div className="ol-fullscreen fixed inset-0 z-40 flex flex-col bg-background">
      <header className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-2 border-b px-3 py-2 lg:h-14 lg:flex-nowrap lg:gap-3 lg:px-4 lg:py-0">
        <Button variant="ghost" size="sm" className="gap-2" onClick={onBack}>
          <ArrowLeft className="size-4" />
          <span className="hidden sm:inline">{t.back}</span>
        </Button>
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold leading-tight">{c.campaign.trim() || t.untitled}</div>
          <div className="text-xs text-muted-foreground">{t.heading} · {FORMATS[c.format].label}</div>
        </div>
        <FormatSwitch
          value={c.format}
          label={t.versionLabel}
          desktop={{ value: "articles-1250x400", label: `${t.versionDesktop} 1250x400` }}
          mobile={{ value: "articles-mobile", label: t.versionMobile }}
          onChange={(v) => {
            const format = v as ArticlesBannerConfig["format"];
            onChange(switchFormat(draft, format));
            // The tab fires its change twice on one click (press and focus): one fixed id shows a single message.
            toast.success(t.versionSwitched(format === "articles-mobile" ? t.versionMobile : t.versionDesktop), { id: "version-switched" });
          }}
        />
        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:flex-nowrap lg:gap-3">
          <HoverPill
          tone={issues.length === 0 ? "ok" : "warn"}
          icon={issues.length === 0 ? <CheckCircle2 className="size-3.5 text-green-600" /> : <TriangleAlert className="size-3.5 text-yellow-600" />}
          label={issues.length === 0 ? t.ready : t.toFix(issues.length)} short={issues.length === 0 ? undefined : issues.length}
        >
          {(close) =>
            issues.length === 0 ? (
              <p className="text-sm">{t.allGood}</p>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-medium">{t.toFixTitle}</p>
                <p className="text-xs text-muted-foreground">{t.toFixHelp}</p>
                <ul className="space-y-1">
                  {issues.map((p) => (
                    <li key={p.field + p.message}>
                      <button
                        type="button"
                        className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                        onClick={() => {
                          close();
                          goTo(p.field);
                        }}
                      >
                        {p.message}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          }
        </HoverPill>
          <BarMore>
            <HoverPill
          tone={weightKb > BUDGET_KB ? "warn" : "plain"}
          icon={<FileArchive className="size-3.5" />}
          label={`${weightKb.toFixed(1)} KB`}
        >
          {() => (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between text-sm font-medium">
                <span>{t.weight}</span>
                <span className="font-mono">{weightKb.toFixed(1)} / {BUDGET_KB} KB</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(weightKb)} aria-valuemax={BUDGET_KB} aria-label={t.weight}>
                <div className={weightKb > BUDGET_KB ? "h-full bg-yellow-400" : "h-full bg-primary"} style={{ width: `${Math.min(100, (weightKb / BUDGET_KB) * 100)}%` }} />
              </div>
              <p className="text-xs text-muted-foreground">{t.sizeHelp}</p>
            </div>
          )}
        </HoverPill>
        
        <FullPreview build={(theme) => renderPreview(draft, theme, 0)} width={FORMATS[c.format].width} height={FORMATS[c.format].height} themes />
        <Button variant="ghost" size="sm" className="gap-2" disabled={working !== null} onClick={loadExample}>
          {working === "example" ? <Loader2 className="size-4 animate-spin" /> : <FlaskConical className="size-4" />}
          <span>{t.loadExample}</span>
        </Button>
        <Toggles />
          </BarMore>
          {/* Downloads of the same rank sit together and look the same */}
          <BarDownloads>
            <Button className="gap-2" disabled={issues.length > 0 || busy} onClick={() => void download()} title="Ctrl+S">
            <Download className="size-4" /> {busy ? t.downloading : (<>{c.format === "articles-mobile" ? t.downloadMobile : t.downloadDesktop}</>)}
          </Button>
          <Button className="gap-2" disabled={issues.length > 0 || busy} onClick={() => void download(true)} title={t.downloadBothHint}>
            <Download className="size-4" /> {t.downloadBoth}
          </Button>
          </BarDownloads>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto" style={DOTS_STYLE}>
        <div className="w-full px-3">

          <div className="pb-3 pt-3">
            {/* v2 (docs/REDESIGN.md). Wide screens: articles on the left, the banner on a desk in the middle (stays in view), settings in tabs on the right. Narrow screens: banner, articles, then the settings. */}
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[400px_minmax(0,1fr)_340px] xl:grid-rows-[auto_1fr]">
              <div data-quick-hidden={quick || undefined} className={quick ? "hidden" : "order-3 min-w-0 lg:order-none lg:col-start-2 lg:row-start-2 xl:col-start-3 xl:row-start-1"}>
                <div role="tablist" aria-label={t.settingsTabs} className="inline-flex w-full gap-0.5 rounded-full bg-muted p-1 ring-1 ring-foreground/[0.06]">
                  {SETTINGS_TABS.map((id) => (
                    <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex-1 rounded-full px-2 py-1.5 text-[13px] whitespace-nowrap transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${tab === id ? "bg-card font-medium text-foreground shadow-panel" : "text-muted-foreground hover:text-foreground"}`}>
                      {t.settingsTab[id]}
                    </button>
                  ))}
                </div>
              </div>
              <div data-quick-hidden={quick || undefined} data-tab-panel="campaign" className={quick ? "hidden" : `${tab === "campaign" ? "" : "hidden"} order-4 min-w-0 space-y-4 lg:order-none lg:col-start-2 lg:row-start-3 xl:col-start-3 xl:row-start-2`}>
              <Section title={t.campaignTitle} icon={Megaphone} tone="red">
                <div className="space-y-1.5">
                  <Label htmlFor="campaign">{t.campaignName} <Hint text={t.campaignHint} /></Label>
                  <Input id="campaign" value={c.campaign} onChange={(e) => set({ campaign: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="badge">{t.badge} <Hint text={t.badgeHint} /></Label>
                  <Input id="badge" value={c.badge} onChange={(e) => set({ badge: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <ColorField label={t.mainColor} hint={t.mainColorHint} value={c.primary} onChange={(primary) => set({ primary })} />
                </div>
              </Section>
              </div>

              <div data-quick-hidden={quick || undefined} data-tab-panel="header" className={quick ? "hidden" : `${tab === "header" ? "" : "hidden"} order-4 min-w-0 space-y-4 lg:order-none lg:col-start-2 lg:row-start-3 xl:col-start-3 xl:row-start-2`}>
              <Section title={t.headerTitle} description={t.headerHint} icon={PanelTop} tone="ink">
                <HeaderThumb draft={draft} />
                <Tabs value={c.header.type} onValueChange={(v) => set({ header: v === "image" ? { type: "image", src: draft.files.header?.name ?? "", href: c.header.href, avg: draft.files.header?.avg, textInPicture: c.header.textInPicture } : { type: "color", href: c.header.href, textInPicture: c.header.textInPicture } })}>
                  <TabsList>
                    <TabsTrigger value="image">{t.headerImage}</TabsTrigger>
                    <TabsTrigger value="color">{t.headerColor}</TabsTrigger>
                  </TabsList>
                </Tabs>
                <div className="min-h-[7rem]">
                {c.header.type === "image" ? (
                  <div className="space-y-2">
                    <input ref={fileInput} type="file" className="sr-only" aria-label={t.headerFile} accept="image/png,image/webp,image/svg+xml,image/jpeg" onChange={(e) => onHeaderFile(e.target.files?.[0])} />
                    <Button id="header-choose" variant="outline" size="sm" className="gap-2" disabled={working !== null} onClick={() => fileInput.current?.click()}>
                      {working === "header" ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {working === "header" ? t.preparing : draft.files.header ? t.headerChange : t.headerChoose}
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      {draft.files.header ? "" : `${t.headerNone} `}
                      {t.headerFileHint}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">{t.headerUsesMain}</p>
                )}
                </div>
                {c.header.type === "image" && c.header.textInPicture !== undefined && (
                  <div className="flex items-start gap-3">
                    <Checkbox id="header-text-in-picture" className="mt-0.5" checked={c.header.textInPicture} onCheckedChange={(v) => set({ header: { ...c.header, textInPicture: v === true } })} />
                    <div className="space-y-0.5">
                      <Label htmlFor="header-text-in-picture">{t.headerTextInPicture} <Hint text={t.headerTextInPictureHint} /></Label>
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="header-logo-choose">{t.headerLogoTitle} <Hint text={t.headerLogoHint} /></Label>
                  <input ref={logoInput} type="file" className="sr-only" aria-label={t.headerLogoTitle} accept="image/png,image/webp,image/svg+xml,image/jpeg" onChange={(e) => { void onLogoFile(e.target.files?.[0]); e.target.value = ""; }} />
                  <div className="flex flex-wrap items-center gap-2">
                    {draft.files.logo && c.headerLogo && (
                      <span className="flex h-10 items-center rounded-md border px-3" style={{ backgroundColor: resolveTheme(c, "light").headerBg }}>
                        <img src={draft.files.logo.dataUrl} alt="" className="h-[30px] w-auto max-w-40 object-contain" />
                      </span>
                    )}
                    <Button id="header-logo-choose" variant="outline" size="sm" className="gap-2" disabled={working !== null} onClick={() => logoInput.current?.click()}>
                      {working === "logo" ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {working === "logo" ? t.preparing : c.headerLogo ? t.headerLogoChange : t.headerLogoChoose}
                    </Button>
                    {c.headerLogo && (
                      <Button variant="ghost" size="sm" className="gap-2" onClick={removeLogo}>
                        <Trash2 className="size-4" /> {t.headerLogoRemove}
                      </Button>
                    )}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="header-href">{t.headerLink} <Hint text={t.headerLinkHint} /></Label>
                  <Input id="header-href" placeholder="https://" value={c.header.href} onChange={(e) => set({ header: { ...c.header, href: e.target.value } })} />
                </div>
              </Section>
              {c.format === "articles-1250x400" && (
                <div className="mt-4">
                  <Section title={t.adTitle} description={t.adHint} icon={PanelRight} tone="ink">
                    <SwitchRow id="ad-switch" label={t.adSwitch} checked={!!c.ad} onChange={(on) => set({ ad: on ? { src: draft.files.ad?.name ?? "", href: "", width: 247 } : undefined })} />
                    {c.ad && (
                      <>
                        {draft.files.ad && <img src={draft.files.ad.dataUrl} alt="" className="max-h-40 rounded-md border" />}
                        <div className="space-y-2">
                          <input ref={adInput} type="file" className="sr-only" aria-label={t.adTitle} accept="image/png,image/webp,image/jpeg" onChange={(e) => onAdFile(e.target.files?.[0])} />
                          <Button id="ad-choose" variant="outline" size="sm" className="gap-2" disabled={working !== null} onClick={() => adInput.current?.click()}>
                            {working === "ad" ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {working === "ad" ? t.preparing : draft.files.ad ? t.adChange : t.adChoose}
                          </Button>
                          <p className="text-xs text-muted-foreground">
                            {draft.files.ad ? "" : `${t.adNone} `}
                            {t.adFileHint}
                          </p>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="ad-href">{t.adLink} <Hint text={t.adLinkHint} /></Label>
                          <Input id="ad-href" placeholder="https://" value={c.ad.href} onChange={(e) => set({ ad: { ...c.ad!, href: e.target.value } })} />
                        </div>
                      </>
                    )}
                  </Section>
                </div>
              )}
              </div>

              <div className="order-2 min-w-0 lg:order-none lg:col-start-1 lg:row-span-2 lg:row-start-2 xl:row-start-1">
            {c.format === "articles-mobile" && c.articles.length > DEFAULT_LIMIT && (
              <LimitField total={c.articles.length} value={c.behavior.limit ?? DEFAULT_LIMIT} onChange={(limit) => setBehavior({ limit })} />
            )}
            <ArticleList articles={c.articles} mobile={c.format === "articles-mobile"} files={articleFilesIn(draft)} onPicture={onArticlePicture} defaultBadge={c.badge} defaultColor={c.format === "articles-mobile" ? (c.theme.light.badge ?? c.primary) : resolveTheme(c, "light").badge} onChange={(articles) => set({ articles })} onOpenBookmark={() => setBookmarkOpen(true)} />
              </div>

            <BookmarkletDialog open={bookmarkOpen} onOpenChange={setBookmarkOpen} />

              {/* The desk: the banner in the middle, on a dotted ground; it stays in view while the lists scroll. */}
              <div className={`order-1 min-w-0 rounded-xl p-3 lg:order-none lg:col-span-2 lg:row-start-1 xl:sticky xl:top-3 xl:col-span-1 xl:col-start-2 xl:row-span-2 xl:row-start-1 ${pinned ? "max-xl:sticky max-xl:top-0 max-xl:z-20 max-xl:bg-background" : ""}`}>
            <Preview draft={draft} pinned={pinned} onPin={setPinned} onAddArticles={() => goTo("paste")} onTryExample={loadExample} working={working === "example"} onOpenBookmark={() => setBookmarkOpen(true)} />
              </div>

              <div data-quick-hidden={quick || undefined} data-tab-panel="more" className={quick ? "hidden" : `${tab === "more" ? "" : "hidden"} order-4 min-w-0 space-y-4 lg:order-none lg:col-start-2 lg:row-start-3 xl:col-start-3 xl:row-start-2`}>
            <Collapsible title={t.colorsTitle} description={t.colorsHint} icon={Palette} tone="yellow">
              <div className="grid gap-6 sm:grid-cols-2">
                <ColorSet title={t.light} mode="light" config={c} onChange={(light) => set({ theme: { ...c.theme, light } })} />
                <ColorSet title={t.dark} mode="dark" config={c} onChange={(dark) => set({ theme: { ...c.theme, dark } })} />
              </div>
            </Collapsible>
            <Collapsible title={t.behaviorTitle} description={t.behaviorHint} icon={SlidersHorizontal} tone="ink">
              <SwitchRow id="shuffle" label={t.shuffle} checked={c.behavior.shuffle} onChange={(v) => setBehavior({ shuffle: v })} />
              <SwitchRow id="autoplay" label={t.autoplay} checked={c.behavior.autoplay} onChange={(v) => setBehavior({ autoplay: v })} />
              <SwitchRow id="loop" label={t.loop} checked={c.behavior.loop} onChange={(v) => setBehavior({ loop: v })} />
              <div className="grid gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="delay">{t.delay}</Label>
                  <Input id="delay" type="number" min={1} step={0.5} value={c.behavior.delayMs / 1000} onChange={(e) => setBehavior({ delayMs: Math.max(500, Math.round((Number(e.target.value) || 3) * 1000)) })} />
                </div>
                <Choice label={t.speed} value={String(nearestSpeed(c.behavior.speedMs))} options={SPEEDS.map((s) => ({ id: String(s.ms), label: s.label }))} onChange={(ms) => setBehavior({ speedMs: Number(ms) })} />
              </div>
            </Collapsible>
              </div>
              {quick && (
                <QuickPanel
                  place="lg:col-start-2 lg:row-start-2 lg:row-span-2 xl:col-start-3 xl:row-start-1"
                  what="articles"
                  onFull={() => onFull?.()}
                  facts={[
                    { label: t.quickCampaign, value: c.campaign },
                    { label: t.quickSize, value: c.format === "articles-mobile" ? t.downloadMobile : t.downloadDesktop },
                    { label: t.quickArticles2, value: String(c.articles.length) },
                  ]}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
