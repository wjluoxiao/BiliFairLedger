(() => {
  const TAG = "__BFL__";
  const seen = new Map();
  let upMid = null;
  let pubdate = null;

  // 视频发布时间（秒），用于「限时」过滤
  function resolvePubdate() {
    if (pubdate) return pubdate;
    try {
      const st = window.__INITIAL_STATE__;
      const p = st && st.videoData && st.videoData.pubdate;
      if (p) pubdate = Number(p);
    } catch (_) {}
    return pubdate;
  }

  // 当前视频 UP 主 mid（用于比对粉丝勋章）。优先取评论接口响应里的 upper，退回页面初始状态
  function resolveUpMid(data) {
    if (upMid) return upMid;
    const fromPayload = data && data.upper && data.upper.mid;
    if (fromPayload) return (upMid = String(fromPayload));
    try {
      const st = window.__INITIAL_STATE__;
      const fromState =
        (st && st.videoData && st.videoData.owner && st.videoData.owner.mid) ||
        (st && st.upData && st.upData.mid);
      if (fromState) upMid = String(fromState);
    } catch (_) {}
    return upMid;
  }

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

  const medalCounts = new Map();
  let sectionMedalKey = "";

  function refreshSectionKey() {
    let key = "";
    let best = 0;
    for (const [k, n] of medalCounts) {
      if (n > best) {
        best = n;
        key = k;
      }
    }
    sectionMedalKey = key;
  }

  // 内部保存 medalKey，发送时再按当前本 UP 勋章判定 isFan（本 UP 勋章可能晚于首批评论才出现）
  function toWire(item) {
    const isFan =
      !!item.medalKey && (item.medalKey === sectionMedalKey || item.medalKey === upMid);
    return {
      rpid: item.rpid,
      mid: item.mid,
      uname: item.uname,
      ctime: item.ctime,
      content: item.content,
      isFan,
      medalName: item.medalName,
      medalLevel: item.medalLevel
    };
  }

  function isReplyUrl(url) {
    return typeof url === "string" && url.includes("/x/v2/reply");
  }

  function ingest(replies) {
    if (!Array.isArray(replies)) return;
    const fresh = [];
    for (const r of replies) {
      if (!r || !r.rpid || !r.member) continue;
      const rpid = String(r.rpid);
      if (seen.has(rpid)) continue;
      const medal = pickMedal(r.member);
      const item = {
        rpid: Number(r.rpid),
        mid: String(r.member.mid),
        uname: r.member.uname || "",
        ctime: Number(r.ctime || 0),
        content: (r.content && r.content.message) || "",
        medalKey: medal ? medal.key : "",
        medalName: medal ? medal.name : "",
        medalLevel: medal ? medal.level : 0
      };
      if (item.medalKey) {
        medalCounts.set(item.medalKey, (medalCounts.get(item.medalKey) || 0) + 1);
        refreshSectionKey();
      }
      seen.set(rpid, item);
      fresh.push(item);
    }
    if (fresh.length) {
      window.postMessage(
        { [TAG]: true, type: "REPLIES", replies: fresh.map(toWire), upMid, pubdate: resolvePubdate() },
        "*"
      );
    }
  }

  function collectFromPayload(payload) {
    const data = payload && payload.data;
    if (!data) return;
    resolveUpMid(data);
    resolvePubdate();
    // 新版 /x/v2/reply/wbi/main 与旧版 /x/v2/reply 都返回 replies；
    // top_replies 与 top.upper 是置顶/热评，可能与 replies 重复，靠 rpid 幂等去重
    ingest(data.replies);
    ingest(data.top_replies);
    if (data.top) {
      ingest(data.top.upper ? [data.top.upper] : null);
    }
  }

  const rawFetch = window.fetch;
  window.fetch = function (...args) {
    const promise = rawFetch.apply(window, args);
    try {
      const input = args[0];
      const url = typeof input === "string" ? input : input && input.url ? input.url : "";
      if (isReplyUrl(url)) {
        promise.then(
          (res) => {
            try {
              res.clone().json().then(collectFromPayload, () => {});
            } catch (_) {}
          },
          () => {}
        );
      }
    } catch (_) {}
    return promise;
  };

  const rawOpen = XMLHttpRequest.prototype.open;
  const rawSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    try {
      this.__bflUrl = typeof url === "string" ? url : String(url || "");
    } catch (_) {}
    return rawOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    try {
      if (isReplyUrl(this.__bflUrl)) {
        this.addEventListener("load", function () {
          try {
            if (this.responseType === "" || this.responseType === "text") {
              collectFromPayload(JSON.parse(this.responseText));
            } else if (this.responseType === "json") {
              collectFromPayload(this.response);
            }
          } catch (_) {}
        });
      }
    } catch (_) {}
    return rawSend.apply(this, args);
  };

  // 隔离世界的 content.js 可能在主世界钩子之后才开始监听，这里保留全量快照用于补发
  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const msg = event.data;
    if (!msg || msg[TAG] !== true || msg.type !== "REQUEST") return;
    window.postMessage(
      {
        [TAG]: true,
        type: "REPLIES",
        replies: Array.from(seen.values(), toWire),
        upMid,
        pubdate: resolvePubdate()
      },
      "*"
    );
  });
})();
