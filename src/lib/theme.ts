/* The theme button (components/theme-switcher.tsx). A new key, so a theme someone picked on the
   earlier site isn't brought back. */
export const THEME_STORAGE_KEY = "shravs-theme-v2";

/* Runs in <head> before first paint (app/layout.tsx), so a saved theme doesn't flash the default first */
export const SET_THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t&&t!=="current")document.documentElement.setAttribute("data-theme",t);}catch(e){}})();`;
