import type { Scheme } from "./seeds.ts";

/** On the page's root element: the palette of each scheme, none for Ink (styles/palettes.css). */
export const attributeOf = (scheme: Scheme) => `data-quangthai-${scheme}`;
