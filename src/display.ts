const root = document.documentElement;
const installed = matchMedia("(display-mode: fullscreen)");
const fullBtn = document.querySelector<HTMLButtonElement>("#full")!;
const hint = document.querySelector<HTMLElement>("#hint")!;
const standalone = matchMedia("(display-mode: standalone)");
export function isFull() {
  return !!document.fullscreenElement || installed.matches;
}
let timer = 0;
export function notify(msg: string) {
  hint.textContent = msg;
  hint.hidden = false;
  clearTimeout(timer);
  timer = window.setTimeout(() => (hint.hidden = true), 4200);
}
async function landscape() {
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (mode: string) => Promise<void>;
    };
    await orientation?.lock?.("landscape");
  } catch {}
}
export async function full(explicit = false, lock = true) {
  if (isFull()) {
    if (lock) void landscape();
    return;
  }
  try {
    if (!document.fullscreenEnabled || !root.requestFullscreen) throw Error();
    await root.requestFullscreen({ navigationUI: "hide" });
    if (lock) void landscape();
  } catch {
    if (explicit) notify("Open in Chrome and install the app for fullscreen.");
  }
}
function sync() {
  fullBtn.textContent = document.fullscreenElement
    ? "Exit fullscreen"
    : installed.matches
      ? "Fullscreen active"
      : "Fullscreen";
  fullBtn.disabled = installed.matches && !document.fullscreenElement;
}
document.addEventListener("fullscreenchange", sync);
installed.addEventListener("change", sync);
sync();
if (
  (standalone.matches || installed.matches) &&
  location.search &&
  !new URLSearchParams(location.search).has("home")
)
  void landscape();
fullBtn.onclick = () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void full(true);
};
document.querySelector<HTMLButtonElement>("#rotate")!.onclick = () =>
  void full(true);
export function prepareOffline() {
  if (import.meta.env.PROD && "serviceWorker" in navigator && isSecureContext)
    void navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .catch(() => notify("Offline mode unavailable."));
}
