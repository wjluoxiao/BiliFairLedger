(function (global) {
  const PAGE_DELAY_MS = 250;
  const MAX_PAGES = 300;
  const PROGRESS_KEY = "crawlProgress";
  const RESULT_KEY = "crawlResult";

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // 注意：fans_detail.medal_id 是「粉丝勋章 id」，不是 UP 主 mid（实测 47830 ≠ 161775300）。
  // 同一评论区里只展示当前 UP 的粉丝勋章，因此用「出现最多的勋章 id」作为本 UP 的勋章标识。
  function pickMedal(member) {
    const fd = member && member.fans_detail;
    if (fd && (fd.medal_id || fd.medal_name)) {
      return { key: String(fd.medal_id || fd.medal_name), name: fd.medal_name || "", level: Number(fd.level || fd.fans_level || 0) };
    }
    const md = member && member.medal;
    if (md && (md.medal_id || md.target_id || md.medal_name)) {
      return { key: String(md.medal_id || md.target_id || ""), name: md.medal_name || "", level: Number(md.level || md.fans_level || 0) };
    }
    return null;
  }

  function toItem(r) {
    if (!r || !r.rpid || !r.member) return null;
    const medal = pickMedal(r.member);
    return {
      rpid: Number(r.rpid),
      mid: String(r.member.mid),
      uname: r.member.uname || "",
      ctime: Number(r.ctime || 0),
      content: (r.content && r.content.message) || "",
      medalKey: medal ? medal.key : "",
      medalName: medal ? medal.name : "",
      medalLevel: medal ? medal.level : 0
    };
  }

  function ingestReplies(map, replies) {
    if (!Array.isArray(replies)) return;
    for (const r of replies) {
      const item = toItem(r);
      if (item && !map.has(item.rpid)) map.set(item.rpid, item);
    }
  }

  function parseVideoInput(text) {
    const s = String(text || "").trim();
    if (!s) return null;
    const bv = s.match(/BV[0-9A-Za-z]{10}/);
    if (bv) return { bvid: bv[0] };
    const av = s.match(/av(\d+)/i);
    if (av) return { aid: av[1] };
    return null;
  }

  async function apiJson(fetchImpl, url) {
    const res = await fetchImpl(url, { credentials: "include" });
    return res.json();
  }

  async function resolveTarget(input, fetchImpl) {
    const direct = parseVideoInput(input);
    if (direct) return direct;
    const s = String(input || "").trim();
    if (/^https?:\/\/(?:www\.)?b23\.tv\//i.test(s)) {
      const res = await fetchImpl(s, { credentials: "include", redirect: "follow" });
      try {
        if (res.body) res.body.cancel();
      } catch (_) {}
      return parseVideoInput(res.url || "");
    }
    return null;
  }

  async function fetchVideoInfo(target, fetchImpl) {
    const q = target.bvid ? `bvid=${target.bvid}` : `aid=${target.aid}`;
    const r = await apiJson(fetchImpl, `https://api.bilibili.com/x/web-interface/view?${q}`);
    if (r.code !== 0) throw new Error(r.message || `view 接口返回 ${r.code}`);
    return {
      aid: r.data.aid,
      bvid: r.data.bvid,
      title: r.data.title || "",
      upMid: String(r.data.owner && r.data.owner.mid),
      pubdate: Number(r.data.pubdate || 0) || null
    };
  }

  async function checkLogin(fetchImpl) {
    try {
      const r = await apiJson(fetchImpl, "https://api.bilibili.com/x/web-interface/nav");
      return r.code === 0 && r.data && r.data.isLogin === true;
    } catch (_) {
      return null;
    }
  }

  async function crawl(input, onProgress, fetchImpl) {
    const f = fetchImpl || global.fetch.bind(global);
    const emit = async (p) => {
      try {
        if (onProgress) await onProgress(p);
      } catch (_) {}
    };

    await emit({ status: "running", phase: "解析链接", page: 0, loaded: 0, total: 0 });

    const target = await resolveTarget(input, f);
    if (!target) throw new Error("无法从输入中识别 BV 号 / av 号");

    const info = await fetchVideoInfo(target, f);
    const loggedIn = await checkLogin(f);
    const base = { phase: "加载评论", title: info.title, bvid: info.bvid, upMid: info.upMid, loggedIn };
    await emit({ ...base, status: "running", page: 0, loaded: 0, total: 0 });

    const items = new Map();
    let next = 0;
    let page = 0;
    let total = 0;
    let truncated = false;

    while (page < MAX_PAGES) {
      const url =
        `https://api.bilibili.com/x/v2/reply/main?type=1&oid=${info.aid}` +
        `&mode=2&next=${next}&plat=1&web_location=1315875`;
      const r = await apiJson(f, url);
      if (r.code !== 0) throw new Error(r.message || `评论接口返回 ${r.code}`);

      const data = r.data || {};
      if (page === 0) total = (data.cursor && data.cursor.all_count) || 0;
      ingestReplies(items, data.replies);
      ingestReplies(items, data.top_replies);
      page++;

      await emit({ ...base, status: "running", page, loaded: items.size, total });

      const cursor = data.cursor || {};
      if (cursor.is_end || cursor.next == null || cursor.next === next) break;
      if (!data.replies || !data.replies.length) break;
      next = cursor.next;
      if (page >= MAX_PAGES) {
        truncated = true;
        break;
      }
      await sleep(PAGE_DELAY_MS);
    }

    const medalCounts = new Map();
    for (const item of items.values()) {
      if (item.medalKey) medalCounts.set(item.medalKey, (medalCounts.get(item.medalKey) || 0) + 1);
    }
    let sectionKey = "";
    let best = 0;
    for (const [key, n] of medalCounts) {
      if (n > best) {
        best = n;
        sectionKey = key;
      }
    }

    const comments = Array.from(items.values(), (item) => {
      const { medalKey, ...rest } = item;
      return { ...rest, isFan: !!medalKey && (medalKey === sectionKey || medalKey === info.upMid) };
    });

    return {
      comments,
      upMid: info.upMid,
      pubdate: info.pubdate,
      loggedIn,
      title: info.title,
      bvid: info.bvid,
      total,
      pages: page,
      truncated
    };
  }

  // 把进度与结果写入指定的 chrome.storage 区域，供 popup 订阅
  async function run(input, storage) {
    const setProgress = (p) => storage.set({ [PROGRESS_KEY]: { ...p, updatedAt: Date.now() } });
    await storage.remove(RESULT_KEY);
    try {
      const result = await crawl(input, async (p) => { await setProgress(p); });
      await storage.set({ [RESULT_KEY]: { ...result, updatedAt: Date.now() } });
      await setProgress({
        status: "done",
        phase: "完成",
        title: result.title,
        bvid: result.bvid,
        upMid: result.upMid,
        loggedIn: result.loggedIn,
        page: result.pages,
        loaded: result.comments.length,
        total: result.total,
        truncated: result.truncated
      });
      return result;
    } catch (err) {
      await setProgress({ status: "error", phase: "失败", message: String((err && err.message) || err) });
      return null;
    }
  }

  global.BflCrawl = { crawl, run, parseVideoInput, PROGRESS_KEY, RESULT_KEY };
})(typeof self !== "undefined" ? self : this);
