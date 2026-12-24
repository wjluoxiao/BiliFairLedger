function formatTime(sec) {
  const d = new Date(sec * 1000);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function formatTimeShort(sec) {
  const d = new Date(sec * 1000);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function parseKeywords(text) {
  return String(text || "")
    .split(/[\s|,，]+/)
    .map((k) => k.trim())
    .filter(Boolean);
}

function buildNumberedLedger(comments, {
  dedupeByMid = true,
  padWidth = 3,
  since = null,
  deadline = null,
  keywords = null,
  minChars = null
} = {}) {
  const keys = Array.isArray(keywords) && keywords.length ? keywords : null;

  // 限时 / 字数 / 关键字过滤都放在去重之前：先只保留符合条件的评论，再按 mid 去重（保留最早一条）
  const inWindow = comments.filter((c) => {
    if (since != null && c.ctime < since) return false;
    if (deadline != null && c.ctime > deadline) return false;
    if (minChars != null) {
      const len = Array.from(String(c.content || "")).length;
      if (len < minChars) return false;
    }
    if (keys) {
      const text = String(c.content || "").toLowerCase();
      if (!keys.some((k) => text.includes(k.toLowerCase()))) return false;
    }
    return true;
  });

  const sortedRaw = [...inWindow].sort((a, b) => (a.ctime - b.ctime) || (a.rpid - b.rpid));
  const seen = new Set();
  const filtered = [];

  for (const c of sortedRaw) {
    if (dedupeByMid) {
      if (seen.has(c.mid)) continue;
      seen.add(c.mid);
    }
    filtered.push(c);
  }

  const width = Math.max(padWidth, String(filtered.length).length);
  return filtered.map((c, idx) => ({
    no: String(idx + 1).padStart(width, "0"),
    mid: c.mid,
    uname: c.uname,
    ctime: c.ctime,
    timeText: formatTime(c.ctime),
    timeShort: formatTimeShort(c.ctime),
    rpid: c.rpid,
    content: c.content,
    isFan: c.isFan === true,
    medalName: c.medalName || "",
    medalLevel: c.medalLevel || 0
  }));
}

function pickWinnerBySSE(sseClose, totalCount) {
  if (totalCount <= 0) {
    return { targetNo: null, status: "INVALID", ruleUsed: "有效参与人数为 0" };
  }

  const digitsOnly = String(sseClose).replace(/\D/g, "");
  const last3 = digitsOnly.slice(-3).padStart(3, "0");
  const padWidth = Math.max(3, String(totalCount).length);

  for (let len = 3; len >= 1; len--) {
    const sliceStr = last3.slice(-len);
    const val = parseInt(sliceStr, 10);

    if (val === 0) {
      return { targetNo: null, status: "EMPTY", ruleUsed: `对齐后${len}位为 ${sliceStr}，按规则轮空`, rawDigits: last3 };
    }
    if (val <= totalCount) {
      return { targetNo: String(val).padStart(padWidth, "0"), status: "WIN", ruleUsed: `对齐后${len}位 (${sliceStr})`, rawDigits: last3 };
    }
  }

  return { targetNo: null, status: "EMPTY", ruleUsed: `无匹配编号，轮空 (${last3})`, rawDigits: last3 };
}