const files = import.meta.glob("./locales/*.json", {
  eager: true,
  import: "default",
});
const languages = new Map(Object.values(files).map((row) => [row.code, row]));
const tags = { zh: "zh-Hans", pt: "pt-BR" };
const key = "avatarsai.language";
const $ = (s) => document.querySelector(s);
const select = $("#language");
const order = ["en", "tr", "pt", "es", "ja", "ko", "id", "vi", "zh", "ru"];
const auto = new Option("Automatic", "auto");
select.add(auto);
for (const code of order) {
  const opt = new Option(languages.get(code).language, code);
  opt.lang = tags[code] || code;
  select.add(opt);
}
function preferred() {
  for (const tag of [...(navigator.languages || []), navigator.language]) {
    const code = tag?.toLowerCase().split(/[-_]/)[0];
    if (languages.has(code)) return code;
  }
  return "en";
}
try {
  const saved = localStorage.getItem(key);
  if (languages.has(saved)) select.value = saved;
} catch {}
export let t;
function render() {
  const code = languages.has(select.value) ? select.value : preferred();
  t = languages.get(code);
  document.documentElement.lang = tags[code] || code;
  auto.textContent = t.auto + " · " + t.language;
  select.setAttribute(
    "aria-label",
    {
      en: "Language",
      tr: "Dil",
      pt: "Idioma",
      es: "Idioma",
      ja: "言語",
      ko: "언어",
      id: "Bahasa",
      vi: "Ngôn ngữ",
      zh: "语言",
      ru: "Язык",
    }[code],
  );
  $("#locale").textContent = code.toUpperCase();
  for (const [selector, k] of Object.entries({
    'nav a[href="#home"]': "game",
    'nav a[href="#fighters"]': "fighters",
    'nav a[href="#arenas"]': "arenas",
    'nav a[href="#battle"],#battle small': "how",
    'nav a[href="#community"],footer div:first-of-type strong': "community",
    "header .play,#battle .play": "play",
    ".intro .play": "free",
    ".intro .trailer": "trailer",
    ".intro small": "genre",
    ".intro p": "pitch",
    ".note": "devices",
    "#fighters>small": "roster",
    ".move span": "ultimate",
    "#arenas small": "grounds",
    "#battle p:first-of-type": "rule",
    "#battle p:last-of-type": "modes",
    "#collection p": "nft",
    "footer div:nth-of-type(2) strong": "markets",
    'footer a[href$="about.html"]': "about",
    'footer a[href$=".pdf"]': "paper",
    "footer div:last-child strong": "legal",
    'footer a[href$="privacy.html"]': "privacy",
    'footer a[href$="terms.html"]': "terms",
    "#reset": "reset",
    "#zoom": "zoom",
  }))
    document
      .querySelectorAll(selector)
      .forEach((el) => (el.textContent = t[k]));
  for (const [selector, k] of Object.entries({
    "#fighters": "choose",
    "#arenas": "pick",
    "#battle": "knock",
    "#collection": "collection",
  })) {
    const [start, accent, end] = t[k].split("*");
    const em = document.createElement("em");
    em.textContent = accent;
    $(selector + " h2").replaceChildren(start, em, end);
  }
  for (const [selector, k] of Object.entries({
    "header button": "menu",
    "#left": "left",
    "#right": "right",
    "#game": "model",
    ".cards": "fighters",
    ".cover": "trailer",
    "dialog form button": "close",
    "#lightbox": "art",
    ".browse button:first-child": "previous",
    ".browse button:last-child": "next",
  }))
    document
      .querySelectorAll(selector)
      .forEach((el) => el.setAttribute("aria-label", t[k]));
  $(".art").alt = t.duel;
  $(".cover img").alt = "Battleverse • " + t.gameplay;
  $(".cover strong").textContent = "▶ " + t.trailer + " · 0:24";
  $("#special").textContent = "⚡ " + t.animate;
  $("#finish").textContent = "▶ " + t.cinematic;
}
render();
export function onLanguage(refresh) {
  function apply() {
    render();
    refresh();
  }
  select.onchange = () => {
    try {
      if (select.value === "auto") localStorage.removeItem(key);
      else localStorage.setItem(key, select.value);
    } catch {}
    apply();
  };
  window.addEventListener("languagechange", () => {
    if (select.value === "auto") apply();
  });
}
