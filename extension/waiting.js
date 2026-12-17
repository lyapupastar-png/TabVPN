const t = (key, fallback) => browser.i18n.getMessage(key) || fallback;
document.getElementById("title").textContent = t("waitingTitle", "Tor is connecting");
document.getElementById("text").textContent = t("waitingText", "The page will open automatically once Tor is ready. Nothing is sent without Tor.");
document.getElementById("addr").textContent = new URLSearchParams(location.search).get("u") || "";
