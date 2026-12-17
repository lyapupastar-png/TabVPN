const t = (key, fallback) => browser.i18n.getMessage(key) || fallback;
document.getElementById("title").textContent = t("waitingTitle", "Tor is connecting");
document.getElementById("text").textContent = t("waitingText", "The page will open automatically once Tor is ready. Nothing is sent without Tor.");
document.getElementById("addr").textContent = new URLSearchParams(location.search).get("u") || "";

// Если Tor отвечает долго — объясняем это и даём кнопку, а не оставляем
// вечное "подключается" без причины. Кнопка не открывает страницу
// без Tor: она только просит расширение разбудить Tor.
setTimeout(() => {
  document.getElementById("slow").textContent = t("waitingSlow", "Tor is taking longer than usual. TabVPN is nudging it awake — this usually takes a few seconds.");
  document.getElementById("slow").hidden = false;
  const retry = document.getElementById("retry");
  retry.textContent = t("waitingRetry", "Wake Tor again");
  retry.hidden = false;
  retry.addEventListener("click", () => {
    browser.runtime.sendMessage({ type: "tabvpn-wake-tor" }).catch(() => {});
  });
}, 15000);
