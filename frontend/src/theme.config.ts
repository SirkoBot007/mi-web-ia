/**
 * Theme configuration — visual identity tokens for domain conversion.
 *
 * This file is the SOURCE OF TRUTH for the visual identity of this template.
 * The actual runtime styles live as CSS custom properties in `src/index.css`.
 *
 * IMPORTANT: If you change values here, you MUST manually update the
 * corresponding CSS variables in `src/index.css` to match (and vice-versa).
 * There is no build step that syncs them automatically.
 *
 * AGENT CONVERSION GUIDE:
 * - colors: HSL values (no "hsl()" wrapper — shadcn/ui format). Pick a primary
 *   that matches the new brand; accent can differ or match primary.
 * - fonts: Google Fonts or system fonts. Update the <link> in index.html if
 *   switching to a new Google Font family.
 * - borderRadius: controls card/button rounding globally.
 */
export const themeConfig = {
  colors: {
    primary: "163 56% 23%",              // #1a5c4a legal green — domain brand color
    primaryForeground: "0 0% 100%",      // text on primary backgrounds (usually white)
    secondary: "38 30% 93%",             // #f5f0e8 warm cream — page section backgrounds
    secondaryForeground: "220 15% 15%",  // text on secondary backgrounds (dark)
    accent: "163 56% 23%",               // CTA buttons, links — can differ from primary
    accentForeground: "0 0% 100%",       // text on accent backgrounds
  },

  fonts: {
    heading: "'Inter', sans-serif",      // swap for domain's brand typeface
    body: "'Inter', sans-serif",         // can differ from heading for contrast
  },

  borderRadius: "0.75rem",              // global rounding — smaller = more corporate
} as const;
