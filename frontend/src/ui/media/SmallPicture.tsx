import { useState, type ImgHTMLAttributes } from "react";

import { smallPictureUrl } from "./smallPictureUrl";

/**
 * An `<img>` for a stored picture shown small (a card, a list row, a gallery tile): it loads the
 * small copy (B-6, `smallPictureUrl`) lazily, and the full picture if no copy can be made.
 */
export function SmallPicture({ src, alt = "", ...rest }: Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const small = smallPictureUrl(src);
  const shown = failed === small ? src : small;
  return (
    <img
      loading="lazy"
      decoding="async"
      draggable={false}
      {...rest}
      src={shown}
      alt={alt}
      onError={shown !== src ? () => setFailed(small) : rest.onError}
    />
  );
}
