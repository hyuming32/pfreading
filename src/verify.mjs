import assert from "node:assert/strict";
import { DISCLAIMER, KB, TOPIC_NAMES, listParts, partsByRegion, readFeatures } from "./engine.mjs";
import { optionFigure } from "./figures.mjs";
import { esc, renderXiangfa, xiangfaState } from "./ui.mjs";

const tones = ["good", "neutral", "caution"];
const validId = (value) => typeof value === "string" && /^[a-z][a-z0-9-]*$/.test(value);
const text = (value) => typeof value === "string" && value.trim().length > 0;
const unique = (values) => assert.equal(new Set(values).size, values.length);
const statistics = [];
for (const [domain, minParts, minOptions] of [["palm", 20, 110], ["face", 25, 120]]) {
  const kb = KB[domain];
  assert.equal(kb.domain, domain);
  assert.ok(text(kb.title) && text(kb.school));
  assert.ok(Array.isArray(kb.notes) && kb.notes.length && kb.notes.every(text));
  assert.ok(Array.isArray(kb.groups) && kb.groups.length);
  unique(kb.groups.map(({ id }) => id));

  const state = { ...xiangfaState, domain };
  const emptyHtml = renderXiangfa(state);
  assert.ok(emptyHtml.includes(DISCLAIMER));
  assert.ok(emptyHtml.includes("請選擇至少一項"));
  const renderedFigures = emptyHtml.match(/<svg class="xf-fig"/g)?.length ?? 0;
  assert.ok(renderedFigures > 0);
  const svg = emptyHtml.match(/<svg[\s\S]*?<\/svg>/)?.[0];
  assert.ok(svg);

  for (const group of kb.groups) {
    assert.ok(validId(group.id) && text(group.name) && text(group.intro));
    assert.ok(Array.isArray(group.parts) && group.parts.length);
  }

  const parts = listParts(domain);
  assert.ok(parts.length >= minParts);
  unique([...kb.groups.map(({ id }) => id), ...parts.map(({ id }) => id)]);
  const selections = {};
  let options = 0;
  let figureCount = 0;
  for (const part of parts) {
    assert.ok(validId(part.id) && text(part.name) && text(part.where) && validId(part.region));
    assert.ok(svg.includes(`data-xf-region="${part.region}"`), `缺少圖鑑區塊 ${part.region}`);
    assert.ok(partsByRegion(domain, part.region).some(({ id }) => id === part.id));
    assert.ok(["one", "many"].includes(part.select));
    assert.ok(Array.isArray(part.options) && part.options.length >= 4);
    unique(part.options.map(({ id }) => id));
    const figures = new Set();
    const isMole = domain === "face" && part.region.startsWith("mole-");
    assert.equal(optionFigure(domain, part.id, ""), "");
    for (const option of part.options) {
      const message = `${domain}/${part.id}/${option.id}`;
      assert.ok(validId(option.id) && text(option.label), message);
      assert.ok(tones.includes(option.tone), message);
      assert.ok(Array.isArray(option.topics) && option.topics.length &&
        option.topics.every((topic) => Object.hasOwn(TOPIC_NAMES, topic)), message);
      unique(option.topics);
      assert.ok(text(option.reading), message);
      const length = [...option.reading].length;
      assert.ok(length >= 25 && length <= 200, `${message} 解讀長度 ${length}`);
      const figure = optionFigure(domain, part.id, option.id);
      if (isMole) {
        assert.equal(figure, "", message);
      } else {
        assert.ok(figure.startsWith('<svg class="xf-fig" viewBox="0 0 64 48" aria-hidden="true" focusable="false">') &&
          figure.endsWith("</svg>"), `${message} 缺少完整的選項圖`);
        assert.doesNotMatch(figure, /<script|on\w+\s*=|href/i, message);
        assert.ok(!figures.has(figure), `${message} 選項圖重複`);
        figures.add(figure);
        figureCount++;
      }
      options++;
    }
    selections[part.id] = part.select === "one" ? part.options[0].id : part.options.map(({ id }) => id);
  }
  assert.ok(options >= minOptions, `${domain} 僅有 ${options} 個選項`);
  assert.equal(renderedFigures, figureCount, `${domain} 選項圖數量`);

  const filledHtml = renderXiangfa({ ...state, [domain]: selections });
  assert.ok(filledHtml.includes(DISCLAIMER));
  assert.ok(filledHtml.includes(esc(parts[0].options[0].reading)));
  assert.ok(filledHtml.includes("依主題彙整"));
  assert.deepEqual(readFeatures(domain, selections).missing, []);
  assert.deepEqual(readFeatures(domain, {}).missing, parts.map(({ name }) => name));
  statistics.push(`${kb.title} ${parts.length} 個部位、${options} 個選項`);
}

const parts = listParts("palm");
const single = parts[0];
const multiple = parts.find(({ select }) => select === "many");
const [first, second] = single.options;
const last = multiple.options.at(-1);
const result = readFeatures("palm", {
  [single.id]: [first.id, second.id],
  [multiple.id]: ["unknown", last.id, last.id],
  bogus: first.id,
});
assert.deepEqual(result.items.map(({ label }) => label), [first.label, last.label]);
assert.deepEqual(result.missing, parts.filter((part) => ![single, multiple].some(({ id }) => id === part.id)).map(({ name }) => name));
assert.deepEqual(result.counts, Object.fromEntries(tones.map((tone) => [tone,
  [first, last].filter((option) => option.tone === tone).length])));
for (const topic of Object.keys(TOPIC_NAMES)) {
  assert.deepEqual(result.byTopic[topic].map(({ label }) => label),
    [first, last].filter(({ topics }) => topics.includes(topic)).map(({ label }) => label));
}
assert.equal(readFeatures("palm", { [single.id]: ["unknown", first.id] }).items.length, 0);
assert.equal(readFeatures("palm", { [single.id]: "unknown" }).items.length, 0);
assert.deepEqual(partsByRegion("unknown", "shape"), []);
assert.equal(result.disclaimer, DISCLAIMER);
assert.equal(esc('<script>"\'&</script>'), "&lt;script&gt;&quot;&#39;&amp;&lt;/script&gt;");

const unsafe = KB.palm.groups[0].parts[0].options[0];
const savedLabel = unsafe.label;
try {
  unsafe.label = "<script>測試</script>";
  const html = renderXiangfa({ ...xiangfaState, palm: { [single.id]: first.id } });
  assert.ok(html.includes("&lt;script&gt;測試&lt;/script&gt;"));
  assert.ok(!html.includes(unsafe.label));
} finally {
  unsafe.label = savedLabel;
}
console.log(`手相面相驗證通過：${statistics.join("；")}。`);
