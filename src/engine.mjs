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
