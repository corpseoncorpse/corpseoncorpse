// Генератор assets/profile.svg: окно в стиле Design Insites 2001 + вращающийся ASCII-сигил + neofetch-текст.
// Запуск: node tools/build-svg.js
const fs = require("fs");
const path = require("path");

const NICK = "corpseoncorpse";
const ROLE = "developer";
const STACK = ["C#, WPF, Git, SQL, Linux,", "C++, HTML, CSS, JS, Docker,", "Python, EJS"];

const FRAMES = 96, COLS = 46, ROWS = 28;
const CW = 6.6, LH = 11;           // ширина символа и высота строки в SVG (px)
const RAMP = " .,:;irtZ2SXW#@";

// ---------- нео-трайбл: те же контуры, что в одобренном макете (12.11.2026) ----------
// Порт canvas-рендера из макета: 5 слоёв по глубине, сжатие по X = cos(угла), яркость от поворота.
const PX = 6, PY = 10;                       // размер ячейки на «холсте», как в макете
const W = COLS * PX, H = ROWS * PY, SS = 4;  // SS: суперсэмплинг для сглаживания
const S = (H * 0.92) / 215;

function parsePath(d) {                      // M, L, C, Z -> полигон
  const t = d.match(/[MLCZ]|-?[\d.]+/g); const pts = []; let i = 0, cur = [0, 0], cmd;
  while (i < t.length) {
    if (/[MLCZ]/.test(t[i])) cmd = t[i++];
    if (cmd === "Z") continue;
    if (cmd === "M" || cmd === "L") { cur = [+t[i++], +t[i++]]; pts.push(cur); }
    else if (cmd === "C") {
      const p1 = [+t[i++], +t[i++]], p2 = [+t[i++], +t[i++]], p3 = [+t[i++], +t[i++]], p0 = cur;
      for (let k = 1; k <= 24; k++) {
        const u = k / 24, v = 1 - u;
        pts.push([v*v*v*p0[0] + 3*v*v*u*p1[0] + 3*v*u*u*p2[0] + u*u*u*p3[0], v*v*v*p0[1] + 3*v*v*u*p1[1] + 3*v*u*u*p2[1] + u*u*u*p3[1]]);
      }
      cur = p3;
    }
  }
  return pts;
}
const CENTER = ["M0,-98 L3,0 L0,98 L-3,0Z", "M-34,-55 L0,-52 L34,-55 L0,-58Z"];
const HALF = ["M3,-40 C25,-55 50,-80 70,-98 C52,-74 30,-50 4,-34Z", "M20,-60 C30,-62 40,-70 44,-84 C40,-66 32,-58 22,-55Z",
  "M4,-10 C35,-20 70,-30 96,-60 C76,-28 42,-8 4,-4Z", "M4,10 C40,15 70,35 90,72 C64,40 36,24 4,16Z",
  "M50,32 C58,30 66,22 70,12 C68,26 62,34 54,38Z", "M3,40 C18,55 26,75 22,98 C18,76 10,60 2,48Z"];
const circle = (r) => Array.from({ length: 96 }, (_, k) => [r * Math.cos(k / 96 * 2 * Math.PI), r * Math.sin(k / 96 * 2 * Math.PI)]);
const SHAPES = [];                           // каждая фигура = набор контуров, заливка even-odd
for (const d of CENTER) SHAPES.push([parsePath(d)]);
for (const d of HALF) { const p = parsePath(d); SHAPES.push([p]); SHAPES.push([p.map(([x, y]) => [-x, y])]); }
SHAPES.push([circle(21), circle(19)]);       // кольцо (обводка 2px в макете)

function fillLayer(buf, a, b, e) {            // x' = a*x + e, y' = b*y + H/2, в суперсэмпл-пикселях
  const BW = W * SS, BH = H * SS;
  for (const shape of SHAPES) {
    const polys = shape.map((p) => p.map(([x, y]) => [(a * x + e) * SS, (b * y + H / 2) * SS]));
    let y0 = Infinity, y1 = -Infinity;
    for (const p of polys) for (const q of p) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    for (let py = Math.max(0, Math.floor(y0)); py <= Math.min(BH - 1, Math.ceil(y1)); py++) {
      const yc = py + 0.5, xs = [];
      for (const p of polys) for (let k = 0; k < p.length; k++) {
        const [xa, ya] = p[k], [xb, yb] = p[(k + 1) % p.length];
        if ((ya <= yc) !== (yb <= yc)) xs.push(xa + ((yc - ya) / (yb - ya)) * (xb - xa));
      }
      xs.sort((m, n) => m - n);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.ceil(xs[k] - 0.5)), xb = Math.min(BW - 1, Math.floor(xs[k + 1] - 0.5));
        for (let px = xa; px <= xb; px++) buf[py * BW + px] = 1;
      }
    }
  }
}

let seed = 1234;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const BG = []; for (let i = 0; i < ROWS * COLS; i++) BG.push(rnd() < 0.035 ? (rnd() < 0.5 ? "." : "·") : " ");

function renderFrame(i) {
  const ang = ((i + 0.5) / FRAMES) * 2 * Math.PI, c = Math.cos(ang), sn = Math.sin(ang);
  const BW = W * SS, BH = H * SS, acc = new Float32Array(W * H), layer = new Uint8Array(BW * BH);
  for (let z = -4; z <= 4; z += 2) {          // слои по глубине, как drawImage с globalAlpha
    layer.fill(0);
    fillLayer(layer, c * S, S, W / 2 + z * sn * S);
    const g = z === 4 ? 1 : 0.55;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let cov = 0;
      for (let v = 0; v < SS; v++) for (let u = 0; u < SS; u++) cov += layer[(y * SS + v) * BW + x * SS + u];
      const src = (cov / (SS * SS)) * g, k = y * W + x;
      acc[k] = src + acc[k] * (1 - src);
    }
  }
  const light = 0.45 + 0.55 * Math.abs(c), rows = [];
  for (let r = 0; r < ROWS; r++) {
    let line = "";
    for (let q = 0; q < COLS; q++) {
      let sum = 0;
      for (let y = 0; y < PY; y += 2) for (let x = 0; x < PX; x += 2) sum += acc[(r * PY + y) * W + q * PX + x];
      const v = Math.min(1, sum / 15) * light;
      line += v < 0.04 ? BG[r * COLS + q] : RAMP[Math.min(RAMP.length - 1, 1 + Math.floor(Math.pow(v, 0.75) * (RAMP.length - 1)))];
    }
    rows.push(line);
  }
  return rows;
}

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const frames = [];
for (let i = 0; i < FRAMES; i++) frames.push(renderFrame(i));
if (process.argv[2] === "preview") { for (const k of [0, 4, 9, 18]) console.log(`--- ${k}\n` + frames[k].join("\n")); process.exit(0); }

// ---------- SVG ----------
const SW = 860, SH = 400;
const winX = 12, winY = 12, winW = SW - 24, winH = SH - 24;
const bodyX = winX + 6, bodyY = winY + 34, bodyW = winW - 12, bodyH = winH - 34 - 6;
const sigX = bodyX + 20, sigY = bodyY + 20;                   // левый край ASCII
const txtX = bodyX + 380;
const DUR = 6.5;

let svg = "";
svg += `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}" role="img" aria-label="${NICK}">\n`;
svg += `<defs>
<linearGradient id="chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8dae0"/><stop offset=".5" stop-color="#9ea1aa"/><stop offset="1" stop-color="#c4c6cd"/></linearGradient>
<linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfd1d8"/><stop offset=".55" stop-color="#8d909a"/><stop offset="1" stop-color="#b5b8c0"/></linearGradient>
<radialGradient id="glow" cx=".3" cy=".45" r=".7"><stop offset="0" stop-color="#2a2d38"/><stop offset="1" stop-color="#0a0b0f"/></radialGradient>
<pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#fff" opacity=".035"/></pattern>
</defs>
<style>
.m{font-family:Consolas,"Cascadia Mono","DejaVu Sans Mono","Courier New",monospace}
.f{opacity:0;animation:spin ${DUR}s steps(1,end) infinite}
@keyframes spin{0%{opacity:1}${(100 / FRAMES).toFixed(3)}%{opacity:0}100%{opacity:0}}
.sig{font-size:11px;fill:#d7d9e0;white-space:pre}
.k{fill:#8f93a0;font-size:15px}.v{fill:#e6e8ee;font-size:15px}.n{fill:#ffffff;font-size:18px}.d{fill:#cfd2da;font-size:15px}
</style>\n`;
// фон страницы
svg += `<rect width="${SW}" height="${SH}" fill="#050507"/>\n`;
// окно: внешняя фаска
svg += `<rect x="${winX}" y="${winY}" width="${winW}" height="${winH}" fill="#a9acb5"/>\n`;
svg += `<path d="M${winX} ${winY + winH}V${winY}H${winX + winW}" fill="none" stroke="#f1f2f6" stroke-width="2"/>\n`;
svg += `<path d="M${winX + winW} ${winY}V${winY + winH}H${winX}" fill="none" stroke="#3b3d46" stroke-width="2"/>\n`;
// заголовок (пустой)
const tbX = winX + 5, tbY = winY + 5, tbW = winW - 10, tbH = 24;
svg += `<rect x="${tbX}" y="${tbY}" width="${tbW}" height="${tbH}" fill="url(#bar)"/>\n`;
svg += `<path d="M${tbX} ${tbY + tbH}V${tbY}H${tbX + tbW}" fill="none" stroke="#f4f5f8"/>\n`;
svg += `<path d="M${tbX + tbW} ${tbY}V${tbY + tbH}H${tbX}" fill="none" stroke="#4a4c56"/>\n`;
// грипы-точки слева (3 ряда по 2, как рифлёная ручка)
for (let r = 0; r < 3; r++) for (let q = 0; q < 6; q++) {
  const gx = tbX + 10 + q * 5, gy = tbY + 6 + r * 5;
  svg += `<rect x="${gx}" y="${gy}" width="2" height="2" fill="#f4f5f8"/><rect x="${gx + 1}" y="${gy + 1}" width="2" height="2" fill="#3b3d46"/>\n`;
}
// две квадратные кнопки справа
for (const k of [0, 1]) {
  const bx = tbX + tbW - 22 - k * 22 - 2 + 0, by = tbY + 3, bs = 18;
  svg += `<rect x="${bx}" y="${by}" width="${bs}" height="${bs}" fill="url(#chrome)"/>\n`;
  svg += `<path d="M${bx} ${by + bs}V${by}H${bx + bs}" fill="none" stroke="#fff"/><path d="M${bx + bs} ${by}V${by + bs}H${bx}" fill="none" stroke="#33353d"/>\n`;
  svg += `<rect x="${bx + 6}" y="${by + 6}" width="6" height="6" fill="none" stroke="#4a4c56"/>\n`;
}
// тело окна, утопленное
svg += `<rect x="${bodyX}" y="${bodyY}" width="${bodyW}" height="${bodyH}" fill="url(#glow)"/>\n`;
svg += `<rect x="${bodyX}" y="${bodyY}" width="${bodyW}" height="${bodyH}" fill="url(#scan)"/>\n`;
svg += `<path d="M${bodyX} ${bodyY + bodyH}V${bodyY}H${bodyX + bodyW}" fill="none" stroke="#3b3d46" stroke-width="2"/>\n`;
svg += `<path d="M${bodyX + bodyW} ${bodyY}V${bodyY + bodyH}H${bodyX}" fill="none" stroke="#e8e9ee" stroke-width="2"/>\n`;
// разделитель
svg += `<path d="M${txtX - 28} ${bodyY + 16}V${bodyY + bodyH - 16}" stroke="#3b3d46"/><path d="M${txtX - 27} ${bodyY + 16}V${bodyY + bodyH - 16}" stroke="#e8e9ee" opacity=".5"/>\n`;

// кадры сигила
for (let i = 0; i < FRAMES; i++) {
  const delay = (-(DUR) + (i * DUR) / FRAMES).toFixed(3);
  svg += `<g class="f m sig" style="animation-delay:${delay}s">`;
  frames[i].forEach((ln, r) => {
    if (ln.trim() === "") return;
    svg += `<text x="${sigX}" y="${sigY + r * LH}" textLength="${(COLS * CW).toFixed(1)}" lengthAdjust="spacing" xml:space="preserve">${esc(ln)}</text>`;
  });
  svg += `</g>\n`;
}

// neofetch-текст
const ty = bodyY + 70, lh = 26;
let y = ty;
svg += `<g class="m">\n`;
svg += `<text x="${txtX}" y="${y}" class="d" xml:space="preserve">✧₊˚. ♱ .˚₊✧</text>\n`; y += lh + 4;
svg += `<text x="${txtX}" y="${y}" class="n">${NICK}</text>\n`; y += 20;
svg += `<text x="${txtX}" y="${y}" class="k">${"─".repeat(26)}</text>\n`; y += lh;
svg += `<text x="${txtX}" y="${y}" xml:space="preserve"><tspan class="k">role   </tspan><tspan class="v">${ROLE}</tspan></text>\n`; y += lh;
STACK.forEach((s, i) => {
  svg += `<text x="${txtX}" y="${y}" xml:space="preserve"><tspan class="k">${i === 0 ? "stack  " : "       "}</tspan><tspan class="v">${esc(s)}</tspan></text>\n`; y += 22;
});
y += 4;
svg += `<text x="${txtX}" y="${y}" xml:space="preserve"><tspan class="k">repos  </tspan><tspan class="v" id="repos">0</tspan><tspan class="k">  ·  stars  </tspan><tspan class="v" id="stars">0</tspan></text>\n`; y += lh + 6;
svg += `<text x="${txtX}" y="${y}" class="d" xml:space="preserve">⛧ ˚ ⋆ ♱ ⋆ ˚ ⛧</text>\n`;
svg += `</g>\n</svg>\n`;

const out = path.join(__dirname, "..", "assets", "profile.svg");
fs.writeFileSync(out, svg);
console.log("written", out, (svg.length / 1024).toFixed(1) + " KB");
