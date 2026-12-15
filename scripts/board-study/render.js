// Standalone SVG studies. Coordinates use a 90-unit point-up hex.
const ink = "#192e39",
  ivory = "#fff6da",
  colors = ["#ff5145", "#268aff", "#ad51ed"];
const group = (x, y, body, s = 1, r = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${body}</g>`;
const path = (d, f = "none", c = "none", w = 2) =>
  `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}"/>`;
const dot = (x, y, r, f, c = "none", w = 2) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${c}" stroke-width="${w}"/>`;
const label = (
  x,
  y,
  t,
  size,
  c = ivory,
  anchor = "middle",
  font = "DejaVu Sans",
) =>
  `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="bold" fill="${c}" text-anchor="${anchor}">${t}</text>`;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const vertices = [
  [0, -90],
  [78, -45],
  [78, 45],
  [0, 90],
  [-78, 45],
  [-78, -45],
];
const hex = "M" + vertices.join(" ") + "Z";
const tiles = [];
["owf", "bsow", "sfdbs", "wosf", "fbw"].forEach((row, j) =>
  [...row].forEach((k, i) =>
    tiles.push([(i - (row.length - 1) / 2) * 156, (j - 2) * 135, k]),
  ),
);
const numbers = [5, 6, 11, 8, 3, 4, 9, 10, 12, 0, 6, 3, 9, 8, 11, 5, 4, 10, 2];
const styles = [
  ["Enamel", "103f58", "458873 a4d672 f6c453 96b4ca e88760 ead4a1"],
  ["Paper coast", "226b80", "429779 b4d97e ffd169 9eb9d3 ef946b f7dfac"],
  ["Little kingdoms", "17465c", "549869 a6cf63 f5bd43 90a6bb dc7d52 f7d589"],
  ["Salt &amp; ink", "396975", "77a88a c2cf8f ecca78 afbfbe dc9973 e9d8ae"],
];
function scene(id, view) {
  const [name, sea, palette] = styles[id],
    A = id === 0,
    B = id === 1,
    C = id === 2,
    D = id === 3;
  const phone = view === "phone",
    crop = view === "detail";
  const [width, height] = phone ? [390, 844] : crop ? [1080, 780] : [1440, 900];
  const color = (k) => "#" + palette.split(" ")["fswobd".indexOf(k)];
  const line = D ? "#443927" : "none";
  const shape = (d, f) => path(d, f, line, 1.7);
  const pine =
    shape("M-3 10h6v14h-6Z", "#74472d") +
    shape("M0 -27L-13 -4H-8L-19 14H19L8 -4H13Z", "#114e41") +
    path("M0 -25L-12 -5H-7L-17 13H0Z", "#24735b");
  const sheep =
    path("M-11 7v10M9 6v11", "none", ink, 4) +
    shape(
      "M-18 7Q-27 -4 -16 -10Q-12 -20 -3 -15Q9 -21 13 -12Q24 -10 17 3Q17 13 6 12Q0 18 -6 12Q-14 15 -18 7Z",
      ivory,
    ) +
    dot(16, -3, 8, ink) +
    dot(14, -5, 1.5, ivory) +
    path("M17 -7l9 -4", "none", ink, 4);
  const peak =
    shape("M-32 17L-4 -25L29 17Z", "#405570") +
    path("M-4 -25L-10 17H-32Z", "#637d96") +
    shape("M-17 -5L-4 -25L11 -6L1 -9L-4 -4L-9 -10Z", ivory);
  const brick =
    shape("M-26 15L-15 -9L-5 -14L8 -14L26 15Z", "#b74f35") +
    path("M-26 15L-15 -9L-5 -14L-9 3L1 15Z", "#ffbc79") +
    path("M-18 -4h13M-9 4h18", "none", "#823928", 2);
  const mill =
    shape("M-14 22L-9 -9H9L14 22Z", ivory) +
    shape("M-16 -8L0 -22L16 -8Z", "#b3492e") +
    path("M-4 22V12Q0 6 4 12V22Z", ink) +
    repeat(4, (i) =>
      group(
        0,
        -7,
        path("M0 0V-26H6V-10H0", ivory, "#71452a", 2),
        1,
        35 + i * 90,
      ),
    ) +
    dot(0, -7, 4, ink);
  const palm =
    path("M-8 23Q3 10 1 -10", "none", "#88522b", 6) +
    shape(
      "M0 -10Q-20 -22 -29 0Q-10 -9 0 -7Q-16 -4 -14 12L2 -6L17 9Q18 -6 6 -9L28 -5Q21 -20 5 -13Q12 -25 23 -23Q1 -31 0 -10Z",
      "#227557",
    );
  const grain =
    path("M0 22V-17", "none", "#895423", 3) +
    repeat(3, (i) =>
      group(
        0,
        i * 10 - 7,
        shape("M0 4Q-12 3 -12 -8Q-1 -7 0 4Q13 3 12 -8Q3 -7 0 4", "#a55d16"),
      ),
    ) +
    shape("M0 -10Q-10 -17 0 -26Q10 -17 0 -10", "#a55d16");
  const motifs = { f: pine, s: sheep, w: grain, o: peak, b: brick, d: palm };
  function terrain(k) {
    if (A) return group(0, -46, motifs[k], 0.9);
    const mine =
      shape("M-11 14V0L-6 -6H6L11 0V14Z", "#ad7842") +
      path("M-7 14V1Q0 -6 7 1V14Z", ink);
    const fence = path(
      "M-25 -3L21 4M-25 4L21 11M-20 -9V10M0 -6V14M18 -4V17",
      "none",
      "#875631",
      3,
    );
    const art = {
      f:
        group(-31, 5, pine, 0.76) +
        group(29, 8, pine, 0.65) +
        group(0, -2, pine, 1.12),
      o:
        group(22, 2, peak, 0.82) +
        group(-14, -2, peak, 1.04) +
        group(-7, 3, mine, 0.92),
      b:
        group(-26, 1, brick, 0.86) +
        group(1, -7, brick, 1.13) +
        group(25, 5, brick, 0.87) +
        path(
          "M-7 17V6H6V17ZM9 17V6H22V17ZM1 4V-7H14V4Z",
          "#973e2e",
          "#f9be84",
          1.6,
        ),
      s:
        group(-18, -3, fence) +
        group(26, 6, sheep, 0.68) +
        group(-8, 7, sheep, 0.94),
      w:
        group(-33, 5, grain, 0.65) +
        group(32, 7, grain, 0.55) +
        group(0, 0, mill, 0.94),
      d: group(-17, 3, palm) + group(17, 7, palm, 0.68),
    };
    let layers = "";
    if (B)
      layers =
        path("M-78 -7Q-40 -68 7 -46T78 -20V45L0 90L-78 45Z", "#ffffff43") +
        path("M-78 -5Q-21 -41 16 -21T78 -14V45L0 90L-78 45Z", "#18243323") +
        path("M-78 28Q-32 -5 20 14T78 21V45L0 90L-78 45Z", "#12283729") +
        path("M-78 25Q-32 -8 20 11T78 18", "none", "#ffffff90", 2);
    if (C)
      layers = repeat(2, (i) =>
        group(
          i ? 48 : -48,
          19,
          k === "w"
            ? repeat(4, (j) =>
                path("M-12 " + j * 6 + "l24 -10", "none", "#c08921", 3),
              )
            : k === "f"
              ? pine
              : k === "s"
                ? fence
                : k === "b"
                  ? brick
                  : k === "o"
                    ? peak
                    : palm,
          0.55,
        ),
      );
    if (D)
      layers =
        repeat(2, (i) =>
          group(
            i ? 41 : -41,
            13,
            repeat(8, (j) =>
              path(
                "M" + (j * 4 - 14) + " 8l7 -" + (8 + (j % 3) * 4),
                "none",
                "#493b2977",
                1.3,
              ),
            ),
          ),
        ) +
        path(
          "M-65 -19Q-43 -32 -21 -22M21 -23Q44 -34 65 -16M-34 46Q-7 60 34 45",
          "none",
          "#493b2988",
          1.6,
        );
    return layers + group(0, -42, art[k], C ? 1 : 0.93);
  }
  function ship(c, pirate = false) {
    const sail = [
      "M-4 -33L-28 5H-4ZM2 -23V5H23Z",
      "M-13 -31Q26 -35 25 -2Q4 -7 -20 4Q-8 -9 -13 -31Z",
      "M-5 -33L-29 4H-5ZM1 -29Q21 -19 24 3H1Z",
      "M-22 -29Q0 -24 19 -30L14 -3Q0 6 -16 -3Z",
    ][id];
    return (
      path("M-35 23q9 4 19 0t19 0t19 0t15 -1", "none", "#a1e6dd", 3) +
      path("M-3 10V-38", "none", ink, 4) +
      path("M-3 -39L17 -35L-3 -30Z", pirate ? "#ff5441" : ivory, ink, 1.5) +
      path(sail, c, ivory, 5) +
      path(sail, c, ink, 2.6) +
      (C
        ? path("M2 -24L19 1H2Z", ivory)
        : B
          ? path("M-6 -27Q8 -19 19 -12L23 -4Q7 -11 -6 -27", ivory)
          : D
            ? path("M-12 -26L-8 -2M0 -26V0M11 -27L8 -2", "none", ivory, 3)
            : "") +
      path(
        D
          ? "M-33 1Q-14 16 22 5L34 -5Q29 18 14 19H-18Z"
          : "M-32 6Q0 10 33 4L19 19H-20Z",
        c,
        ivory,
        5,
      ) +
      path("M-30 7Q0 12 31 5L19 19H-20Z", c, ink, 3) +
      (pirate
        ? dot(0, -12, 11, ink) +
          dot(0, -13, 8, ivory) +
          path("M-5 -10H5V-4H-5Z", ivory) +
          dot(-3, -13, 2, ink) +
          dot(3, -13, 2, ink)
        : "")
    );
  }
  function house(c, city) {
    const d = C
      ? city
        ? "M-24 15V-6L-12 -18L-4 -10V-17L8 -30L21 -17V15Z"
        : "M-18 14V-4L-4 -19H6L18 -4V14Z"
      : city
        ? "M-23 15V-5L-11 -16L0 -6V-23H6V-17H13V-23H20V15Z"
        : "M-16 14V-3L0 -18L16 -3V14Z";
    return (
      group(0, C ? 6 : 3, path(d, "#17253380", ink, 5)) +
      path(d, c, ivory, 6) +
      path(d, c, ink, 3) +
      (C
        ? path(
            city ? "M-4 -17L8 -30L21 -17Z" : "M-18 -4L-4 -19L10 -4Z",
            "#ffffff80",
            ink,
            2,
          )
        : "") +
      (A
        ? ""
        : path(
            city ? "M11 -15H18V13H11Z" : "M0 -15L14 -2V12H0Z",
            "#00000030",
          )) +
      path(city ? "M-14 14V4H-7V14M6 -6H13V1H6Z" : "M-4 14V3H4V14", ink)
    );
  }
  let board = "";
  for (const [scale, y, c] of [
    [1.25, 5, "#79e5da65"],
    [1.17, 5, "#a2eee4"],
    [1.13, C ? 13 : 7, "#8b5b38"],
    [1.12, 1, "#f5dda5"],
  ])
    for (const [x, t] of tiles) board += group(x, t + y, path(hex, c), scale);
  for (const [i, [x, y, k]] of tiles.entries()) {
    let tile =
      group(0, C ? 7 : 4, path(hex, "#3e342c99"), 0.96) +
      group(
        0,
        0,
        path(hex, color(k), D ? "#624d37" : ivory, D ? 2 : 3) + terrain(k),
        0.953,
      );
    if (A || C)
      tile += group(
        0,
        0,
        path("M-78 45V-45L0 -90L78 -45", "none", "#ffffff70", 5) +
          path("M-78 45L0 90L78 45V-45", "none", "#18233535", 6),
        0.91,
      );
    if (D) tile += group(0, 0, path(hex, "none", "#57402fa0", 1.25), 0.89);
    const n = numbers[i],
      p = 6 - Math.abs(7 - n),
      fg = n === 6 || n === 8 ? "#bb3127" : ink;
    if (n)
      tile += group(
        0,
        10,
        dot(0, 4, 30, "#18273355") +
          dot(0, 0, 30, ivory, D ? line : "#bf9558", 2) +
          (D ? dot(0, 0, 26, "none", "#987349", 1) : "") +
          label(
            0,
            6,
            n,
            phone ? 32 : 28,
            fg,
            "middle",
            D ? "DejaVu Serif" : "DejaVu Sans",
          ) +
          repeat(p, (j) => dot((j - (p - 1) / 2) * 7, 16, 2.45, fg)),
        phone ? 1.08 : 1,
      );
    else
      tile += group(
        0,
        13,
        path(
          "M-20 22L-11 -4Q-20 -26 0 -29Q20 -26 11 -4L20 22Z",
          ink,
          ivory,
          3,
        ) +
          path("M-10 -11Q0 -17 10 -11L7 -5H-7Z", ivory) +
          dot(-4, -10, 2, ink) +
          dot(4, -10, 2, ink) +
          path("M-9 0H10L17 8Z", "#ff5942"),
      );
    board += group(x, y, tile);
  }
  const anchor =
    dot(0, -15, 5, "none", ink, 4) +
    path("M0 -10V16M-9 -5H9M-16 2Q-14 15 0 16Q14 15 16 2", "none", ink, 4);
  for (const [i, e, k] of [
    [0, 5, "f"],
    [1, 0, ""],
    [6, 0, "w"],
    [11, 1, ""],
    [15, 2, "s"],
    [17, 2, ""],
    [16, 3, "b"],
    [7, 4, "o"],
    [3, 5, ""],
  ]) {
    const [x, y] = tiles[i],
      a = vertices[e],
      b = vertices[(e + 1) % 6],
      u = (a[0] + b[0]) * 0.85,
      v = (a[1] + b[1]) * 0.85;
    let pier = "";
    for (const pt of [a, b]) {
      const d = "M" + pt + "L" + u + " " + v;
      pier +=
        path(d, "none", ink, 12) +
        path(d, "none", "#c99055", 8) +
        `<path d="${d}" stroke="#795134" stroke-width="8" stroke-dasharray="2 7"/>`;
    }
    board += group(
      x,
      y,
      pier +
        group(
          u,
          v,
          dot(0, 0, 32, ivory, ink, 3) +
            group(0, -9, motifs[k] || anchor, 0.81) +
            `<rect x="-27" y="6" width="54" height="27" rx="12" fill="#143947" stroke="${ivory}" stroke-width="2"/>` +
            label(0, 27, k ? "2:1" : "3:1", 22),
          phone ? 1.16 : 1,
        ),
    );
  }
  let buildings = "";
  for (const [i, e, count, owner, city] of [
    [0, 1, 3, 0, 1],
    [2, 2, 2, 1, 0],
    [4, 2, 3, 2, 1],
    [6, 2, 2, 1, 1],
    [7, 1, 2, 0, 0],
    [13, 2, 2, 2, 0],
    [14, 0, 3, 1, 0],
    [16, 5, 2, 0, 0],
    [18, 1, 2, 2, 0],
  ]) {
    const [x, y] = tiles[i],
      c = colors[owner];
    for (let j = e; j < e + count; j++) {
      const a = vertices[j % 6],
        b = vertices[(j + 1) % 6];
      board += group(
        x + (a[0] + b[0]) / 2,
        y + (a[1] + b[1]) / 2,
        path("M-35 0H35", "none", ink, 18) +
          path("M-35 0H35", "none", c, 12) +
          path(
            D ? "M-26 -4v8M26 -4v8" : B ? "M-32 4H32" : "M-33 -3H33",
            "none",
            "#ffffff88",
            2,
          ),
        1,
        (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI,
      );
    }
    buildings += group(
      x + vertices[e][0],
      y + vertices[e][1],
      house(c, city),
      phone ? 1.23 : 1,
    );
  }
  board +=
    buildings +
    group(-330, -342, ship(colors[0]), 1.12) +
    group(330, -342, ship(colors[1]), 1.12) +
    group(386, 191, ship(colors[2]), 1.12) +
    group(-337, 246, ship("#202530", true), 1.4);
  const water =
    `<rect width="100%" height="100%" fill="#${sea}"/>` +
    repeat(phone ? 24 : 96, (i) =>
      group(
        (((i * 137.508) % 360) * width) / 360,
        125 + (((i * 73.71) % 233) * (height - 224)) / 233,
        path(
          D ? "M-21 0q5 -6 10 0t10 0t10 0t10 0M-9 6H9" : "M-16 0h22M0 6h13",
          "none",
          "#b3f8f72d",
          2,
        ),
      ),
    );
  const title =
    label(0, 0, "HEXLANDS   /   0" + (id + 1), 14, "#a3e2d9", "start") +
    label(0, 45, name, C && !phone ? 30 : 34, ivory, "start", "DejaVu Serif");
  const key = repeat(
    3,
    (i) =>
      group(i * 82, 0, house(colors[i], i === 0), 0.78) +
      label(i * 82 + 30, 6, [7, 5, 4][i], 18),
  );
  const compass =
    dot(0, 0, 33, "none", "#acd7cd", 1) +
    repeat(4, (i) =>
      group(
        0,
        0,
        path("M-6 0L0 -46L6 0Z", "#afdcd4") + path("M0 0V-46L6 0Z", "#639fa3"),
        1,
        i * 90,
      ),
    ) +
    label(0, -54, "N", 13);
  const content = crop
    ? group(805, 877, board, 2)
    : phone
      ? group(24, 55, title) +
        group(195, 405, board, 0.396) +
        group(100, 642, key) +
        group(
          0,
          753,
          repeat(4, (i) =>
            group(55 + i * 93, 0, ship(colors[i] || ink, i === 3), 0.96),
          ),
        )
      : group(48, 64, title) +
        group(720, 450, board) +
        group(67, 836, key) +
        group(1340, 793, compass);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" stroke-linejoin="round" stroke-linecap="round">${water + content}</svg>`;
}
if (typeof document !== "undefined") {
  const params = new URLSearchParams(location.search);
  document.body.innerHTML = scene(
    Math.max(0, "ABCD".indexOf(params.get("style"))),
    params.get("view"),
  );
} else {
  const fs = require("node:fs"),
    { Resvg } = require("@resvg/resvg-js");
  const save = (file, svg) => {
    fs.writeFileSync(file + ".svg", svg);
    fs.writeFileSync(file + ".png", new Resvg(svg).render().asPng());
  };
  let grid = "";
  for (let i = 0; i < 4; i++) {
    for (const view of ["board", "detail", "phone"])
      save("ABCD"[i] + "-" + view, scene(i, view));
    grid += group((i % 2) * 1440, Math.floor(i / 2) * 900, scene(i, "board"));
  }
  save(
    "comparison",
    `<svg xmlns="http://www.w3.org/2000/svg" width="2880" height="1800">${grid}</svg>`,
  );
}
