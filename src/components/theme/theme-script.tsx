import { MODE_STORAGE_KEY, THEME_STORAGE_KEY } from "./theme-config";

/**
 * Runs before first paint to apply the saved appearance settings, so the page
 * never flashes the wrong palette while React hydrates.
 */
export function ThemeScript() {
  const script = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}")||"default";var m=localStorage.getItem("${MODE_STORAGE_KEY}")||"system";var d=m==="dark"||(m==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.dataset.theme=t;r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
