import { useBusy, useJobs, useLatest } from "@/components/editor/useJobs";
import { EditorTop } from "@/components/editor/EditorTop";
import { useRef } from "react";
import { BarDownloads, BarMore } from "@/components/editor/EditorBar";
import { Copy, Download, FlaskConical, ImagePlus, Link2, PanelTop, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { BAR_HEIGHT, headerTextColor, LOGO_HEIGHT, LOGO_MIN } from "@ohtuleht/templates";
import { AutoColorField, ColorField } from "@/components/editor/ColorField";
import { Section } from "@/components/editor/FormParts";
import { DESK_STYLE, DOTS_STYLE } from "@/components/editor/SettingsTabs";
import { SwapFrame } from "@/components/editor/SwapFrame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { headerBar as t, ui } from "@/content";
import { Toggles } from "@/layout/AppShell";
import { useSaveShortcut } from "@/components/editor/useSaveShortcut";
import { copyText } from "@/lib/clipboard";
import { downloadHeaderZip, exampleHeaderDraft, fileToLogo, fileToPicture, headerEmbedCode, headerProblems, renderHeaderPreview, type HeaderDraft } from "@/formats/header/draft";
import { setFile } from "@/lib/files";
import { FullPreview } from "@/components/editor/FullPreview";
import { Hint } from "@/components/editor/Hint";

// The bar is fluid (100% wide), so it is previewed at three real widths.
const widths = () => [
  { label: t.desktop, width: 1248 },
  { label: t.tablet, width: 768 },
  { label: t.phone, width: 375 },
];

// Full-screen editor for the header bar tool.
export function HeaderBarEditor({ draft, onChange, onBack }: { draft: HeaderDraft; onChange: (d: HeaderDraft) => void; onBack: () => void }) {
  const { busy, run: saving } = useBusy();
  const { work } = useJobs<"picture" | "logo">();
  const latest = useLatest(draft);
  const fileInput = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const c = draft.config;
  const set = (patch: Partial<HeaderDraft["config"]>) => onChange({ ...draft, config: { ...c, ...patch } });
  const issues = headerProblems(draft);
  const embed = headerEmbedCode(draft);
  const autoText = headerTextColor({ ...c, textColor: undefined, picture: draft.files.picture ? { src: draft.files.picture.name, avg: draft.files.picture.avg } : undefined });

  const onPicture = async (file: File | undefined) => {
    if (!file) return;
    await work("picture", async () => {
      const picture = await fileToPicture(file);
      const now = latest();
      if (now) onChange({ ...setFile(now, "picture", picture), config: { ...now.config, picture: { src: picture.name, avg: picture.avg } } });
    });
  };
  const onLogo = async (file: File | undefined) => {
    if (!file) return;
    await work("logo", async () => {
      const logo = await fileToLogo(file);
      const now = latest();
      if (now) onChange({ ...setFile(now, "logo", logo), config: { ...now.config, logo: { src: logo.name, height: now.config.logo?.height } } });
    });
  };
  const removeLogo = () => onChange({ ...setFile(draft, "logo", null), config: { ...c, logo: undefined } });
  // Empty = the usual height; otherwise a whole number of pixels, kept between the minimum and the height of the bar.
  const setLogoHeight = (text: string) => {
    const n = Math.round(Number(text));
    set({ logo: { src: draft.files.logo?.name ?? "", height: text.trim() === "" || !Number.isFinite(n) ? undefined : Math.min(BAR_HEIGHT, Math.max(LOGO_MIN, n)) } });
  };
  const removePicture = () => onChange({ ...setFile(draft, "picture", null), config: { ...c, picture: undefined } });

  const download = async () => {
    await saving(() => downloadHeaderZip(draft));
  };

  useSaveShortcut(download, issues.length === 0 && !busy);

  return (
    <div className="ol-fullscreen fixed inset-0 z-40 flex flex-col bg-background">
      <EditorTop
        onBack={onBack}
        backLabel={ui.back}
        title={c.label.trim() || t.untitled}
        subtitle={t.heading}
        status={{ issues, ready: t.ready, done: t.doneText, toFix: ui.toFix, toFixTitle: ui.toFixTitle }}
      >
          <BarMore>
            <FullPreview build={() => renderHeaderPreview(draft, 0)} width={1248} height={46} />
          <Button
            variant="ghost"
            size="sm"
            className="gap-2"
            onClick={() => {
              onChange(exampleHeaderDraft());
              toast.success(t.loadedExample);
            }}
          >
            <FlaskConical className="size-4" />
            <span>{t.tryExample}</span>
          </Button>
          <Toggles />
          </BarMore>
          {/* Downloads of the same rank sit together and look the same */}
          <BarDownloads>
            <Button className="gap-2" disabled={issues.length > 0 || busy} onClick={download} title="Ctrl+S">
            <Download className="size-4" /> {busy ? ui.building : <>{ui.downloadWord}<span className="hidden sm:inline"> {ui.suffixZip}</span></>}
          </Button>
          </BarDownloads>
      </EditorTop>

      <div className="flex-1 overflow-y-auto" style={DOTS_STYLE}>
        <div className="w-full space-y-4 px-3 pb-3 pt-3">
          {/* v2: the bar at its three widths on the same dotted desk as the other editors (full width: a header bar is a wide strip) */}
          <div className="space-y-3 rounded-xl p-4" style={DESK_STYLE}>
            <div>
              <h2 className="text-sm font-semibold">{t.previewTitle}</h2>
              <p className="text-xs text-muted-foreground">{t.previewNote}</p>
            </div>
            {widths().map((w) => (
              <div key={w.width} className="space-y-1">
                <div className="text-xs text-muted-foreground">{w.label}</div>
                <div className="relative overflow-hidden" style={{ width: `min(100%, ${w.width}px)`, height: 46 }}>
                  <SwapFrame build={(id) => renderHeaderPreview(draft, id)} deps={[draft]} width="100%" height={46} title={w.label} />
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Section title={t.barTitle} description={t.barHint} icon={PanelTop} tone="red">
                <div className="space-y-1.5">
                  <Label htmlFor="hb-label">{t.label} <Hint text={t.labelHint} /></Label>
                  <Input id="hb-label" value={c.label} onChange={(e) => set({ label: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hb-href">{t.href} <Hint text={t.hrefHint} /></Label>
                  <Input id="hb-href" placeholder="https://www.ohtuleht.ee/teemalehed/…" value={c.href} onChange={(e) => set({ href: e.target.value })} />
                </div>
                <ColorField label={t.colour} value={c.primary} onChange={(primary) => set({ primary })} />
                <AutoColorField
                  label={t.textColour}
                  value={c.textColor ?? autoText}
                  custom={c.textColor !== undefined}
                  onChange={(textColor) => set({ textColor })}
                  onReset={() => set({ textColor: undefined })}
                />
                <div className="space-y-2">
                  <Label>{t.picture} <Hint text={t.pictureHint} /></Label>
                  <input ref={fileInput} type="file" className="sr-only" aria-label={t.picture} accept="image/png,image/webp,image/svg+xml,image/jpeg" onChange={(e) => onPicture(e.target.files?.[0])} />
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" className="gap-2" onClick={() => fileInput.current?.click()}>
                      <ImagePlus className="size-4" /> {draft.files.picture ? t.pictureChange : t.pictureChoose}
                    </Button>
                    {draft.files.picture && (
                      <Button variant="ghost" size="sm" className="gap-2" onClick={removePicture}>
                        <Trash2 className="size-4" /> {t.pictureRemove}
                      </Button>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>{t.logo} <Hint text={t.logoHint} /></Label>
                  <input ref={logoInput} type="file" className="sr-only" aria-label={t.logo} accept="image/png,image/webp,image/svg+xml,image/jpeg" onChange={(e) => onLogo(e.target.files?.[0])} />
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" className="gap-2" onClick={() => logoInput.current?.click()}>
                      <ImagePlus className="size-4" /> {draft.files.logo ? t.logoChange : t.logoChoose}
                    </Button>
                    {draft.files.logo && (
                      <Button variant="ghost" size="sm" className="gap-2" onClick={removeLogo}>
                        <Trash2 className="size-4" /> {t.logoRemove}
                      </Button>
                    )}
                  </div>
                  {draft.files.logo && (
                    <div className="space-y-1.5">
                      <Label htmlFor="hb-logo-height">{t.logoHeight} <Hint text={t.logoHeightHint(LOGO_HEIGHT, BAR_HEIGHT)} /></Label>
                      <div className="flex items-center gap-2">
                        <Input id="hb-logo-height" type="number" inputMode="numeric" min={LOGO_MIN} max={BAR_HEIGHT} step={1} className="w-28" placeholder={String(LOGO_HEIGHT)} value={c.logo?.height ?? ""} onChange={(e) => setLogoHeight(e.target.value)} />
                        {c.logo?.height !== undefined && (
                          <Button variant="ghost" size="sm" onClick={() => setLogoHeight("")}>
                            {t.logoHeightReset}
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
            </Section>

            <Section title={t.embedTitle} description={t.embedHint} icon={Link2} tone="yellow">
                <ol className="space-y-2 text-sm">
                  {t.embedSteps.map((text, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{i + 1}</span>
                      <span className="pt-0.5">{text}</span>
                    </li>
                  ))}
                </ol>
                <div className="space-y-1.5">
                  <Label htmlFor="hb-embed">{t.embedUrl}</Label>
                  <Input id="hb-embed" placeholder={t.embedPlaceholder} value={draft.local.embedUrl} onChange={(e) => onChange({ ...draft, local: { ...draft.local, embedUrl: e.target.value } })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hb-code">{t.embedCode}</Label>
                  <textarea id="hb-code" readOnly rows={3} value={embed} className="w-full rounded-lg border border-input bg-transparent p-2 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={() => copyText(embed, t.copied)}
                  >
                    <Copy className="size-4" /> {t.copy}
                  </Button>
                </div>
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
}
