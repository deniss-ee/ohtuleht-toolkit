import { useState } from "react";
import { Copy, Download, Eye, FileArchive, Info, Palette, Shapes, Type } from "lucide-react";
import { toast } from "sonner";
import { brand, contrastRatio, formatColor, safeZone, textOnStep, tokensCss, tokensJson, tokensTailwind, wcagLevel, type ColorFormat, type LogoVariant, type Title } from "@ohtuleht/brand";
import { PageHeader } from "@/components/editor/PageHeader";
import { Fonts } from "@/pages/BrandFonts";
import { BrandEye } from "@/pages/BrandEye";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { brandManual as t } from "@/content";
import { brandTitles, logoBox, logoFileName, logoPng, logoSvg, logoZip, svgDataUrl, TITLE_VARIANTS, titleFileName, titlePng, titlePrintUrl, titleSvg, titleUrl, type TitleVariant } from "@/lib/logos";
import type { BrandTab } from "@/lib/route";
import { copyText } from "@/lib/clipboard";
import { download } from "@/lib/zip";

const FORMAT_KEY = "ol-color-format";
const formats = (): { id: ColorFormat; label: string }[] => [
  { id: "hex", label: "HEX" },
  { id: "rgb", label: "RGB" },
  { id: "hsl", label: "HSL" },
  { id: "css", label: t.cssVariable },
  { id: "tailwind", label: "Tailwind" },
];

function readFormat(): ColorFormat {
  try {
    const v = localStorage.getItem(FORMAT_KEY);
    if (formats().some((f) => f.id === v)) return v as ColorFormat;
  } catch {
    // storage blocked: use the default
  }
  return "hex";
}

// A pill switch where one is active (v2: the same switch as the top bar; red stays for the main action).
function Segmented<T extends string | number>({ label, options, value, onChange }: { label: string; options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex w-full gap-0.5 rounded-full bg-foreground/[0.06] p-1 sm:inline-flex sm:w-fit">
      {options.map((o) => (
        <button key={String(o.id)} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)} className={`flex-auto rounded-full px-1.5 py-1.5 text-center text-[13px] whitespace-nowrap sm:flex-none sm:px-3 sm:py-1 sm:text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${o.id === value ? "bg-foreground/15 font-medium text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const copy = (text: string) => copyText(text, t.copied(text));

// ---------- Colours ----------

function Swatch({ scaleId, step, hex, base, format }: { scaleId: string; step: string; hex: string; base: boolean; format: ColorFormat }) {
  // Brand rule: black text on steps 50 to 500, white text from 600 up.
  const useWhite = textOnStep(step) === "white";
  const ratio = contrastRatio(hex, useWhite ? "#ffffff" : "#000000");
  const level = wcagLevel(ratio);
  const value = formatColor(scaleId, step, hex, format);
  return (
    <button
      type="button"
      onClick={() => copy(value)}
      aria-label={t.copySwatch(scaleId, step, value)}
      className="group overflow-hidden rounded-lg border text-left transition-shadow hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <div className="flex h-20 flex-col justify-between p-2" style={{ background: hex, color: useWhite ? "#fff" : "#000" }}>
        <div className="flex items-center justify-between text-xs font-medium">
          <span>{step}</span>
          {base && <span className="rounded bg-black/25 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-white">{t.base}</span>}
        </div>
        <div className="flex items-end justify-between">
          <span className="text-lg font-semibold leading-none">Aa</span>
          <span className="text-[10px] font-medium">
            {useWhite ? t.whiteText : t.blackText} {ratio.toFixed(1)} {level}
          </span>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 bg-card px-2 py-1.5">
        <span className="truncate font-mono text-xs">{value}</span>
        <Copy className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
      </div>
    </button>
  );
}

function Colours() {
  const [format, setFormat] = useState<ColorFormat>(readFormat);
  const pick = (f: ColorFormat) => {
    setFormat(f);
    try {
      localStorage.setItem(FORMAT_KEY, f);
    } catch {
      // storage blocked: the choice lasts until reload
    }
  };
  const save = (text: string, name: string, type: string) => download(new Blob([text], { type }), name);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <div className="text-sm font-medium">{t.formatLabel}</div>
          <div className="text-xs text-muted-foreground">{t.formatHint}</div>
        </div>
        <Segmented label={t.formatLabel} options={formats()} value={format} onChange={pick} />
        <div className="pt-1 text-sm font-medium">{t.exportLabel}</div>
        {/* Three short buttons of the same kind in one even row, also on the smallest phone */}
        <div className="grid grid-cols-3 gap-2 sm:flex">
          <Button variant="outline" size="sm" className="gap-2" onClick={() => save(tokensCss(), "ohtuleht-colors.css", "text/css")}>
            <Download className="size-4" /> {t.exportCss}
          </Button>
          <Button variant="outline" size="sm" className="gap-2" onClick={() => save(tokensTailwind(), "ohtuleht-colors.tailwind.css", "text/css")}>
            <Download className="size-4" /> {t.exportTailwind}
          </Button>
          <Button variant="outline" size="sm" className="gap-2" onClick={() => save(tokensJson(), "ohtuleht-colors.json", "application/json")}>
            <Download className="size-4" /> {t.exportJson}
          </Button>
        </div>
      </div>

      {brand.colors.map((scale) => (
        <section key={scale.id} className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold">{t.scaleNames[scale.id] ?? scale.name}</h2>
            <p className="text-sm text-muted-foreground">{t.scaleRoles[scale.id] ?? scale.role}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {Object.entries(scale.steps).map(([step, hex]) => (
              <Swatch key={step} scaleId={scale.id} step={step} hex={hex} base={scale.base === Number(step)} format={format} />
            ))}
          </div>
        </section>
      ))}
      <p className="text-xs text-muted-foreground">{t.contrastNote}</p>
    </div>
  );
}

// ---------- Logos ----------

// Background the logo is shown on, matching the brand rules for that variant.
const PREVIEW_BG: Record<string, string> = {
  "wordmark-red": "#ffffff",
  "wordmark-white": "#464649",
  "wordmark-black": "#ffffff",
  "logomark-square": "#efeff1",
  "logomark-round": "#efeff1",
  "logomark-squircle": "#efeff1",
};

const SIZES = [128, 256, 512, 1024, 2048].map((w) => ({ id: w, label: String(w) }));
const backgrounds = () => [
  { id: "transparent", label: t.bgTransparent },
  { id: "white", label: t.bgWhite },
  { id: "black", label: t.bgBlack },
];
const bgColor = (id: string) => (id === "white" ? "#ffffff" : id === "black" ? "#000000" : null);

function LogoCard({ logo, withSafeZone, pixelWidth, background }: { logo: LogoVariant; withSafeZone: boolean; pixelWidth: number; background: string }) {
  const o = { safeZone: withSafeZone };
  const box = logoBox(logo, o);
  const [busy, setBusy] = useState(false);
  const outHeight = Math.round((pixelWidth * box.height) / box.width);

  const downloadPng = async () => {
    setBusy(true);
    try {
      download(await logoPng(logo, o, pixelWidth, bgColor(background)), logoFileName(logo, o, "png", pixelWidth));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.pngFailed);
    } finally {
      setBusy(false);
    }
  };

  // Same structure in every card so the rows line up: picture box (fixed height), title, usage (reserved lines),
  // size line, and the buttons pinned to the bottom edge.
  return (
    <Card className="h-full gap-0 py-0">
      <div className="m-3 mb-0 flex h-44 items-center justify-center overflow-hidden rounded-lg border p-4" style={{ background: PREVIEW_BG[logo.id] ?? "#fff" }}>
        <img
          src={svgDataUrl(logoSvg(logo, o))}
          alt={t.logoNames[logo.id] ?? logo.name}
          className={withSafeZone ? "outline outline-1 outline-dashed outline-red-500" : undefined}
          style={{ maxWidth: "100%", maxHeight: "100%", width: "auto", height: "auto", objectFit: "contain" }}
        />
      </div>
      <CardHeader className="px-4 pt-4">
        <CardTitle>{t.logoNames[logo.id] ?? logo.name}</CardTitle>
        <CardDescription className="min-h-[4.5rem]">{t.logoUsage[logo.id] ?? logo.usage}</CardDescription>
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-2">
        <p className="text-xs text-muted-foreground">
          {t.sizeInfo(logo.width, logo.height)}
          {withSafeZone && ` · ${t.safeZonePad(safeZone(logo))}`}
          {` · PNG ${pixelWidth}×${outHeight}`}
        </p>
      </CardContent>
      <CardFooter className="mt-auto grid grid-cols-2 gap-2 px-4 py-3">
        <Button size="sm" className="gap-2" onClick={() => download(new Blob([logoSvg(logo, o)], { type: "image/svg+xml" }), logoFileName(logo, o, "svg"))}>
          <Download className="size-4" /> SVG
        </Button>
        <Button size="sm" variant="outline" className="gap-2" disabled={busy} onClick={downloadPng}>
          <Download className="size-4" /> PNG
        </Button>
      </CardFooter>
    </Card>
  );
}

// One title (magazine or puzzle book): its logo in colour, white or black, made here as SVG or PNG, and the design team's print files.
function TitleCard({ title, pixelWidth, background }: { title: Title; pixelWidth: number; background: string }) {
  const [v, setV] = useState<TitleVariant>("colour");
  const [busy, setBusy] = useState(false);
  const outHeight = Math.round((pixelWidth * title.height) / title.width);
  const run = async (make: () => Promise<void>) => {
    setBusy(true);
    try {
      await make();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.pngFailed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="h-full gap-0 py-0">
      {/* the white version on the dark grey of the brand rules, the others on white */}
      <div className="m-3 mb-0 flex h-32 items-center justify-center overflow-hidden rounded-xl p-5" style={{ background: v === "white" ? "#464649" : "#ffffff" }}>
        <img src={titleUrl(title, v)} alt={title.name} className="max-h-full max-w-full object-contain" />
      </div>
      <CardHeader className="px-4 pt-3">
        <CardTitle>{title.name}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 px-4 pb-3 pt-2">
        <Segmented label={t.variant} options={TITLE_VARIANTS.map((id) => ({ id, label: t.variants[id] }))} value={v} onChange={setV} />
        <p className="text-xs text-muted-foreground">{t.sizeInfo(title.width, title.height)} · PNG {pixelWidth}×{outHeight}</p>
      </CardContent>
      {/* SVG and PNG are made here; PDF is the design team's print file */}
      <CardFooter className="mt-auto grid grid-cols-3 gap-2 px-4 py-3">
        <Button size="sm" className="gap-2" disabled={busy} onClick={() => run(async () => download(new Blob([await titleSvg(title, v)], { type: "image/svg+xml" }), titleFileName(title, v, "svg")))}>
          <Download className="size-4" /> SVG
        </Button>
        <Button size="sm" variant="outline" className="gap-2" disabled={busy} onClick={() => run(async () => download(await titlePng(title, v, pixelWidth, bgColor(background)), titleFileName(title, v, "png", pixelWidth)))}>
          <Download className="size-4" /> PNG
        </Button>
        <Button size="sm" variant="outline" className="gap-2" asChild>
          <a href={titlePrintUrl(title)} title={t.printFilesHint} download>
            <Download className="size-4" /> PDF
          </a>
        </Button>
      </CardFooter>
    </Card>
  );
}

function Logos() {
  const [safe, setSafe] = useState(false);
  const [width, setWidth] = useState(512);
  const [custom, setCustom] = useState("");
  const [background, setBackground] = useState("transparent");
  const [busy, setBusy] = useState(false);
  const pixelWidth = custom && Number(custom) >= 16 && Number(custom) <= 8192 ? Number(custom) : width;

  const zipAll = async () => {
    setBusy(true);
    try {
      download(await logoZip(pixelWidth, bgColor(background)), "ohtuleht-logos.zip");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.pngFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-5 pt-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="safe-zone" className="text-sm font-medium">
                {t.safeZone}
              </Label>
              <p className="text-xs text-muted-foreground">{t.safeZoneHint(brand.clearSpace.ratio)}</p>
            </div>
            <Switch id="safe-zone" checked={safe} onCheckedChange={setSafe} />
          </div>
          <div className="space-y-2">
            <div className="text-sm font-medium">{t.pngSize}</div>
            <div className="flex flex-wrap items-center gap-3">
              <Segmented label={t.pngSize} options={SIZES} value={width} onChange={(w) => { setWidth(w); setCustom(""); }} />
              <div className="flex items-center gap-2">
                <Input aria-label={t.customWidth} placeholder={t.customWidth} inputMode="numeric" className="h-8 w-28" value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, ""))} />
                <span className="text-xs text-muted-foreground">px</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">{t.pngSizeHint}</p>
          </div>
          <div className="space-y-2">
            <div className="text-sm font-medium">{t.pngBackground}</div>
            <Segmented label={t.pngBackground} options={backgrounds()} value={background} onChange={setBackground} />
          </div>
          <Button variant="outline" className="gap-2" disabled={busy} onClick={zipAll}>
            <FileArchive className="size-4" /> {busy ? t.building : t.downloadAll}
          </Button>
          <p className="text-xs text-muted-foreground">{t.downloadAllHint}</p>
        </CardContent>
      </Card>

      {(["wordmark", "logomark"] as const).map((family) => (
        <section key={family} className="space-y-3">
          <h2 className="text-lg font-semibold">{family === "wordmark" ? t.wordmarks : t.logomarks}</h2>
          <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {brand.logos
              .filter((l) => l.family === family)
              .map((l) => (
                <LogoCard key={l.id} logo={l} withSafeZone={safe} pixelWidth={pixelWidth} background={background} />
              ))}
          </div>
        </section>
      ))}
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t.clearSpaceNote}
      </p>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">{t.titlesHeading}</h2>
          <p className="max-w-3xl text-sm text-muted-foreground">{t.titlesIntro}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {brandTitles.map((x) => (
            <TitleCard key={x.id} title={x} pixelWidth={pixelWidth} background={background} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function BrandManual({ tab, onTab }: { tab: BrandTab; onTab: (t: BrandTab) => void }) {
  return (
    <div className="space-y-4">
      <PageHeader icon={Palette} title={t.title} intro={t.intro} />
      <Tabs value={tab} onValueChange={(v) => onTab(v as BrandTab)}>
        <TabsList>
          <TabsTrigger value="colours" className="gap-2">
            <Palette className="size-4" /> {t.tabColours}
          </TabsTrigger>
          <TabsTrigger value="logos" className="gap-2">
            <Shapes className="size-4" /> {t.tabLogos}
          </TabsTrigger>
          <TabsTrigger value="eye" className="gap-2">
            <Eye className="size-4" /> {t.tabEye}
          </TabsTrigger>
          <TabsTrigger value="fonts" className="gap-2">
            <Type className="size-4" /> {t.tabFonts}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="colours" className="pt-3">
          <Colours />
        </TabsContent>
        <TabsContent value="logos" className="pt-3">
          <Logos />
        </TabsContent>
        <TabsContent value="eye" className="pt-3">
          <BrandEye />
        </TabsContent>
        <TabsContent value="fonts" className="pt-3">
          <Fonts />
        </TabsContent>
      </Tabs>
    </div>
  );
}
