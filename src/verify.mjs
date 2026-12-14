import assert from "node:assert/strict";
import { DISCLAIMER, KB, TOPIC_NAMES, listParts, partsByRegion, readFeatures } from "./engine.mjs";
import { esc, renderXiangfa, xiangfaState } from "./ui.mjs";
import faceGeometry from "./face-geometry.json";
import palmGeometry from "./palm-geometry.json";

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
  const svg = emptyHtml.match(/<svg[\s\S]*?<\/svg>/)?.[0];
  assert.ok(svg);

  for (const group of kb.groups) {
    assert.ok(validId(group.id) && text(group.name) && text(group.intro));
    assert.ok(Array.isArray(group.parts) && group.parts.length);
  }

  const parts = listParts(domain);
  const nav = emptyHtml.match(/<nav class="xf-nav"[\s\S]*?<\/nav>/)?.[0];
  assert.ok(nav);
  for (const part of parts) assert.ok(nav.includes(`>${esc(part.name)}</button>`));

  const detailCard = (html) => html.match(/<section class="xf-detail" id="xf-detail"[\s\S]*?<\/section>/)?.[0];
  const legends = (detail) => [...detail.matchAll(/<legend>(.*?)<\/legend>/g)].map(([, name]) => name);
  const expectedLegends = (region) => partsByRegion(domain, region).map(({ name }) => esc(name));
  const defaultDetail = detailCard(emptyHtml);
  assert.ok(defaultDetail);
  assert.deepEqual(legends(defaultDetail), expectedLegends(parts[0].region));

  const region = domain === "palm" ? "head" : "mole-forehead";
  const [part] = partsByRegion(domain, region);
  const [option] = part.options;
  const focus = domain === "face" ? "mole-forehead-hairline" : region;
  const focused = { ...state, focus, partRegion: region };
  const focusedDetail = detailCard(renderXiangfa(focused));
  assert.ok(focusedDetail);
  assert.deepEqual(legends(focusedDetail), expectedLegends(region));
  const locator = focusedDetail.match(/<div class="xf-locator" aria-hidden="true">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(locator?.includes('class="xf-loc-on"'));
  assert.doesNotMatch(locator, /role="button"|tabindex|data-xf-region/);
  if (domain === "face") {
    assert.match(focusedDetail, /data-xf-spot="true">\s*<input[^>]*value="hairline"/);
  }

  const chosenHtml = renderXiangfa({ ...focused, [domain]: { [part.id]: option.id } });
  const explain = detailCard(chosenHtml).match(/<div class="xf-explain">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(explain?.includes(esc(option.reading)));
  const chosenAtlas = chosenHtml.match(/<svg[\s\S]*?<\/svg>/)?.[0];
  const marked = [...chosenAtlas.matchAll(/<g [^>]*>/g)].some(([tag]) =>
    tag.includes(`data-xf-region="${region}"`) && tag.includes('data-xf-done="true"'));
  assert.ok(marked);
  assert.ok(parts.length >= minParts);
  unique([...kb.groups.map(({ id }) => id), ...parts.map(({ id }) => id)]);
  const selections = {};
  let options = 0;
  for (const part of parts) {
    assert.ok(validId(part.id) && text(part.name) && text(part.where) && validId(part.region));
    assert.ok(svg.includes(`data-xf-region="${part.region}"`), `缺少圖鑑區塊 ${part.region}`);
    assert.ok(partsByRegion(domain, part.region).some(({ id }) => id === part.id));
    assert.ok(["one", "many"].includes(part.select));
    if (part.refs !== undefined) {
      assert.ok(Array.isArray(part.refs) && part.refs.length > 0, `${domain}/${part.id} refs 格式錯誤`);
      for (const ref of part.refs) {
        assert.ok(text(ref.src) && ref.src.startsWith(`assets/${domain}/`) && ref.src.endsWith(".webp"), `${domain}/${part.id} 圖片路徑錯誤`);
        assert.ok(text(ref.title) && text(ref.a) && text(ref.b), `${domain}/${part.id} 圖說缺少欄位`);
      }
    }
    assert.ok(Array.isArray(part.options) && part.options.length >= 4);
    unique(part.options.map(({ id }) => id));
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
      options++;
    }
    selections[part.id] = part.select === "one" ? part.options[0].id : part.options.map(({ id }) => id);
  }
  assert.ok(options >= minOptions, `${domain} 僅有 ${options} 個選項`);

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

const facePhotoHtml = renderXiangfa({ ...xiangfaState, domain: "face", atlasBg: "male38", partRegion: "eyes" });
assert.ok(facePhotoHtml.includes("assets/face/male-38.webp"));
assert.ok(facePhotoHtml.includes("assets/face/eyes-brows-ab.webp"));
const faceFemaleHtml = renderXiangfa({ ...xiangfaState, domain: "face", atlasBg: "female33", partRegion: "ears" });
assert.ok(faceFemaleHtml.includes("assets/face/female-33.webp"));
assert.ok(faceFemaleHtml.includes("assets/face/ear-ab.webp"));
const faceLineHtml = renderXiangfa({ ...xiangfaState, domain: "face", atlasBg: "line" });
assert.ok(!faceLineHtml.includes("xf-atlas-photo"));
const faceUserHtml = renderXiangfa({ ...xiangfaState, domain: "face", atlasBg: "user", userPhoto: "blob:test-local", partRegion: "nose" });
assert.ok(faceUserHtml.includes("blob:test-local"));
assert.ok(faceUserHtml.includes("本機照片比對中"));

const palmPhotoHtml = renderXiangfa({ ...xiangfaState, domain: "palm", partRegion: "life" });
assert.ok(palmPhotoHtml.includes("assets/palm/palm-male-38.webp"));
assert.ok(palmPhotoHtml.includes("assets/palm/palm-lines-quality-ab.webp"));
const palmFemaleHtml = renderXiangfa({ ...xiangfaState, domain: "palm", atlasBg: { ...xiangfaState.atlasBg, palm: "palmFemale33" }, partRegion: "venus" });
assert.ok(palmFemaleHtml.includes("assets/palm/palm-female-33.webp"));
assert.ok(palmFemaleHtml.includes("assets/palm/palm-mounts-ab.webp"));


// 真人底圖的對齊幾何：每張底圖都要有完整的部位資料，且切換底圖後圖鑑仍標出每個部位
const finite = (values) => values.every((value) => Number.isFinite(value));
for (const [domain, geometry, presets] of [["face", faceGeometry, ["male38", "female33", "male48", "male62"]], ["palm", palmGeometry, ["palmMale38", "palmFemale33"]]]) {
  for (const preset of presets) {
    const geo = geometry[preset];
    assert.ok(geo && geo.outline.startsWith("M"), `${preset} 缺少輪廓`);
    if (domain === "face") {
      for (const key of ["ears", "brows", "eyes", "nose", "mouth"]) assert.ok(geo.features[key][0].startsWith("M") && finite(geo.features[key].slice(1)), `${preset} ${key}`);
      for (const key of ["yintang", "nosetip", "tianzhai", "leitang", "nupu", "yuwei", "shangen", "yima", "guanlu", "tiancang", "riyue"]) assert.ok(finite(geo.palaces[key]), `${preset} ${key}`);
      for (const group of Object.values(geo.moles)) for (const point of Object.values(group)) assert.ok(finite(point));
      assert.equal(Object.values(geo.moles).flatMap(Object.keys).length, 24);
    } else {
      for (const key of ["life", "head", "heart", "fate", "sun", "health", "marriage", "girdle", "wrist"]) assert.ok(geo.lines[key][0].startsWith("M") && finite(geo.lines[key].slice(1)), `${preset} ${key}`);
      for (const key of ["venus", "jupiter", "saturn", "apollo", "mercury", "luna", "mars1", "mars2", "plain"]) assert.ok(finite(geo.mounts[key]), `${preset} ${key}`);
    }
    const html = renderXiangfa({ ...xiangfaState, domain, atlasBg: { face: "male38", palm: "palmMale38", [domain]: preset } });
    for (const part of listParts(domain)) assert.ok(html.includes(`data-xf-part-region="${part.region}"`), `${preset} 圖鑑缺少 ${part.region}`);
  }
}

console.log(`手相面相驗證通過：${statistics.join("；")}。`);
