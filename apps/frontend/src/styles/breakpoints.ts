// styles/breakpoints.ts
// Media queries shared by the layout and the pages, so they all switch at the same widths.

/** Below this the sidebar becomes a drawer opened from the toolbar's menu button. */
export const NARROW_LAYOUT = "(max-width: 900px)";
/** Phone width: single columns, smaller page padding. */
export const PHONE_LAYOUT = "(max-width: 600px)";
/** Wide enough for a page's side column of details next to its main content. */
export const WIDE_LAYOUT = "(min-width: 1280px)";
