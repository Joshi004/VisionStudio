/**
 * The small copy of a stored picture (B-6, UX-031): `/api/media/small/<folder>/<name>` gives the
 * picture at most 720 px wide as a WebP, made once and kept on the server. Cards, list rows and
 * gallery tiles show it; the Lightbox and downloads use the full picture. An address that is not
 * a stored picture (a poster, an outside link, a picture being uploaded) is returned unchanged.
 */
const STORED_PICTURE = /^\/media\/((?:\d+|lab|kit)\/[0-9a-f]{32}\.(?:png|jpe?g|webp))(\?.*)?$/i;

export function smallPictureUrl(src: string): string {
  const found = STORED_PICTURE.exec(src);
  return found ? `/api/media/small/${found[1]}${found[2] ?? ""}` : src;
}
