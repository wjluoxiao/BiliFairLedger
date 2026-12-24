const PROGRESS_KEY = "crawlProgress";
const RESULT_KEY = "crawlResult";

const state = {
  raw: [],
  ledger: [],
  result: null,
  winner: null,
  upMid: null,
  pubdate: null,
  loggedIn: null,
  loaded: false,
  dedupe: true,
  limitOn: false,
  limitHours: 24,
  keywordOn: false,
  keywordText: "",
  wordCountOn: false,
  minChars: 10
};

const el = (id) => document.getElementById(id);

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function setStatus(text, kind) {
  const pill = el("statusPill");
  pill.textContent = text;
  pill.className = "pill" + (kind ? " " + kind : "");
}

function setHint(text) {
  el("hint").textContent = text || "";
}

function showVideoTitle(title) {
  const t = el("videoTitle");
  if (!title) {
    t.hidden = true;
    return;
  }
  t.hidden = false;
  t.textContent = title;
  t.title = title;
}

function limitDeadline() {
  if (!state.limitOn || !state.pubdate) return null;
  return state.pubdate + state.limitHours * 3600;
}

function recompute() {
  state.ledger = buildNumberedLedger(state.raw, {
    dedupeByMid: state.dedupe,
    since: state.limitOn && state.pubdate ? state.pubdate : null,
    deadline: limitDeadline(),
    keywords: state.keywordOn ? parseKeywords(state.keywordText) : null,
    minChars: state.wordCountOn ? state.minChars : null
  });
  state.result = null;
  state.winner = null;
  render();
}

function render() {
  const total = state.ledger.length;
  const fans = state.ledger.filter((r) => r.isFan).length;
  el("statTotal").textContent = state.loaded ? total : "–";
  el("statFans").textContent = state.loaded ? fans : "–";
  el("statRange").textContent = state.loaded && total
    ? `${state.ledger[0].no} – ${state.ledger[total - 1].no}`
    : "–";
  renderTable();
  renderResult();
}

function renderTable() {
  const tbody = el("tbody");
  const empty = el("empty");
  const scroller = el("tableScroll");

  if (!state.loaded) {
    tbody.innerHTML = "";
    scroller.hidden = true;
    empty.hidden = false;
    empty.textContent = "尚未读取评论";
    return;
  }
  if (!state.ledger.length) {
    tbody.innerHTML = "";
    scroller.hidden = true;
    empty.hidden = false;
    empty.textContent = state.limitOn || state.keywordOn || state.wordCountOn
      ? "当前条件下没有符合条件的评论"
      : "没有可用评论";
    return;
  }

  scroller.hidden = false;
  empty.hidden = true;
  tbody.innerHTML = state.ledger.map((r) => {
    const win = state.result && state.result.targetNo === r.no ? "win" : "";
    const badge = r.isFan
      ? `<span class="badge fan" title="${esc(
        r.medalName ? `${r.medalName} Lv.${r.medalLevel}` : "本 UP 粉丝勋章"
      )}">粉丝</span>`
      : "";
    return `<tr class="${win}">
      <td class="no">${esc(r.no)}</td>
      <td class="user"><div><span class="name" title="${esc(r.uname)}">${esc(r.uname)}</span>${badge}</div></td>
      <td class="mid">${esc(r.mid)}</td>
      <td class="time" title="${esc(r.timeText)}">${esc(r.timeShort)}</td>
      <td class="colContent"><span class="msg" title="${esc(r.content)}">${esc(r.content)}</span></td>
    </tr>`;
  }).join("");

  const winRow = tbody.querySelector("tr.win");
  if (winRow) winRow.scrollIntoView({ block: "nearest" });
}

function renderResult() {
  const banner = el("resultBanner");
  const actions = el("winnerActions");
  const verifyOut = el("verifyOut");
  const r = state.result;

  if (!r) {
    banner.hidden = true;
    actions.hidden = true;
    verifyOut.hidden = true;
    verifyOut.innerHTML = "";
    return;
  }

  banner.hidden = false;
  verifyOut.hidden = true;
  verifyOut.innerHTML = "";

  if (r.status === "WIN") {
    const w = state.ledger.find((x) => x.no === r.targetNo) || null;
    state.winner = w;
    banner.className = "banner";
    banner.innerHTML = `<span class="bigNo">${esc(r.targetNo)}</span>
      <div><b>中奖编号</b><span>${esc(r.ruleUsed)}</span>${
        w ? `<span class="winnerMeta">${esc(w.uname)} · ID ${esc(w.mid)}</span>` : ""
      }</div>`;
    actions.hidden = !w;
    return;
  }

  state.winner = null;
  actions.hidden = true;
  banner.className = "banner empty";
  banner.innerHTML = `<span class="bigNo">${r.status === "EMPTY" ? "轮空" : "无效"}</span>
    <div><b>${r.status === "EMPTY" ? "本轮轮空" : "无法开奖"}</b><span>${esc(r.ruleUsed)}</span></div>`;
}

function formatClock(sec) {
  const d = new Date(sec * 1000);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function describeAfterLoad() {
  if (!state.raw.length) {
    return "还没抓到评论：先打开评论区并向下滚动加载，再点一次读取";
  }
  const parts = [];
  if (state.keywordOn) {
    const keys = parseKeywords(state.keywordText);
    parts.push(keys.length ? `关键字：仅保留包含「${keys.join("」或「")}」的评论` : "关键字：未填写，不生效");
  }
  if (state.limitOn) {
    if (!state.pubdate) {
      parts.push("限时：未获取到视频发布时间，过滤无法生效");
    } else {
      const deadline = state.pubdate + state.limitHours * 3600;
      parts.push(
        `限时：仅统计视频发布（${formatClock(state.pubdate)}）后 ${state.limitHours} 小时内的评论，截止 ${formatClock(deadline)}`
      );
    }
  }
  if (state.wordCountOn) {
    parts.push(`字数：仅保留不少于 ${state.minChars} 字的评论`);
  }
  return parts.join("；");
}

function setCrawlRunning(on) {
  el("crawlBtn").disabled = on;
  el("crawlBtn").textContent = on ? "加载中…" : "加载";
}

function showCrawlBar(loaded, total) {
  el("crawlBar").hidden = false;
  const pct = total > 0 ? Math.min(100, Math.max(4, Math.round((loaded / total) * 100))) : 8;
  el("crawlBarFill").style.width = pct + "%";
}

// ---------- 当前页（零请求拦截）----------

// 整页/悬浮窗模式下「当前标签」是扩展页面本身，需要跨所有窗口找 B 站标签
async function findBiliTab() {
  const tabs = await chrome.tabs.query({});
  const bili = tabs.filter((t) => t.url && t.url.includes("bilibili.com"));
  return bili.find((t) => t.active) || bili[0] || null;
}

el("loadBtn").onclick = async () => {
  const tab = await findBiliTab();
  if (!tab || tab.id == null) {
    setHint("没有找到 B 站标签页：请先打开一个 B 站视频页");
    return;
  }

  setStatus("读取中…");
  chrome.tabs.sendMessage(tab.id, { type: "GET_COMMENTS" }, (res) => {
    if (chrome.runtime.lastError || !res) {
      setStatus("未连接", "bad");
      setHint("无法连接页面脚本：请在扩展管理页重新加载本扩展，然后刷新 B 站页面");
      return;
    }

    state.raw = res.comments || [];
    state.upMid = res.upMid || null;
    state.pubdate = res.pubdate || null;
    state.loggedIn = res.loggedIn;
    state.loaded = true;

    recompute();
    showVideoTitle("");
    setStatus(`已读取 ${state.raw.length} 条`, state.raw.length ? "ok" : "");
    setHint(describeAfterLoad());
  });
};

// ---------- 链接加载（后台主动分页拉取）----------

el("crawlBtn").onclick = async () => {
  const input = el("linkInput").value.trim();
  if (!input) {
    setHint("请先粘贴视频链接或 BV 号");
    return;
  }

  const got = await chrome.storage.local.get(PROGRESS_KEY);
  const cur = got[PROGRESS_KEY];
  if (cur && cur.status === "running" && Date.now() - (cur.updatedAt || 0) < 6000) {
    setHint("已有加载任务在进行中，请等待完成");
    return;
  }

  setHint("");
  const tab = await findBiliTab();

  if (tab && tab.id != null) {
    // 优先走 B 站页面上下文：同源请求能带登录 Cookie，粉丝勋章数据才完整
    chrome.tabs.sendMessage(tab.id, { type: "START_CRAWL", input }, (res) => {
      if (!chrome.runtime.lastError && res && res.ok) {
        startCrawlUI();
        return;
      }
      if (res && res.ok === false && res.error) {
        setStatus("加载失败", "bad");
        setHint(res.error);
        return;
      }
      dispatchToBackground(input);
    });
    return;
  }
  dispatchToBackground(input);
};

function startCrawlUI() {
  setCrawlRunning(true);
  showCrawlBar(0, 0);
  setStatus("解析链接…");
}

function dispatchToBackground(input) {
  chrome.runtime.sendMessage({ type: "START_CRAWL_BG", input }, (res) => {
    if (chrome.runtime.lastError || !res || !res.ok) {
      setCrawlRunning(false);
      setStatus("加载失败", "bad");
      setHint((res && res.error) || "无法启动加载任务：请在扩展管理页重新加载本扩展");
      return;
    }
    startCrawlUI();
  });
}

function handleProgress(p) {
  if (!p) return;

  if (p.status === "running") {
    if (Date.now() - (p.updatedAt || 0) > 6000) {
      setCrawlRunning(false);
      el("crawlBar").hidden = true;
      setStatus("已中断", "bad");
      setHint("加载任务已中断，请重新点击「加载」");
      return;
    }
    setCrawlRunning(true);
    if (p.title) showVideoTitle(p.title);
    showCrawlBar(p.loaded || 0, p.total || 0);
    setStatus(`加载中 ${p.loaded || 0}${p.total ? "/" + p.total : ""}`);
    setHint(p.page ? `正在加载第 ${p.page} 页评论…` : `正在${p.phase || "解析链接"}…`);
    return;
  }

  setCrawlRunning(false);
  el("crawlBar").hidden = true;

  if (p.status === "error") {
    setStatus("加载失败", "bad");
    setHint(p.message || "加载失败");
  }
}

function applyCrawlResult(r) {
  if (!r) return;
  state.raw = r.comments || [];
  state.upMid = r.upMid || null;
  state.pubdate = r.pubdate || null;
  state.loggedIn = r.loggedIn ?? null;
  state.loaded = true;

  recompute();
  if (r.title) showVideoTitle(r.title);
  setStatus(`已加载 ${state.raw.length} 条`, state.raw.length ? "ok" : "");

  let hint = describeAfterLoad();
  if (r.truncated) {
    hint = `评论较多，已加载前 ${r.pages} 页（${state.raw.length} 条）` + (hint ? `；${hint}` : "");
  }
  setHint(hint);
}

const RESULT_TTL_MS = 6 * 60 * 60 * 1000;

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes[RESULT_KEY]) applyCrawlResult(changes[RESULT_KEY].newValue);
  if (changes[PROGRESS_KEY]) handleProgress(changes[PROGRESS_KEY].newValue);
});

chrome.storage.local.get([PROGRESS_KEY, RESULT_KEY], (d) => {
  const saved = d[RESULT_KEY];
  if (saved && (!saved.updatedAt || Date.now() - saved.updatedAt < RESULT_TTL_MS)) {
    applyCrawlResult(saved);
  }
  if (d[PROGRESS_KEY]) handleProgress(d[PROGRESS_KEY]);
});

// ---------- 过滤开关 / 开奖 / 导出 ----------

el("dedupe").onchange = (e) => {
  state.dedupe = e.target.checked;
  recompute();
  setHint(describeAfterLoad());
};

el("limitOn").onchange = (e) => {
  state.limitOn = e.target.checked;
  el("limitHours").disabled = !state.limitOn;
  recompute();
  setHint(describeAfterLoad());
};

el("limitHours").oninput = (e) => {
  const hours = Number(e.target.value);
  if (!Number.isFinite(hours) || hours <= 0) return;
  state.limitHours = hours;
  recompute();
  setHint(describeAfterLoad());
};

el("keywordOn").onchange = (e) => {
  state.keywordOn = e.target.checked;
  el("keywordInput").disabled = !state.keywordOn;
  if (state.keywordOn && !el("keywordInput").value) el("keywordInput").focus();
  recompute();
  setHint(describeAfterLoad());
};

el("keywordInput").oninput = (e) => {
  state.keywordText = e.target.value;
  recompute();
  setHint(describeAfterLoad());
};

el("wordCountOn").onchange = (e) => {
  state.wordCountOn = e.target.checked;
  el("wordCountMin").disabled = !state.wordCountOn;
  recompute();
  setHint(describeAfterLoad());
};

el("wordCountMin").oninput = (e) => {
  const n = Number(e.target.value);
  if (!Number.isFinite(n) || n <= 0) return;
  state.minChars = n;
  recompute();
  setHint(describeAfterLoad());
};

el("calcBtn").onclick = () => {
  const sse = el("sseInput").value.trim();
  if (!/\d/.test(sse)) {
    el("sseSource").textContent = "请先选择交易日自动取收盘，或手工填写上证收盘点位";
    return;
  }
  state.result = pickWinnerBySSE(sse, state.ledger.length);
  render();
};

// ---------- 中奖者核验 / 私信 ----------

el("verifyBtn").onclick = () => {
  const w = state.winner;
  if (!w) return;
  const out = el("verifyOut");
  out.hidden = false;

  const fanLine = w.isFan
    ? `<div class="ok">✓ 粉丝：是（${esc(w.medalName ? `${w.medalName} Lv.${w.medalLevel}` : "本 UP 粉丝勋章")}）</div>`
    : `<div class="no">✗ 粉丝：否（快照中没有本 UP 的粉丝勋章）</div>`;

  out.innerHTML =
    `<div class="dim">核验对象：${esc(w.uname)} · ID ${esc(w.mid)} · 评论于 ${esc(w.timeText)}</div>` +
    fanLine +
    `<div class="dim">— 点赞 / 投币 / 收藏：B 站无公开查询接口（需签名的个人空间接口不稳定），已放弃核验</div>`;
};


el("exportBtn").onclick = () => {
  const rows = [
    ["编号", "UID", "昵称", "是否粉丝", "粉丝勋章", "发布时间", "rpid", "评论内容"],
    ...state.ledger.map((r) => [
      r.no,
      r.mid,
      r.uname,
      r.isFan ? "是" : "否",
      r.medalName ? `${r.medalName} Lv.${r.medalLevel}` : "",
      r.timeText,
      r.rpid,
      r.content
    ])
  ];
  const csv = "\uFEFF" + rows
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  chrome.downloads.download({ url, filename: "bili_lottery_ledger.csv" });
};

function closePopup() {
  try {
    window.close();
  } catch (_) {}
}

el("openTabBtn").onclick = () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("popup.html") });
  closePopup();
};

el("openWinBtn").onclick = () => {
  chrome.windows.create({
    url: chrome.runtime.getURL("popup.html"),
    type: "popup",
    width: 1040,
    height: 800
  });
  closePopup();
};

// ---------- 上证收盘（按日期自动对齐）----------

let sseReqId = 0;

function shiftDate(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function fetchEastmoneySse(beg, end) {
  const url =
    "https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=1.000001" +
    "&ut=fa5fd1943c7b386f172d6893dbfba10b&fields1=f1,f2&fields2=f51,f53" +
    `&klt=101&fqt=1&beg=${beg}&end=${end}`;
  try {
    const res = await fetch(url);
    const json = await res.json();
    const klines = (json && json.data && json.data.klines) || [];
    if (!klines.length) return null;
    const last = klines[klines.length - 1].split(",");
    return { date: last[0], close: last[1], source: "东方财富" };
  } catch (_) {
    return null;
  }
}

async function fetchTencentSse(from, to) {
  const url = `https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=sh000001,day,${from},${to},20,qfq`;
  try {
    const res = await fetch(url);
    const json = await res.json();
    const rows = json && json.data && json.data.sh000001 && json.data.sh000001.day;
    if (!rows || !rows.length) return null;
    const last = rows[rows.length - 1];
    const close = Number(last[2]);
    return {
      date: last[0],
      close: Number.isFinite(close) ? close.toFixed(2) : String(last[2]),
      source: "腾讯行情"
    };
  } catch (_) {
    return null;
  }
}

async function fetchSinaSse(from, to) {
  const url =
    "https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/" +
    "CN_MarketData.getKLineData?symbol=sh000001&scale=240&ma=no&datalen=250";
  try {
    const res = await fetch(url);
    const rows = JSON.parse(await res.text());
    if (!Array.isArray(rows) || !rows.length) return null;
    const hit = rows.filter((r) => r.day >= from && r.day <= to);
    if (!hit.length) return null;
    const last = hit[hit.length - 1];
    const close = Number(last.close);
    return {
      date: last.day,
      close: Number.isFinite(close) ? close.toFixed(2) : String(last.close),
      source: "新浪财经"
    };
  } catch (_) {
    return null;
  }
}

async function fillSseByDate(date) {
  if (!date) return;
  const reqId = ++sseReqId;
  const from = shiftDate(date, -20);
  el("sseSource").textContent = `正在获取 ${date} 上证指数收盘…`;

  const quotes = (await Promise.all([
    fetchEastmoneySse(from.replace(/-/g, ""), date.replace(/-/g, "")),
    fetchTencentSse(from, date),
    fetchSinaSse(from, date)
  ])).filter(Boolean);

  if (reqId !== sseReqId) return;
  if (!quotes.length) {
    el("sseSource").textContent = "未获取到该日期附近的行情，请手动填写收盘点位";
    return;
  }

  const exact = quotes.find((q) => q.date === date);
  const usedDate = exact ? date : quotes.map((q) => q.date).sort().pop();
  const onDate = quotes.filter((q) => q.date === usedDate);
  const primary = onDate.find((q) => q.source === "东方财富") || onDate[0];
  const closes = [...new Set(onDate.map((q) => q.close))];

  el("sseInput").value = primary.close;

  const line = exact
    ? `${usedDate} 收盘 ${primary.close}`
    : `${date} 无行情（非交易日），已对齐最近交易日 ${usedDate} 收盘 ${primary.close}`;
  const check = closes.length > 1
    ? `⚠ 多源不一致：${onDate.map((q) => `${q.source} ${q.close}`).join(" / ")}`
    : onDate.length > 1
      ? `${onDate.map((q) => q.source).join(" / ")} 交叉核对一致`
      : `仅单一数据源（${primary.source}），未获交叉核对`;

  el("sseSource").textContent = `${line} · ${check}`;
}

el("dateInput").onchange = () => fillSseByDate(el("dateInput").value);
