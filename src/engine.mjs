import palm from "./palm.json" with { type: "json" };
import face from "./face.json" with { type: "json" };

export const KB = { palm, face };
export const TOPIC_NAMES = {
  character: "性格", career: "事業", wealth: "財運",
  love: "感情婚姻", health: "健康體力", family: "家庭人際",
};
export const DISCLAIMER = "手相面相內容整理自傳統相書，僅供娛樂與文化參考，不構成醫療、心理、婚姻或投資建議；面貌與掌紋會隨年齡、作息與心境改變，請勿據此做重大決定。本功能所有選擇只在本機瀏覽器運算，不會上傳。";

export function listParts(domain) {
  if (!Object.hasOwn(KB, domain)) return [];
  return KB[domain].groups.flatMap(({ id, name, parts }) =>
    parts.map((part) => ({ ...part, groupId: id, groupName: name })));
}

export function partsByRegion(domain, region) {
  return listParts(domain).filter((part) => part.region === region);
}

export function readFeatures(domain, selections = {}) {
  const items = [];
  const byTopic = Object.fromEntries(Object.keys(TOPIC_NAMES).map((topic) => [topic, []]));
  const counts = { good: 0, neutral: 0, caution: 0 };
  const missing = [];

  for (const part of listParts(domain)) {
    const selection = selections?.[part.id];
    const ids = Array.isArray(selection) ? selection : [selection];
    const chosen = new Set(part.select === "one" ? ids.slice(0, 1) : ids);
    const options = part.options.filter(({ id }) => chosen.has(id));
    if (!options.length) missing.push(part.name);

    for (const { label, tone, topics, reading } of options) {
      const item = { groupName: part.groupName, partName: part.name, label, tone, topics, reading };
      items.push(item);
      counts[tone]++;
      for (const topic of topics) byTopic[topic].push(item);
    }
  }

  return { items, byTopic, counts, missing, disclaimer: DISCLAIMER };
}

// ───────────────────────── 新手流程引擎（10 大主題／快速看／衝突合成／跳過處理） ─────────────────────────

export const NOVICE_TOPICS = {
  personality: "個性",
  love: "感情婚姻",
  career: "事業",
  wealth: "財運",
  health: "健康",
  social: "人際貴人",
  children: "子女",
  family: "家庭六親",
  talent: "學業才華",
  late_life: "晚運",
};

export const NOVICE_RATINGS = {
  favorable: { label: "有利", icon: "🟢" },
  steady: { label: "平穩", icon: "🔵" },
  caution: { label: "留意", icon: "🟡" },
  unknown: { label: "尚未判斷", icon: "⚪" },
};

const VALID_DOMAINS = ["palm", "face"];

function normalizeDomains(domains) {
  const list = (Array.isArray(domains) ? domains : [domains]).filter((d) => VALID_DOMAINS.includes(d));
  return list.length ? [...new Set(list)] : [...VALID_DOMAINS];
}

function normalizeTopics(topics) {
  const list = (Array.isArray(topics) ? topics : [topics]).filter((t) => Object.hasOwn(NOVICE_TOPICS, t));
  return list.length ? [...new Set(list)] : Object.keys(NOVICE_TOPICS);
}

/** 取得部位所涵蓋的新手主題與最高權重 */
function partTopicWeights(part) {
  const weights = {};
  for (const opt of part.options) {
    for (const [topic, info] of Object.entries(opt.topicReadings || {})) {
      weights[topic] = Math.max(weights[topic] || 0, info.weight || 1);
    }
  }
  return weights;
}

/** 依範圍、主題與模式（quick / full）篩選新手問答清單，並自動跳過已量測項目 */
export function getNoviceQuestions({
  domains = VALID_DOMAINS,
  topics = Object.keys(NOVICE_TOPICS),
  mode = "quick",
  measured = {},
} = {}) {
  const activeDomains = normalizeDomains(domains);
  const activeTopics = normalizeTopics(topics);
  const topicSet = new Set(activeTopics);

  const questions = [];
  const autoFilled = [];

  for (const domain of activeDomains) {
    for (const part of listParts(domain)) {
      const quickHits = (part.quickTopics || []).filter((t) => topicSet.has(t));
      const allWeights = partTopicWeights(part);
      const fullHits = Object.keys(allWeights).filter((t) => topicSet.has(t));
      const relevantTopics = mode === "quick" ? quickHits : fullHits;
      if (!relevantTopics.length) continue;

      const measuredId = measured?.[domain]?.[part.id];
      const measuredValid = Boolean(measuredId && part.options.some(({ id }) => id === measuredId));
      const canSkipByAuto = Boolean(part.autoMeasure?.skipWhenMeasured && measuredValid);

      if (canSkipByAuto) {
        autoFilled.push({
          domain,
          partId: part.id,
          partName: part.name,
          optionId: measuredId,
          relevantTopics,
        });
        continue;
      }

      const q = part.noviceQuestion || {};
      const refIndex = Number.isInteger(q.refIndex) ? q.refIndex : 0;
      questions.push({
        domain,
        partId: part.id,
        partName: part.name,
        region: part.region || "",
        groupName: part.groupName,
        select: part.select,
        prompt: q.prompt || `觀察你的「${part.name}」，最接近哪一項？`,
        mode: q.mode || "ab",
        ref: part.refs?.[refIndex] || part.refs?.[0] || null,
        choices: q.choices || part.options.map((o, idx) => ({ key: `opt${idx + 1}`, label: o.label, optionId: o.id })),
        relevantTopics,
        autoMeasure: part.autoMeasure || { status: "manual", skipWhenMeasured: false },
      });
    }
  }

  return {
    domains: activeDomains,
    topics: activeTopics,
    mode,
    questions,
    autoFilled,
    totalParts: questions.length + autoFilled.length,
  };
}

/** 將結尾句號去掉方便嵌入合成句 */
const trimEndPunct = (s) => (s || "").replace(/[。！？]+$/, "");

/** 產出新手流程完整報告（含三燈號總覽、衝突合成、跳過降級、3～5 句白話總結與進階跳轉定位） */
export function buildNoviceReport({
  domains = VALID_DOMAINS,
  topics = Object.keys(NOVICE_TOPICS),
  mode = "quick",
  selections = {},
  skipped = {},
  measured = {},
} = {}) {
  const activeDomains = normalizeDomains(domains);
  const activeTopics = normalizeTopics(topics);
  const topicSet = new Set(activeTopics);

  const byTopic = Object.fromEntries(activeTopics.map((t) => [t, {
    topic: t,
    name: NOVICE_TOPICS[t],
    items: [],
    skippedParts: [],
    expectedWeight: 0,
    answeredWeight: 0,
  }]));

  const skippedItems = [];
  let answeredParts = 0;
  let autoMeasuredCount = 0;
  let totalTargetParts = 0;

  for (const domain of activeDomains) {
    for (const part of listParts(domain)) {
      const quickHits = (part.quickTopics || []).filter((t) => topicSet.has(t));
      const allWeights = partTopicWeights(part);
      const fullHits = Object.keys(allWeights).filter((t) => topicSet.has(t));
      const relevantTopics = mode === "quick" ? quickHits : fullHits;
      if (!relevantTopics.length) continue;

      totalTargetParts++;
      for (const t of relevantTopics) {
        byTopic[t].expectedWeight += allWeights[t] || 1;
      }

      const manualSel = selections?.[domain]?.[part.id];
      const autoSel = measured?.[domain]?.[part.id];
      const isExplicitSkip = Boolean(skipped?.[domain]?.[part.id]);

      const rawSel = manualSel !== undefined && manualSel !== null ? manualSel : (!isExplicitSkip ? autoSel : null);
      const source = manualSel !== undefined && manualSel !== null ? "manual" : (autoSel ? "auto" : "skipped");
      const ids = Array.isArray(rawSel) ? rawSel : (rawSel ? [rawSel] : []);
      const chosen = new Set(part.select === "one" ? ids.slice(0, 1) : ids);
      const matchedOptions = part.options.filter(({ id }) => chosen.has(id));

      if (!matchedOptions.length) {
        skippedItems.push({ domain, partId: part.id, partName: part.name, topics: relevantTopics });
        for (const t of relevantTopics) {
          byTopic[t].skippedParts.push({ domain, partId: part.id, partName: part.name });
        }
        continue;
      }

      answeredParts++;
      if (source === "auto") autoMeasuredCount++;

      for (const t of relevantTopics) {
        let addedForPart = false;
        for (const opt of matchedOptions) {
          const tr = opt.topicReadings?.[t];
          if (!tr) continue;
          if (!addedForPart) {
            byTopic[t].answeredWeight += tr.weight || 1;
            addedForPart = true;
          }
          byTopic[t].items.push({
            domain,
            partId: part.id,
            partName: part.name,
            optionId: opt.id,
            label: opt.label,
            rating: tr.rating,
            weight: tr.weight || 1,
            summary: tr.summary,
            advice: tr.advice || null,
            source,
          });
        }
      }
    }
  }

  // 逐主題計算評等、衝突合成與跳過降級
  const topicReports = activeTopics.map((t) => {
    const bucket = byTopic[t];
    const coverage = bucket.expectedWeight > 0 ? bucket.answeredWeight / bucket.expectedWeight : 0;
    const completeness = bucket.items.length === 0 ? "empty" : (coverage >= 0.6 ? "complete" : "partial");

    let wFav = 0;
    let wStd = 0;
    let wCau = 0;
    let coreCauCount = 0;
    const favItems = [];
    const stdItems = [];
    const cauItems = [];

    for (const item of bucket.items) {
      if (item.rating === "favorable") {
        wFav += item.weight;
        favItems.push(item);
      } else if (item.rating === "caution") {
        wCau += item.weight;
        if (item.weight >= 3) coreCauCount++;
        cauItems.push(item);
      } else {
        wStd += item.weight;
        stdItems.push(item);
      }
    }

    const byWeightDesc = (a, b) => b.weight - a.weight;
    favItems.sort(byWeightDesc);
    stdItems.sort(byWeightDesc);
    cauItems.sort(byWeightDesc);

    const wTotal = wFav + wStd + wCau || 1;
    const pFav = wFav / wTotal;
    const pCau = wCau / wTotal;

    let rating = "steady";
    let pattern = "steady";
    let conflict = false;
    let summary = "";
    let topAdvice = cauItems[0]?.advice || null;

    const prefix = completeness === "partial" ? "就目前觀察到的項目來看，" : "";

    if (completeness === "empty") {
      rating = "unknown";
      pattern = "empty";
      const missingNames = bucket.skippedParts.slice(0, 2).map((p) => p.partName).join("、");
      summary = `這個主題的關鍵部位（如${missingNames || "相關部位"}）剛才跳過了，先為你保留空白，隨時可以回頭補看。`;
    } else if (wFav > 0 && wCau > 0 && pFav >= 0.25 && pCau >= 0.25) {
      // 衝突型：保留張力，絕不生硬平均
      conflict = true;
      pattern = "mixed";
      rating = wCau > wFav ? "caution" : "steady";
      const bestFav = trimEndPunct(favItems[0].summary);
      const topCau = trimEndPunct(cauItems[0].summary);
      const adv = trimEndPunct(cauItems[0].advice);
      summary = `${prefix}你在${bucket.name}同時有亮點與小提醒：${bestFav}；但另一方面，${topCau}——建議${adv}。`;
    } else if (pFav >= 0.6 && coreCauCount === 0) {
      rating = "favorable";
      pattern = "favorable";
      summary = `${prefix}你在${bucket.name}底氣很足，${trimEndPunct(favItems[0].summary)}，適合順勢發揮。`;
    } else if (pCau >= 0.6 || coreCauCount >= 2) {
      rating = "caution";
      pattern = "caution";
      const topCau = trimEndPunct(cauItems[0].summary);
      const adv = trimEndPunct(cauItems[0].advice);
      summary = `${prefix}目前在${bucket.name}有需要留意的訊號：${topCau}。調整方向是${adv}。`;
    } else {
      rating = "steady";
      pattern = "steady";
      const lead = favItems[0] || stdItems[0] || cauItems[0];
      summary = `${prefix}你在${bucket.name}整體節奏穩健，${trimEndPunct(lead.summary)}，按部就班就能穩定累積。`;
    }

    const note = (activeDomains.length === 1 && activeDomains[0] === "palm" && t === "children")
      ? "手相主要從親情與體質根基觀察，搭配面相淚堂會更完整。"
      : null;

    return {
      topic: t,
      name: bucket.name,
      rating,
      ratingLabel: NOVICE_RATINGS[rating].label,
      ratingIcon: NOVICE_RATINGS[rating].icon,
      pattern,
      conflict,
      conflictBadge: conflict ? "有亮點・需微調" : null,
      completeness,
      coverage: Math.round(coverage * 100),
      summary,
      topAdvice,
      note,
      items: bucket.items,
      skippedParts: bucket.skippedParts,
    };
  });

  // 合成「三到五句白話總結（正面鼓勵）」
  const highlights = [];
  const favTopics = topicReports.filter((r) => r.rating === "favorable");
  const steadyTopics = topicReports.filter((r) => r.rating === "steady");
  const cauTopics = topicReports.filter((r) => r.rating === "caution");
  const mixedTopics = topicReports.filter((r) => r.conflict);
  const emptyTopics = topicReports.filter((r) => r.completeness === "empty");

  if (answeredParts === 0) {
    highlights.push("你剛才跳過了所有觀察項目，目前先幫你保留空白報告。");
    highlights.push("看手面相本來就需要一點練習，看不出來非常正常。");
    highlights.push("隨時可以挑 1 個最想了解的主題回去補答 3 題，就能立刻看到專屬解讀。");
  } else {
    // 1. 開場亮點句
    if (favTopics.length) {
      const names = favTopics.slice(0, 3).map((r) => r.name).join("、");
      highlights.push(`整體來看，你在「${names}」展現出相當不錯的優勢底氣，是很值得把握的亮點。`);
    } else if (steadyTopics.length) {
      const names = steadyTopics.slice(0, 3).map((r) => r.name).join("、");
      highlights.push(`整體來看，你在「${names}」的節奏平穩踏實，屬於一步一腳印累積實力的類型。`);
    } else {
      highlights.push("這份觀察幫你挑出了幾個值得提早微調的生活重點，早點看見就是最好的優勢。");
    }

    // 2. 第二面向句（亮點細節或穩定底盤）
    const topReport = favTopics[0] || steadyTopics[0] || cauTopics[0];
    if (topReport?.items[0]) {
      highlights.push(`特別在「${topReport.name}」上，${trimEndPunct(topReport.items[0].summary)}。`);
    }

    // 3. 衝突平衡句（若有衝突主題）
    if (mixedTopics.length) {
      const m = mixedTopics[0];
      highlights.push(`「${m.name}」同時呈現優勢與提醒，這代表你很有潛力，只要微調步調就能把好處放大。`);
    }

    // 4. 行動建議句（必出）
    const adviceSource = cauTopics.find((r) => r.topAdvice) || mixedTopics.find((r) => r.topAdvice);
    if (adviceSource) {
      highlights.push(`接下來最實用的小建議放在「${adviceSource.name}」：${trimEndPunct(adviceSource.topAdvice)}。`);
    } else {
      highlights.push("目前各面向狀態都算順暢，保持規律作息與正向節奏，就能讓好運自然延續。");
    }

    // 5. 補答引導句（若有跳過且未滿 5 句）
    if ((emptyTopics.length || skippedItems.length) && highlights.length < 5) {
      highlights.push(`另外有 ${skippedItems.length} 個部位剛才先跳過了，有空回頭補看會讓報告更完整。`);
    }
  }

  return {
    domains: activeDomains,
    topics: activeTopics,
    mode,
    completeness: {
      answeredParts,
      totalTargetParts,
      autoMeasuredCount,
      skippedCount: skippedItems.length,
    },
    overview: topicReports.map(({ topic, name, rating, ratingLabel, ratingIcon, conflictBadge, completeness }) => ({
      topic, name, rating, ratingLabel, ratingIcon, conflictBadge, completeness,
    })),
    highlights,
    topicReports,
    skippedItems,
    disclaimer: DISCLAIMER,
  };
}
