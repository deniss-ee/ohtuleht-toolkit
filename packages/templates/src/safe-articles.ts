import { cleanColors, cssUrl, cssValue, num } from "./safe.ts";
import type { ArticlesBannerConfig } from "./types.ts";

// The settings of an articles banner with everything that goes into CSS or tags unescaped cleaned (safe.ts).
export function safeArticles(c: ArticlesBannerConfig): ArticlesBannerConfig {
  const b = c.behavior;
  return {
    ...c,
    primary: cssValue(c.primary),
    theme: { light: cleanColors(c.theme.light), dark: cleanColors(c.theme.dark) },
    header: c.header.type === "image" ? { ...c.header, src: cssUrl(c.header.src) } : c.header,
    ad: c.ad && { ...c.ad, width: num(c.ad.width) },
    behavior: { ...b, delayMs: num(b.delayMs), speedMs: num(b.speedMs) },
  };
}
