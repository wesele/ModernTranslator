(() => {
  const language = new URLSearchParams(location.search).get("ndtLang");
  if (language !== "zh" && language !== "en") return;

  // The portal reads its i18next preference before rendering the first page.
  try {
    localStorage.setItem("i18nextLng", language === "zh" ? "zhCN" : "en");
  } catch {
    // Let the portal use its browser-language fallback if storage is blocked.
  }
})();
