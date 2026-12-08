// Õhtuleht picture sizes, in one place (refactor step 5.1, docs/REFACTOR.md). Picture links carry a size number:
// https://p.ohtuleht.ee/webp/54/i/2026/10/26/x.jpg. 54 suits the desktop cards; 48 is the cropped, higher-resolution
// version for phones; the CMS gives other numbers. The rules here broke once (48 on desktop, November 2026): the tests in
// test/rules.test.ts guard them. The two bookmarks (tools/bookmarklet) cannot import this file and keep their own copy.

export const DESKTOP_SIZE = 54;
export const MOBILE_SIZE = 48;
const sized = (n: number) => `/webp/${n}/`;

// A picture uploaded in the editor is a file inside the zip, named pic-<id>.<ext>; it counts as a valid picture address.
export const OWN_PICTURE = /^pic-[a-z0-9]+\.(?:jpe?g|png|webp|gif)$/i;

// The desktop banner never shows the phone crop: an Õhtuleht picture link with the phone size becomes the desktop size.
export const forDesktop = (url: string) => url.replace(sized(MOBILE_SIZE), sized(DESKTOP_SIZE));

// The mobile banner uses the phone size, applied when the banner is written, so the form keeps the address the person pasted.
export const forMobile = (url: string) => url.replace(/\/webp\/\d+\//, sized(MOBILE_SIZE));

// Any Õhtuleht picture link with the given size. Both forms are accepted: /webp/53/i/... (site) and /53/i/... (CMS); the
// result is always the /webp/NN/ form. A link with no size at all (https://p.ohtuleht.ee/i/...) gets one. Null for anything else.
export function withPictureSize(url: string, size: number): string | null {
  const text = url.trim();
  const any = /\/(?:webp\/)?\d{1,3}\/(?=i\/)/;
  if (any.test(text)) return text.replace(any, sized(size));
  const bare = /^(https?:\/\/p\.ohtuleht\.ee)\/(?=i\/)/;
  return bare.test(text) ? text.replace(bare, `$1${sized(size)}`) : null;
}
