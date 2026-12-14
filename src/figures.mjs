// All coordinates are local to the 64 × 48 option thumbnail.
const path = (d, style = "") => `<path${style ? ` class="${style}"` : ""} d="${d}"/>`;
const ellipse = (x, y, rx, ry, style) =>
  `<ellipse class="${style}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const gold = (d) => path(d, "xf-fig-gold");
const faint = (d) => path(d, "xf-fig-faint");

const palm = faint("M26 46V40Q20 36 17 30L13 23Q11 19 15 19L22 24L20 10Q20 6 24 8L27 17L27 4Q29 1 32 4L34 17L35 6Q38 3 40 7L40 18L43 11Q46 8 48 12L46 25Q48 35 42 40V46Z");
const fullPalm = (body) => `<g transform="matrix(1.4 0 0 1.02 -10 .4)">${palm}${body}</g>`;
const face = faint("M16 18Q13 3 32 3Q51 3 48 18L46 30Q43 40 32 45Q21 40 18 30Z") +
  faint("M20 19Q24 16 29 19M35 19Q40 16 44 19M22 23H27M37 23H42M32 22L30 29H34M28 35Q32 33 36 35");

const elements = [
  path("M22 44V39L16 35L9 23Q8 18 13 19L19 24V9Q19 6 24 6H26V18H27V5H33V18H34V7H40V19H41V12H47V35L43 40V44Z"),
  path("M27 45V39L21 35L13 22Q12 18 16 19L23 26L20 8Q20 5 23 5L28 20L27 4Q28 1 31 3L34 19L34 5Q36 2 39 5L40 21L43 10Q45 7 48 10L44 35L39 40V45Z") +
    gold("M21 12L25 11M23 17L27 16M27 9H32M28 14H33M34 10H39M35 15H40M42 15L47 16"),
  path("M23 45L22 40Q13 34 10 24Q8 18 13 18Q17 18 21 25L18 12Q17 6 22 6Q26 6 27 15L28 18L27 8Q28 1 33 4Q36 6 36 17L37 9Q39 4 43 7Q46 9 44 20L47 14Q52 11 53 16L50 31Q48 38 43 41L42 45Z"),
  path("M29 46L28 39L19 30L12 17Q16 16 23 24L20 5Q24 6 29 19L31 2Q34 5 35 19L40 5Q43 8 40 21L49 12Q51 15 44 30L39 40L38 46Z"),
  path("M20 44V40L11 35L6 26Q5 21 11 22L18 27V14Q18 11 25 11H27V21H28V10H36V21H37V11H44V22H45V15H53V34L48 40V44Z"),
];

function fingers(tips, bases, accent = []) {
  const [[left], , , [lastX, , lastWidth]] = tips;
  const right = lastX + lastWidth;
  const outline = path(`M${left} ${bases[0]}L9 19Q5 16 6 21L13 31Q16 36 21 38V43H43V38Q${right} 34 ${right} ${bases[3]}`);
  return outline + tips.map(([x, top, width], i) => {
    const bottom = bases[i];
    return path(`M${x} ${bottom}V${top + 3}Q${x} ${top} ${x + 3} ${top}H${x + width - 3}Q${x + width} ${top} ${x + width} ${top + 3}V${bottom}`,
      accent.includes(i) ? "xf-fig-gold" : "");
  }).join("");
}

const digitRatio = [[3, 27], [5, 24], [22, 30], [11, 26]].map(([top, base]) =>
  fingers([[16, top + 3, 8], [24, top, 9], [33, top + 2, 9], [42, top + 6, 7]], Array(4).fill(base)) +
  gold(`M54 ${top}h4m-2 0V${base}m-2 0h4 M54 ${base + 2}h4m-2 0V43m-2 0h4`));

const thumbForms = [
  "M35 41Q25 40 22 31L15 16Q12 9 18 7Q24 5 27 12L33 24Q39 28 42 33",
  "M35 42Q30 40 27 35L16 9Q13 3 17 3Q20 3 22 8L33 30Q39 32 42 35",
  "M35 42Q27 39 25 30Q23 18 14 13Q9 10 11 7Q14 3 21 8Q31 13 33 26Q35 30 42 34",
  "M35 42L29 38L17 9Q15 4 19 3Q22 2 24 7L37 34L43 38",
].map((d) => faint("M32 46V40Q47 42 51 28L52 18M47 15L42 27L41 13") + gold(d));

const indexRing = [[5, 12, 25, 25], [8, 8, 25, 25], [12, 5, 25, 25], [8, 10, 23, 29]]
  .map(([index, ring, indexBase, ringBase]) =>
    fingers([[16, index, 8], [24, 3, 9], [33, ring, 9], [42, 15, 7]],
      [indexBase, 25, ringBase, 25], [0, 2]) +
    gold(`M16 ${indexBase}h8 M33 ${ringBase}h9`));

const digitGaps = [
  [[16, 8, 8], [24, 4, 9], [33, 7, 9], [42, 13, 7]],
  [[13, 8, 7], [24, 4, 7], [35, 7, 7], [46, 13, 7]],
  [[12, 8, 8], [24, 4, 9], [33, 7, 9], [42, 13, 7]],
  [[16, 8, 8], [24, 4, 9], [33, 7, 9], [46, 13, 7]],
].map((tips, i) => {
  const gap = ["", "M22 14v8 M33 14v8 M44 17v5", "M22 14v8", "M44 17v5"][i];
  return fingers(tips, [25, 25, 25, 25]) + (gap ? gold(gap) : "");
});

const life = "M24 25C33 27 34 33 29 40";
const head = "M24 25Q34 25 41 34";
const heart = "M46 24Q36 28 27 23";
const major = {
  "life-course": [
    path("M24 24C37 27 36 35 29 42", "xf-fig-gold xf-fig-strong"),
    gold("M24 25Q29 28 28 33L25 38"),
    gold("M24 25Q31 27 31 32"),
    path(life, "xf-fig-gold xf-fig-thin"),
  ],
  "life-marks": [
    gold(life + "M31 35L34 41"),
    gold("M24 25Q29 27 30 29M31 35L29 40") + ellipse(31, 32, 2, 3, "xf-fig-gold"),
    gold("M24 25Q30 27 31 30M32 34Q32 37 29 40"),
    [[25, 26], [28, 28], [30, 31], [31, 35], [29, 39]]
      .map(([x, y]) => ellipse(x, y, 1.6, 2, "xf-fig-gold")).join(""),
    gold(life + "M24 29Q31 32 26 39"),
    gold(life + "M32 33Q35 36 42 39"),
  ],
  "head-course": [
    gold("M24 26H44"),
    gold("M24 25Q37 25 42 37"),
    gold("M24 25Q29 25 34 28"),
    gold(head),
    gold("M28 21Q36 22 43 31"),
  ],
  "head-marks": [
    gold("M24 25Q34 25 39 30L44 29M39 30L43 35"),
    gold("M24 26L31 27M37 29L43 33") + ellipse(34, 28, 3, 1.8, "xf-fig-gold"),
    gold("M24 25Q29 25 32 27M36 29L43 34"),
    gold(head) + path("M32 25L29 30M34 25L32 31M38 27L35 33"),
  ],
  "heart-course": [
    gold("M46 24Q35 29 25 22"),
    gold("M46 24Q40 27 34 24"),
    gold("M46 24Q32 30 28 19"),
    gold("M46 24H36"),
  ],
  "heart-marks": [
    gold(heart + "M33 25L28 19"),
    gold("M46 24L40 25M34 25L27 23") + ellipse(37, 25, 3, 1.8, "xf-fig-gold"),
    [[44, 24], [40, 25], [36, 25], [32, 24], [28, 23]]
      .map(([x, y]) => ellipse(x, y, 2, 1.5, "xf-fig-gold")).join(""),
    gold(heart) + path("M30 21L32 28M35 22L36 29M39 22L41 28M43 22L44 26"),
  ],
  simian: [
    gold("M24 29Q34 28 41 35" + heart),
    gold("M22 26Q33 30 46 24"),
    gold("M22 27Q33 30 46 24M36 27Q34 24 29 22"),
    gold("M23 29Q35 31 46 30" + heart),
  ],
};

// Clear, interrupted, and special paths follow the palm atlas.
const minor = {
  "fate-course": ["M33 41Q36 35 35 28", "M33 41L34 39M34.6 37L35 35M35 32V28",
    "M42 38Q35 35 35 27", [35, 34]],
  "sun-course": ["M37 38Q40 34 40 29", "M37 38L38 36M38.8 34.5L39.4 33M40 31V29",
    "M36 37L37 33M39 37L40 31M42 35L43 31", [39, 34]],
  "health-course": ["M37 41Q40 36 45 32", "M37 41L38.4 39M39.7 37.4L41.2 35.7M42.8 34L45 32",
    "M36 41C35 37 43 39 41 35Q40 32 45 31", [41, 37]],
  "marriage-course": ["M39 22L46 21", "M39 22L40.2 21.8M42 21.6L43 21.4M44.8 21.2L46 21",
    "M46 21H43L40 19M43 21L40 23", [43, 22]],
  "girdle-course": ["M28 19Q35 24 44 19", "M28 19Q29.6 20.2 31.3 20.7M34 21.2Q36 21.5 38 21M41 20.2L44 19",
    "M29 19Q34 24 40 20M34 20Q39 24 44 19", [36, 21]],
  "wrist-course": ["M26 41Q33 44 42 41M26 44Q33 47 42 44", "M26 42L29.5 43M32 43.5H35.5M38 43L42 42",
    "M26 41Q33 35 42 41M26 44Q33 47 42 44", [34, 43]],
};

const mounts = {
  "venus-mount": [26, 33], "jupiter-mount": [25, 21], "saturn-mount": [32, 20],
  "apollo-mount": [37.5, 21], "mercury-mount": [43, 22], "luna-mount": [42, 37],
  "mars-first": [21, 27], "mars-second": [43, 30], "plain-mount": [33, 33],
};

const baseline = faint("M34 25H62");
const rounded = path("M35 25C39 7 57 7 61 25Z", "xf-fig-gold xf-fig-wash");
const flat = gold("M35 25Q48 21 61 25");
const sunken = path("M35 25Q48 49 61 25Z", "xf-fig-gold xf-fig-shadow");
const mountMarks = [
  rounded + baseline,
  baseline + flat,
  sunken + baseline,
  baseline + gold("M42 18L54 32M54 18L42 32") + path("M36 20L39 23M55 26L59 29M45 34L48 35"),
];

const thirds = {
  "upper-third": [11, "M16.5 17Q14 3.5 32 3.5Q50 3.5 47.5 17Z",
    "M19 16Q18 5 32 5Q46 5 45 16Z", "M23 16Q21 9 32 9Q43 9 41 16Z"],
  "middle-third": [24, "M16.8 17H47.2L45.2 30Q45 30.6 44.8 31H19.2Q19 30.6 18.8 30Z",
    "M18.5 18H45.5L43.5 30H20.5Z", "M22 20H42L40.5 28H23.5Z"],
  "lower-third": [36, "M19 31H45Q42 39 32 44.5Q22 39 19 31Z",
    "M20 32H44Q40 39 32 43Q24 39 20 32Z", "M23 32H41Q39 37 32 40Q25 37 23 32Z"],
};

const profile = faint("M38 6Q48 12 47 25L43 29L46 32L42 36L43 40Q36 44 29 39");
const ear = "M33 35C24 32 18 16 22 10Q27 3 35 9Q42 14 37 23Q34 27 37 31Q39 37 33 35Z";
const earDetail = "M26 15Q24 9 31 10Q37 12 34 19L30 24Q27 28 32 30";
const ears = [
  gold("M34 39C23 44 19 35 23 28Q13 16 20 8Q28 1 36 8Q44 16 35 26Q42 33 34 39Z") +
    path(earDetail) + ellipse(29, 34, 5, 4, "xf-fig-gold xf-fig-wash"),
  profile + gold("M32 31Q21 26 20 12Q20 3 28 3Q36 3 35 13L32 23Q37 30 32 31Z") +
    path("M24 10Q24 5 29 7Q33 10 29 18L27 24") + faint("M17 14H50") + gold("M39 14H47"),
  profile + gold("M33 35Q28 30 27 18Q26 9 32 8Q38 7 37 15L34 26Q38 34 33 35Z") +
    path("M32 12Q29 16 31 22L32 30"),
  gold("M37 34Q23 27 22 14Q22 6 32 7Q40 8 40 16L36 28Z") +
    path("M35 30Q26 21 26 14Q27 9 33 10Q38 11 37 17L33 25"),
  faint("M24 17Q24 5 32 5Q40 5 40 17L38 32Q35 41 32 42Q29 41 26 32Z") +
    gold("M25 17Q14 5 9 12Q4 20 14 28Q20 32 26 29M39 17Q50 5 55 12Q60 20 50 28Q44 32 38 29") +
    path("M13 16Q17 15 22 23M51 16Q47 15 42 23"),
  path(ear, "xf-fig-gold xf-fig-wash") + path(earDetail) +
    ellipse(26, 9, 2, 1, "xf-fig-ink"),
];

const browGuide = faint("M8 30Q18 23 27 30Q18 35 8 30ZM37 30Q46 23 56 30Q46 35 37 30Z");
const brows = [
  "M6 18L27 17V21H6ZM37 17L58 18V21H37Z",
  "M6 22Q17 10 27 17L27 20Q18 15 6 22ZM37 17Q47 10 58 22Q46 15 37 20Z",
  "M5 11L27 18L26 23L16 20Z M59 11L37 18L38 23L48 20Z",
  "M6 22Q17 4 27 20Q17 11 6 22ZM37 20Q47 4 58 22Q47 11 37 20Z",
  "M6 24Q17 14 27 12L26 17Q17 17 6 24ZM58 24Q47 14 37 12L38 17Q47 17 58 24Z",
  "M5 20Q14 10 27 14Q32 17 37 14Q50 10 59 20Q49 17 38 21Q32 24 26 21Q15 17 5 20Z",
].map((d) => browGuide + path(d, "xf-fig-gold xf-fig-solid"));
brows.push(browGuide + path("M13 20l1 -2m3 1l1 -2m3 2l1 -1 M42 18l1 1m3 -2l1 2m3 -1l1 2", "xf-fig-gold xf-fig-thin"));

const eyes = [
  ["M6 28Q27 15 58 15Q36 34 6 28Z", 33, 23, 4, 5, "M52 16L60 12"],
  ["M8 27Q22 9 41 16Q53 17 57 22Q41 40 8 27Z", 32, 23, 6, 7, "M41 14Q51 14 57 20M15 32Q30 39 46 32"],
  ["M12 26Q17 11 32 11Q47 11 52 26Q47 39 32 39Q17 39 12 26Z", 32, 25, 9, 11],
  ["M4 25Q30 16 60 24Q35 33 4 25Z", 32, 24, 4, 4],
  ["M7 25Q21 10 34 11Q50 12 57 25Q35 39 7 25Z", 33, 16, 5, 5],
  ["M8 24Q32 4 56 24Q32 44 8 24Z", 32, 24, 7, 9],
  ["M13 25Q30 14 51 25Q30 35 13 25Z", 32, 25, 5, 5, "M8 22Q28 2 56 21Q29 10 8 22Z"],
].map(([d, x, y, rx, ry, detail]) =>
  path(d, "xf-fig-gold xf-fig-eye") + ellipse(x, y, rx, ry, "xf-fig-pupil") +
  ellipse(x + 1, y - 1, 1, 1, "xf-fig-glint") +
  (detail ? path(detail, "xf-fig-shadow") : ""));

const noses = [
  path("M28 6Q28 18 23 27Q17 33 23 38Q32 43 41 38Q47 33 41 27Q36 18 36 6") +
    gold("M23 34Q32 25 41 34"),
  gold("M23 5L40 31Q42 36 36 38L27 36") + faint("M23 12L25 32Q26 37 31 39") +
    path("M32 35Q36 32 39 34"),
  path("M27 7Q28 18 23 24M37 7Q36 18 41 24") +
    path("M22 24Q15 24 13 32Q12 39 23 39Q32 44 41 39Q52 39 51 32Q49 24 42 24Q32 18 22 24Z",
      "xf-fig-gold xf-fig-wash") + path("M20 33Q24 28 26 37M44 33Q40 28 38 37"),
  gold("M21 5Q26 12 29 17L42 28Q49 38 41 40Q38 40 36 34Q29 37 24 32") +
    faint("M21 12L22 30Q22 36 29 38"),
  gold("M27 7Q28 17 21 24Q12 28 16 36Q22 41 32 35Q42 41 48 36Q52 28 43 24Q36 17 37 7") +
    ellipse(23, 33, 5, 2.5, "xf-fig-pupil") + ellipse(41, 33, 5, 2.5, "xf-fig-pupil") +
    path("M25 26Q32 21 39 26"),
  gold("M21 5L25 14L33 19L31 23L41 31Q44 36 36 38L27 36") +
    faint("M22 13L23 31Q24 36 30 39") + path("M31 35Q36 32 39 34"),
];

const mouths = [
  ["M10 19L24 17L32 19L40 17L54 19L52 30L40 33H24L12 30Z", "M10 23Q32 27 54 23"],
  ["M19 24Q26 14 32 20Q38 14 45 24Q32 37 19 24Z", "M19 24Q32 28 45 24"],
  ["M6 24Q21 9 32 15Q43 9 58 24Q47 42 32 39Q17 42 6 24Z", "M6 24Q20 28 32 23Q44 28 58 24"],
  ["M6 24Q23 19 32 21Q41 19 58 24Q32 30 6 24Z", "M6 24H58"],
  ["M7 17Q19 23 32 22Q45 23 57 17Q47 35 32 35Q17 35 7 17Z", "M7 17Q32 38 57 17"],
  ["M7 32Q18 16 32 16Q46 16 57 32Q42 27 32 29Q22 27 7 32Z", "M7 32Q32 15 57 32"],
].map(([d, seam], i) => path(d, `xf-fig-gold ${i === 0 ? "xf-fig-lip" : "xf-fig-wash"}`) + path(seam));

// Portrait landmarks are scaled from the atlas; the brow region has two landmarks.
const palaces = {
  "life-palace": [[32, 18]], "wealth-palace": [[32, 29]], "siblings-palace": [[24, 18], [40, 18]],
  "property-palace": [[38.5, 20.5]], "children-palace": [[38.5, 24.5]],
  "helpers-palace": [[24, 38.5]], "partners-palace": [[44, 23]],
  "wellness-palace": [[32, 22]], "travel-palace": [[43, 12]],
  "office-palace": [[32, 14]], "fortune-palace": [[42, 16]], "parents-palace": [[28, 10]],
};

const palaceMarks = [
  rounded + path("M41 19Q43 15 48 15", "xf-fig-highlight") +
    ellipse(53, 16, 1.2, 1.2, "xf-fig-glint"),
  baseline + flat,
  sunken + baseline,
  path("M37 16Q48 11 59 16L60 29Q48 36 36 29Z", "xf-fig-muted") +
    path("M40 20Q45 20 46 26M42 28Q46 26 50 29") +
    ellipse(54, 22, 2, 2, "xf-fig-pupil"),
];

const at = ([x, y], body) => `<g transform="translate(${x} ${y})">${body}</g>`;

function locationFigure(outline, positions, mark, transform) {
  const dots = positions.map(([x, y]) => ellipse(x, y, 2.2, 2.2, "xf-fig-marker")).join("");
  return `<g transform="${transform}">${outline}${dots}</g>${mark}`;
}

const palmShapes = {
  elements, "digit-ratio": digitRatio, "thumb-form": thumbForms, "index-ring": indexRing,
  "digit-gaps": digitGaps,
};
const faceFeatures = {
  "ear-form": ears, "brow-form": brows, "eye-form": eyes, "nose-form": noses, "mouth-form": mouths,
};
function palmFigure(partId, index) {
  if (Object.hasOwn(palmShapes, partId)) return palmShapes[partId][index];
  if (Object.hasOwn(major, partId)) {
    const mark = major[partId][index];
    return mark && fullPalm((partId === "head-course" ? faint(life) : "") + mark);
  }
  if (Object.hasOwn(minor, partId) && index < 4) {
    const [standard, broken, special, [x, y]] = minor[partId];
    const marks = [
      path(standard, "xf-fig-gold xf-fig-strong"),
      path(broken, "xf-fig-gold xf-fig-broken"),
      ellipse(x, y, 2.6, 2.6, "xf-fig-guide"),
      gold(special),
    ];
    return fullPalm(marks[index]);
  }
  if (Object.hasOwn(mounts, partId)) {
    // 明堂 lists sunken before flat and raised.
    const mark = mountMarks[partId === "plain-mount" ? [2, 1, 0, 3][index] : index];
    return mark && locationFigure(palm, [mounts[partId]], mark, "translate(-8 7) scale(.72)");
  }
}

function faceFigure(partId, index) {
  if (Object.hasOwn(faceFeatures, partId)) return faceFeatures[partId][index];
  if (Object.hasOwn(palaces, partId) && palaceMarks[index]) {
    return locationFigure(face, palaces[partId], palaceMarks[index], "translate(-8 7) scale(.72)");
  }
  if (Object.hasOwn(thirds, partId) && index < 4) {
    const [y, wide, balanced, narrow] = thirds[partId];
    const band = [wide, balanced, narrow, balanced][index];
    const scar = index === 3 ? at([32, y], gold("M-4 3L-1 -2L1 1L4 -3M-4 -1L0 2M0 -2L3 1")) : "";
    return `<g transform="matrix(1.4 0 0 1 -12.8 0)">${face}${path(band, "xf-fig-gold xf-fig-wash")}${scar}</g>`;
  }
  if (partId === "thirds-ratio" && index < 4) {
    const [first, second] = [[17, 31], [23, 34], [14, 34], [14, 25]][index];
    const bands = [`M12 3H52V${first}H12Z`, `M12 ${first}H52V${second}H12Z`, `M12 ${second}H52V45H12Z`];
    return bands.map((d, i) => path(d, index === i + 1 ? "xf-fig-gold xf-fig-wash" : "")).join("");
  }
}

export function optionFigure(domain, partId, optionId) {
  if (typeof partId !== "string" || typeof optionId !== "string" || !optionId.startsWith(partId + "-")) return "";
  const suffix = optionId.slice(partId.length + 1);
  if (!/^[1-7]$/.test(suffix)) return "";
  const index = Number(suffix) - 1;
  const body = domain === "palm" ? palmFigure(partId, index) : domain === "face" ? faceFigure(partId, index) : "";
  return body ? `<svg class="xf-fig" viewBox="0 0 64 48" aria-hidden="true" focusable="false">${body}</svg>` : "";
}
