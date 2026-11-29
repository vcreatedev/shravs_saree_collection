/* The site's colour themes. "current" is globals.css :root; the others are <html data-theme="...">
   palettes there. The Studio's Storefront Settings picks the one every visitor starts with, and
   whether the theme button (components/theme-switcher.tsx) lets visitors try the others. */
export const THEMES = [
  { id: "current", name: "Current (Royal Wine)", swatch: ["#64132f", "#c99a3b", "#fff8ec"] },
  { id: "sravs", name: "Sravs Gold (earlier default)", swatch: ["#5a062f", "#8b104e", "#c99738"] },
  { id: "wine", name: "Wine & Gold", swatch: ["#7a1f3d", "#c8a24a", "#1c1210"] },
  { id: "peacock", name: "Royal Peacock", swatch: ["#0d3a40", "#d4af5a", "#fbf8f1"] },
  { id: "aubergine", name: "Imperial Aubergine", swatch: ["#2e0f36", "#d6ad55", "#fbf7f3"] },
  { id: "navy", name: "Navy & Zari Gold", swatch: ["#101a3a", "#d4af55", "#faf7f0"] },
  { id: "kanchi", name: "Kanchi Temple", swatch: ["#3d0b16", "#e0b44f", "#f8f0e1"] },
  { id: "heritage", name: "Heritage", swatch: ["#ff4b1f", "#b8862e", "#1f5a45"] },
  { id: "emerald", name: "Emerald & Gold", swatch: ["#14532d", "#bd9b4f", "#1f5a45"] },
  { id: "blush", name: "Rose & Gold", swatch: ["#b76e79", "#d4a373", "#7d4f5c"] },
  { id: "terracotta", name: "Terracotta & Bronze", swatch: ["#c1440e", "#b8783a", "#4a3728"] },
  { id: "charcoal", name: "Charcoal & Champagne", swatch: ["#8a6d3f", "#cbab55", "#171614"] },
  { id: "midnight", name: "Midnight Wine", swatch: ["#e0536f", "#e0b563", "#1c1214"] },
  { id: "onyx", name: "Onyx & Gold", swatch: ["#e8b64a", "#4a5a4a", "#14120f"] },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const isThemeId = (value: unknown): value is ThemeId => THEMES.some((t) => t.id === value);

/* A new key, so a theme someone picked on the earlier site isn't brought back. */
export const THEME_STORAGE_KEY = "shravs-theme-v2";

/* Runs in <head> before first paint (app/layout.tsx) while the theme button is on, so a visitor's
   own pick replaces the Studio's theme without flashing it first. */
export const SET_THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}"),h=document.documentElement;if(t==="current")h.removeAttribute("data-theme");else if(t)h.setAttribute("data-theme",t);}catch(e){}})();`;
