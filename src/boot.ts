try {
  if (new URLSearchParams(location.search).has("watchRoyale")) {
    document.title = "Rooftop Royale | Avatars Battleverse";
    await import("./royale/main");
  } else if (new URLSearchParams(location.search).has("kingdom")) {
    document.title = "The Fallen Kingdom | Avatars Battleverse";
    await import("./kingdom/main");
  } else await import("./main");
} catch (error) {
  console.error(error);
  const link = document.createElement("a");
  link.href = location.href;
  link.textContent = "Could not load Battleverse. Tap to retry.";
  link.style.cssText =
    "display:block;margin:15vh auto;text-align:center;color:white;font:20px system-ui";
  document.body.replaceChildren(link);
} finally {
  document.getElementById("bootStyle")?.remove();
}
export {};
