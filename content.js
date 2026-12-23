(() => {
  const TAG = "__BFL__";
  const collected = new Map();
  let upMid = null;
  let pubdate = null;

  // 主世界 hook.js 通过 postMessage 转发拦截到的评论（隔离世界无法改写页面自己的 fetch/XHR）
  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const msg = event.data;
    if (!msg || msg[TAG] !== true) return;
    if (msg.upMid) upMid = msg.upMid;
    if (msg.pubdate) pubdate = msg.pubdate;
    if (msg.type !== "REPLIES" || !Array.isArray(msg.replies)) return;
    for (const item of msg.replies) {
      if (!item || !item.rpid) continue;
      const rpid = String(item.rpid);
      if (!collected.has(rpid)) collected.set(rpid, item);
    }
  });

  // DedeUserID 是 B 站非 httpOnly 的登录标识，未登录时评论接口不会返回粉丝勋章
  function isLoggedIn() {
    try {
      return /(?:^|;\s*)DedeUserID=/.test(document.cookie);
    } catch (_) {
      return null;
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "GET_COMMENTS") {
      // 向主世界请求一次全量快照，补齐监听器就绪之前已经加载的评论
      try {
        window.postMessage({ [TAG]: true, type: "REQUEST" }, "*");
      } catch (_) {}
      setTimeout(() => {
        sendResponse({
          comments: Array.from(collected.values()),
          upMid,
          pubdate,
          loggedIn: isLoggedIn()
        });
      }, 200);
      return true;
    }

    // 在 B 站页面上下文里主动拉取评论：同源请求，能带上登录 Cookie（粉丝勋章需要）
    if (msg?.type === "START_CRAWL") {
      (async () => {
        const got = await chrome.storage.local.get(BflCrawl.PROGRESS_KEY);
        const cur = got[BflCrawl.PROGRESS_KEY];
        if (cur && cur.status === "running" && Date.now() - (cur.updatedAt || 0) < 6000) {
          sendResponse({ ok: false, error: "已有加载任务在进行中，请等待完成" });
          return;
        }
        sendResponse({ ok: true });
        BflCrawl.run(msg.input, chrome.storage.local);
      })();
      return true;
    }

    return false;
  });
})();