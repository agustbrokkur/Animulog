// GlobalStyle.ts
// The one place the theme's tokens are defined. Components use these variables rather than raw values.
import { createGlobalStyle } from "styled-components";

export const GlobalStyle = createGlobalStyle`
  :root {
    /* The app is dark only, so native scrollbars and form controls stay dark on a light-mode OS too */
    color-scheme: dark;

    /* backgrounds */
    --bg: #0d0d0f;
    --bg-2: #141416;
    --bg-3: #1c1c1f;
    --bg-4: #242428;

    /* borders */
    --border: #2a2a2e;
    --border-bright: #3a3a40;

    /* text */
    --text: #e8e8ec;
    /* Secondary text. Readable on every background (about 5:1 on --bg-3). */
    --text-dim: #8888a0;
    /* Decoration only: borders, separators, disabled controls. Too faint for text you need to read. */
    --text-dimmer: #55555f;
    /* Text on a filled coloured button, e.g. the brand red */
    --text-on-color: #ffffff;

    /* layout */
    --sidebar-w: 240px;
    --toolbar-h: 60px;

    /* corner radii */
    --radius-sm: 4px;
    --radius: 6px;
    --radius-lg: 10px;
    --radius-pill: 999px;

    /* fonts: Bebas Neue (self-hosted, see main.tsx) for the logo, page titles and big numbers; the system sans for everything else */
    --font-display: "Bebas Neue", Impact, "Arial Narrow", sans-serif;
    --font-body: system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    --font-mono: ui-monospace, "Cascadia Mono", Consolas, monospace;

    /* type scale */
    --font-size-xs: 12px;
    --font-size-sm: 14px;
    --font-size-md: 16px;
    --font-size-lg: 20px;
    --font-size-xl: 28px;
    /* Bebas Neue is narrow, so it needs more size than the body font to read at the same weight */
    --font-size-display: 44px;
    /* Headline numbers on the Statistics page */
    --font-size-display-large: 56px;

    /* brand + domain colors */
    --color-brand: #E8473F;
    --color-brand-dim: rgba(232, 71, 63, 0.15);
    /* Destructive actions (Delete). Kept apart from the brand red so a Delete button doesn't look like the main action. */
    --color-danger: #f87171;
    --color-danger-dim: rgba(248, 113, 113, 0.12);
    /* A filled Delete button, dark enough for white text */
    --color-danger-strong: #c03535;
    /* Keyboard focus rings */
    --color-focus: #378ADD;

    --color-group-watching: #378ADD;
    --color-group-backlog: #EF9F27;
    --color-group-watched: #5DCAA5;
    --color-group-other: #5B5FC7;

    --color-status-unsorted: #9a9aae;
    --color-status-backlog: #fbbf24;
    --color-status-watching: #378ADD;
    --color-status-on-hold: #c084fc;
    --color-status-watched: #5DCAA5;
    --color-status-dropped: #f87171;

    --color-media-film: #7F77DD;
    --color-media-tv: #1D9E75;
    --color-media-ova: #D4537E;
    --color-media-special: #FAC775;
    --color-media-other: #3FB6C7;

    --color-accent: #f0a04a;
    --color-accent-dim: rgba(240, 160, 74, 0.12);
    /* Community (AniList) scores and favorite stars */
    --color-gold: #f5c842;
    --color-gold-dim: rgba(245, 200, 66, 0.15);
    --color-green: #4caf7d;
    --color-green-dim: rgba(76, 175, 125, 0.12);
    --color-blue: #5b8cdd;
    --color-blue-dim: rgba(91, 140, 221, 0.12);
    --color-purple: #9b72cf;
    --color-purple-dim: rgba(155, 114, 207, 0.12);
    /* Genre chips: a lighter purple, readable as text on dark */
    --color-genre: #c4a5ee;

    /* Overlays on top of cover art */
    --scrim: rgb(0 0 0 / 0.75);
    --scrim-strong: rgb(0 0 0 / 0.8);
    --glass: rgb(255 255 255 / 0.12);
    --glass-hover: rgb(255 255 255 / 0.2);
    --shadow-menu: 0 8px 24px rgb(0 0 0 / 0.4);
    /* Behind dialogs and the sidebar drawer */
    --backdrop: rgb(0 0 0 / 0.6);
    --shadow-dialog: 0 24px 64px rgb(0 0 0 / 0.6);
  }

  html, body, #root {
    height: 100%;
    background: var(--bg);
    color: var(--text);
    font-family: var(--font-body);
    font-size: var(--font-size-md);
    line-height: 1.5;
    font-synthesis: none;
    text-rendering: optimizeLegibility;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  a {
    color: inherit;
  }

  h1, h2 {
    color: var(--text);
  }

  :focus-visible {
    outline-color: var(--color-focus);
  }
`;
