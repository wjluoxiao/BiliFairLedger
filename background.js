importScripts("crawl.js");

const PROGRESS_KEY = self.BflCrawl.PROGRESS_KEY;
const STALE_MS = 6000;

// 兜底路径：当前没有可用的 B 站标签页内容脚本时由后台拉取。
// 后台请求受第三方 Cookie 策略影响，可能拿不到粉丝勋章（loggedIn 会如实反映）。
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== "START_CRAWL_BG") return false;

  (async () => {
    const got = await chrome.storage.local.get(PROGRESS_KEY);
    const cur = got[PROGRESS_KEY];
    if (cur && cur.status === "running" && Date.now() - (cur.updatedAt || 0) < STALE_MS) {
      sendResponse({ ok: false, error: "已有加载任务在进行中，请等待完成" });
      return;
    }
    sendResponse({ ok: true });
    self.BflCrawl.run(msg.input, chrome.storage.local);
  })();

  return true;
});
