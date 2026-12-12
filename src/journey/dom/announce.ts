/** Polite screen-reader announcement through one shared, visually hidden live region. */
let region: HTMLElement | null = null;

export function announce(text: string) {
  if (!region?.isConnected) {
    region = document.createElement("div");
    region.setAttribute("aria-live", "polite");
    region.className = "sr-only";
    document.body.appendChild(region);
  }
  region.textContent = "";
  const r = region;
  window.setTimeout(() => {
    r.textContent = text;
  }, 50);
}
