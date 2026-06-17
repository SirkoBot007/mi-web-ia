/**
 * Theme configuration — visual identity tokens for PropNex CRM.
 * Organic & Earthy palette: deep forest greens, warm amber accent, off-white backgrounds.
 * Fonts: Cabinet Grotesk (headings) + Manrope (body).
 */
export const themeConfig = {
  colors: {
    primary: "175 90% 10%",               // #042F2E deep teal — brand anchor
    primaryForeground: "0 0% 100%",       // white text on primary
    secondary: "30 8% 95%",               // warm light gray — section backgrounds
    secondaryForeground: "20 14% 10%",    // dark text on secondary
    accent: "28 90% 38%",                 // #B45309 warm amber — CTAs, highlights
    accentForeground: "0 0% 100%",        // white text on accent
  },

  fonts: {
    heading: "'Cabinet Grotesk', sans-serif",
    body: "'Manrope', sans-serif",
  },

  borderRadius: "0.75rem",
} as const;
