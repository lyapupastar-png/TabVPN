// tor-guard.js — VPN-вкладки не ходят в сеть мимо Tor; .onion из обычных вкладок переносится в VPN-контейнер.

const WAITING_PAGE = "waiting.html";
const waitingTabs = new Map();
let waitingPoll = null;

function torUsable() {
  return torStatus.ready && !!torStatus.port;
}

function isNetworkUrl(url) {
  return /^(https?|wss?):/i.test(url || "");
}

function isOnionUrl(url) {
  try {
    return new URL(url).hostname.toLowerCase().endsWith(".onion");
  } catch (err) {
    return false;
  }
}

function startWaitingPoll() {
  if (waitingPoll) return;
  waitingPoll = setInterval(() => {
    if (waitingTabs.size === 0) {
      clearInterval(waitingPoll);
      waitingPoll = null;
      return;
    }
    if (nativePort) {
      try {
        nativePort.postMessage({ command: "status" });
      } catch (err) {}
    }
  }, 2000);
}

function holdTabUntilTor(tabId, url) {
  waitingTabs.set(tabId, url);
  if (typeof clearRetryState === "function") clearRetryState(tabId);
  const page = browser.runtime.getURL(WAITING_PAGE) + "?u=" + encodeURIComponent(url);
  browser.tabs.update(tabId, { url: page }).catch(() => waitingTabs.delete(tabId));
  startWaitingPoll();
}

function releaseWaitingTabs() {
  if (!torUsable()) return;
  for (const [tabId, url] of waitingTabs) {
    waitingTabs.delete(tabId);
    browser.tabs.update(tabId, { url }).catch(() => {});
  }
}

async function moveOnionToVpn(tabId, url) {
  try {
    if (!vpnContainerCookieStoreId) await ensureVpnContainer();
    const tab = await browser.tabs.get(tabId);
    const replace = /^about:(blank|newtab|home)$/i.test(tab.url || "");
    const props = {
      url,
      cookieStoreId: vpnContainerCookieStoreId,
      windowId: tab.windowId,
      index: replace ? tab.index : tab.index + 1,
      active: tab.active,
    };
    if (!replace) props.openerTabId = tab.id;
    await browser.tabs.create(props);
    if (replace) await browser.tabs.remove(tab.id);
  } catch (err) {
    console.error("TabVPN: не удалось перенести .onion в VPN-вкладку —", err);
  }
}

browser.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (!isNetworkUrl(details.url)) return {};
    const inVpn = !!vpnContainerCookieStoreId && details.cookieStoreId === vpnContainerCookieStoreId;

    if (inVpn) {
      if (torUsable()) return {};
      if (details.type === "main_frame" && details.tabId >= 0) {
        console.warn("TabVPN: Tor не готов — страница ждёт, напрямую не открываю:", details.url);
        setTimeout(() => holdTabUntilTor(details.tabId, details.url), 0);
      }
      return { cancel: true };
    }

    if (details.type === "main_frame" && details.tabId >= 0 && !details.incognito && isOnionUrl(details.url)) {
      setTimeout(() => moveOnionToVpn(details.tabId, details.url), 0);
      return { cancel: true };
    }
    return {};
  },
  { urls: ["<all_urls>"] },
  ["blocking"]
);

browser.tabs.onRemoved.addListener((tabId) => {
  waitingTabs.delete(tabId);
});
