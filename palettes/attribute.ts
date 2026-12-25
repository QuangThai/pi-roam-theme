import type { Scheme } from "./seeds.ts";

/** On the page's root element: the palette of each scheme, none for Ink (styles/palettes.css). */
export const attributeOf = (scheme: Scheme) => `data-quangthai-${scheme}`;

/** On the tag that gives the browser's bar the page's colour, made in the page's head and kept by bar-color.ts. */
export const BAR = "data-quangthai-bar";
