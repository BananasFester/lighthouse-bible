// ================= story art =================
// A soft, hand drawn picture for each story on the kids' path. Each one is built from organic shapes
// (smooth uneven curves, layered hills, gentle light from gradients) and seeded random numbers, so it looks
// hand made but is the same every time. People are soft silhouettes without faces; Jesus is a figure of light.
// The pictures sit at the top of a lesson's story cards and pan a little from card to card.
const SCENE_W = 400, SCENE_H = 240;
const SKIES = {
  dawn: [["#efb59e", 0], ["#f8cfae", 0.45], ["#fde6c4", 0.8], ["#fff2da", 1]],
  day: [["#9ecbe0", 0], ["#c9e2e4", 0.5], ["#f4ead2", 0.85], ["#fbf0da", 1]],
  gold: [["#efc48f", 0], ["#f8dcae", 0.55], ["#fff0d4", 1]],
  dusk: [["#b694b4", 0], ["#e9a98d", 0.5], ["#f8c99a", 0.8], ["#fde0b4", 1]],
  night: [["#1b1d46", 0], ["#2f3268", 0.5], ["#5a4f80", 0.82], ["#a77f7c", 1]],
  storm: [["#7a8299", 0], ["#aaa9b6", 0.5], ["#dccbb6", 0.85], ["#f0dcc0", 1]]
};
// mix two #rrggbb colors
const mixc = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
function sceneKit(id, seed) {
  const r = seeded(seed), defs = [], P = "sc-" + id + "-";
  let n = 0;
  const rnd = (a, b) => a + r() * (b - a);
  const stops = list => list.map(([c, o, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ""}/>`).join("");
  const lin = (list, x2 = 0, y2 = 1) => { const g = P + n++; defs.push(`<linearGradient id="${g}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`); return `url(#${g})`; };
  const rad = (list, fx, fy) => { const g = P + n++; defs.push(`<radialGradient id="${g}"${fx != null ? ` fx="${fx}" fy="${fy}"` : ""}>${stops(list)}</radialGradient>`); return `url(#${g})`; };
  const K = {
    r, rnd,
    sky: kind => `<rect width="${SCENE_W}" height="${SCENE_H}" fill="${lin(SKIES[kind])}"/>`,
    // soft light: a circle that fades to nothing
    glow: (x, y, rr, c, op = 0.8, cls = "") => `<circle${cls ? ` class="${cls}"` : ""} cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr)}" fill="${rad([[c, 0, op], [c, 0.35, op * 0.45], [c, 1, 0]])}"/>`,
    sun: (x, y, rr, c = "#fff4d6") => K.glow(x, y, rr * 5, "#ffd98f", 0.55, "breathe") + `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr)}" fill="${rad([["#fffaf0", 0], [c, 0.7], ["#ffe2a6", 1]])}"/>`,
    // long soft beams from a light, fading as they go
    rays: (x, y, angles, len, c = "#fff3cf", op = 0.35) => `<g class="breathe">${angles.map(a => {
      const t = a * Math.PI / 180, w = rnd(0.05, 0.09), ex = x + Math.cos(t) * len, ey = y + Math.sin(t) * len;
      const l1 = [x + Math.cos(t - w) * len, y + Math.sin(t - w) * len], l2 = [x + Math.cos(t + w) * len, y + Math.sin(t + w) * len];
      return `<path d="M${f1(x)} ${f1(y)}L${f1(l1[0])} ${f1(l1[1])}Q${f1(ex)} ${f1(ey)} ${f1(l2[0])} ${f1(l2[1])}Z" fill="${lin([[c, 0, op], [c, 1, 0]], Math.cos(t) > 0 ? 1 : 0, Math.sin(t) > 0 ? 1 : 0)}"/>`;
    }).join("")}</g>`,
    stars: (count, ymax, big = 5) => {
      let h = "";
      for (let i = 0; i < count; i++) {
        const x = rnd(4, SCENE_W - 4), y = Math.pow(r(), 1.3) * ymax, rr = rnd(0.35, 1.05);
        h += `<circle class="tw" style="animation-delay:-${f1(rnd(0, 4))}s" cx="${f1(x)}" cy="${f1(y)}" r="${rr.toFixed(2)}" opacity="${rnd(0.45, 1).toFixed(2)}"/>`;
      }
      for (let i = 0; i < big; i++) h += K.sparkle(rnd(10, SCENE_W - 10), rnd(6, ymax * 0.8), rnd(2.4, 3.6));
      return `<g fill="#fffbe9">${h}</g>`;
    },
    sparkle: (x, y, a, c = "#fffbe9") => { const q = a * 0.16; return `<path class="tw" style="animation-delay:-${f1(rnd(0, 4))}s" d="M${f1(x)} ${f1(y - a)}Q${f1(x + q)} ${f1(y - q)} ${f1(x + a)} ${f1(y)}Q${f1(x + q)} ${f1(y + q)} ${f1(x)} ${f1(y + a)}Q${f1(x - q)} ${f1(y + q)} ${f1(x - a)} ${f1(y)}Q${f1(x - q)} ${f1(y - q)} ${f1(x)} ${f1(y - a)}Z" fill="${c}"/>`; },
    cloud: (x, y, w, op = 0.85, c = "#ffffff", cls = "drift") => {
      const fill = rad([[c, 0, op], [c, 0.55, op * 0.6], [c, 1, 0]]);
      let h = `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(w)}" ry="${f1(w * 0.2)}" fill="${fill}"/>`;
      for (let i = 0; i < 3; i++) { const cx = x + rnd(-0.55, 0.5) * w, rr = w * rnd(0.22, 0.36); h += `<ellipse cx="${f1(cx)}" cy="${f1(y - rr * 0.35)}" rx="${f1(rr)}" ry="${f1(rr * 0.62)}" fill="${fill}"/>`; }
      return `<g class="${cls}" style="animation-delay:-${f1(rnd(0, 30))}s">${h}</g>`;
    },
    // a line of rolling ground across the picture (returns the path and its points, to stand things on)
    ridge: (y, amp, step = 60, x0 = -20, x1 = SCENE_W + 20) => {
      const pts = [];
      for (let x = x0; x < x1; x += step * rnd(0.7, 1.3)) pts.push([x, y + rnd(-1, 1) * amp]);
      pts.push([x1, y + rnd(-1, 1) * amp]);
      return { d: smooth(pts) + `V${SCENE_H + 4}H${f1(x0)}Z`, pts, at: x => yAt(pts, x) };
    },
    // ground drawn through the given points down to the bottom, with a sunlit rim and a soft brushed texture
    land: (pts, fill, op = 1, rim = "#fff3d2") => {
      const top = smooth(pts), at = x => yAt(pts, x), x0 = pts[0][0], x1 = pts[pts.length - 1][0];
      let svg = `<path d="${top}V${SCENE_H + 4}H${f1(x0)}Z" fill="${fill}"${op < 1 ? ` opacity="${op}"` : ""}/>`;
      if (op >= 0.9) {
        svg += `<path d="${top}" fill="none" stroke="${rim}" stroke-width="1.3" stroke-linecap="round" opacity=".38"/>`;
        let dk = "", lt = "";
        for (let i = 0; i < 26 * (x1 - x0) / SCENE_W; i++) {
          const x = rnd(x0 + 6, x1 - 6), yy = at(x) + rnd(4, 30), l = rnd(6, 18), q = rnd(-1.6, 0.6);
          const seg = `M${f1(x)} ${f1(yy)}q${f1(l / 2)} ${f1(q)} ${f1(l)} ${f1(q * 0.4)}`;
          if (i % 3) dk += seg; else lt += seg;
        }
        svg += `<path d="${dk}" fill="none" stroke="#4a3418" stroke-width="1.1" stroke-linecap="round" opacity=".06"/><path d="${lt}" fill="none" stroke="#fff6dc" stroke-width="1" stroke-linecap="round" opacity=".13"/>`;
      }
      return { svg, at };
    },
    hill: (y, amp, fill, op = 1, step, rim) => K.land(K.ridge(y, amp, step).pts, fill, op, rim),
    // a soft band of morning mist that drifts
    mist: (y, hh, c = "#fff4e0", op = 0.6) => `<rect class="drift" x="-30" y="${f1(y - hh / 2)}" width="${SCENE_W + 60}" height="${f1(hh)}" fill="${lin([[c, 0, 0], [c, 0.5, op], [c, 1, 0]])}"/>`,
    // little rounded trees far away along a ground line
    grove: (at, x0, x1, count, c, s = 1) => { let h = ""; for (let i = 0; i < count; i++) { const x = rnd(x0, x1), y = at(x) + 1, k = s * rnd(0.6, 1.2); h += `<path d="M${f1(x)} ${f1(y)}v${f1(-3 * k)}" stroke="${mixc(c, "#000000", 0.2)}" stroke-width="${f1(0.8 * k)}"/><ellipse cx="${f1(x)}" cy="${f1(y - 5 * k)}" rx="${f1(3.2 * k)}" ry="${f1(4 * k)}" fill="${c}"/>`; } return h; },
    rock: (x, y, s, c = "#b49a86") => { const pts = [[-9, 0], [-8, -4], [-4, -7.5], [1, -8], [6, -6], [9, -2], [9.5, 0]].map(([a, b]) => [x + (a + rnd(-0.8, 0.8)) * s, y + (b + rnd(-0.8, 0.6)) * s]); return `<path d="${smooth(pts)}Z" fill="${lin([[mixc(c, "#ffffff", 0.25), 0], [c, 0.5], [mixc(c, "#000000", 0.2), 1]])}"/><path d="M${f1(x - 5 * s)} ${f1(y - 5.6 * s)}q${f1(3 * s)} -${f1(1.6 * s)} ${f1(6 * s)} -${f1(0.4 * s)}" fill="none" stroke="#fff8e8" stroke-width="${f1(0.8 * s)}" stroke-linecap="round" opacity=".5"/>`; },
    butterfly: (x, y, c = "#f6b26b") => `<g class="flutter" style="animation-delay:-${f1(rnd(0, 3))}s"><path d="M${f1(x)} ${f1(y)}c-2.4 -3 -5 -2 -3.6 .6c-1.6 1.6 .4 3 3.6 -.6zM${f1(x)} ${f1(y)}c2.4 -3 5 -2 3.6 .6c1.6 1.6 -.4 3 -3.6 -.6z" fill="${c}"/></g>`,
    // the warm light over the whole picture, and a soft warm edge
    finish: (lx = 300, ly = 60) => `<rect width="${SCENE_W}" height="${SCENE_H}" fill="${rad([["#ffd27a", 0, 0.55], ["#ffb86b", 0.5, 0.18], ["#ffb86b", 1, 0]], lx / SCENE_W, ly / SCENE_H)}" style="mix-blend-mode:soft-light"/><rect width="${SCENE_W}" height="${SCENE_H}" fill="${rad([["#7a4a2a", 0.6, 0], ["#7a4a2a", 1, 0.22]])}"/>`,
    fill: (top, bottom) => lin([[top, 0], [bottom, 1]]),
    // the sea: a calm band with uneven swells, glints under a light and a few ripples
    sea: (y, colors, swell = 3) => {
      let h = `<rect y="${y}" width="${SCENE_W}" height="${SCENE_H - y}" fill="${lin([[colors[0], 0], [colors[1], 1]])}"/>`;
      for (let k = 0; k < 3; k++) {
        const yy = y + 10 + k * (SCENE_H - y) / 3.2, pts = [];
        for (let x = -20; x < SCENE_W + 30; x += rnd(30, 56)) pts.push([x, yy + rnd(-1, 1) * swell * (1 + k * 0.5)]);
        h += `<path class="sway" style="animation-delay:-${k * 1.3}s" d="${smooth(pts)}" fill="none" stroke="#fff" stroke-width="${1 + k * 0.4}" stroke-linecap="round" opacity="${(0.18 + k * 0.08).toFixed(2)}"/>`;
      }
      return h;
    },
    ripples: (x0, x1, y0, y1, count, c = "#fff", op = 0.45) => { let d = ""; for (let i = 0; i < count; i++) { const x = rnd(x0, x1), y = rnd(y0, y1), l = rnd(4, 14); d += `M${f1(x)} ${f1(y)}q${f1(l / 2)} -${rnd(0.5, 1.4).toFixed(1)} ${f1(l)} 0`; } return `<path d="${d}" fill="none" stroke="${c}" stroke-width="1" stroke-linecap="round" opacity="${op}"/>`; },
    glints: (cx, y0, y1, c = "#fff6dc") => { let d = ""; for (let y = y0; y < y1; y += rnd(2.4, 5)) { const w = rnd(3, 16) * (1 - (y - y0) / (y1 - y0) * 0.6), x = cx - w / 2 + rnd(-14, 14); d += `M${f1(x)} ${f1(y)}h${f1(w)}`; } return `<path class="breathe" d="${d}" stroke="${c}" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>`; },
    // grass blades along a ground line
    tufts: (at, x0, x1, count, c, h = 5) => { let d = ""; for (let i = 0; i < count; i++) { const x = rnd(x0, x1), y = at(x) + 1; for (let j = 0; j < 3; j++) { const lean = rnd(-2.4, 2.4), hh = h * rnd(0.6, 1.2); d += `M${f1(x + j * 1.6)} ${f1(y)}q${f1(lean * 0.3)} -${f1(hh * 0.6)} ${f1(lean)} -${f1(hh)}`; } } return `<path d="${d}" fill="none" stroke="${c}" stroke-width="1.1" stroke-linecap="round"/>`; },
    flowers: (at, x0, x1, count, colors) => { let h = ""; for (let i = 0; i < count; i++) { const x = rnd(x0, x1), y = at(x) - rnd(1, 4), c = colors[i % colors.length]; h += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${rnd(1.1, 1.9).toFixed(2)}" fill="${c}"/><circle cx="${f1(x)}" cy="${f1(y)}" r=".5" fill="#fff6c8"/>`; } return h; },
    tree: (x, y, s, leaf, trunk = "#7a5a45", hl = "#ffffff") => {
      let h = `<path d="M${f1(x - 2.2 * s)} ${f1(y)}C${f1(x - 1.4 * s)} ${f1(y - 10 * s)} ${f1(x - 2 * s)} ${f1(y - 18 * s)} ${f1(x - 0.6 * s)} ${f1(y - 26 * s)}L${f1(x + 1.2 * s)} ${f1(y - 26 * s)}C${f1(x + 0.6 * s)} ${f1(y - 16 * s)} ${f1(x + 1.6 * s)} ${f1(y - 8 * s)} ${f1(x + 2.6 * s)} ${f1(y)}Z" fill="${trunk}"/>`;
      const blobs = [[0, -34, 13], [-9, -29, 9.5], [9, -30, 10], [-4, -41, 9], [6, -40, 8.5], [0, -26, 8]];
      const g = rad([[hl, 0, 0.35], [hl, 1, 0]], 0.3, 0.25);
      h += blobs.map(([dx, dy, rr]) => `<circle cx="${f1(x + (dx + rnd(-1.2, 1.2)) * s)}" cy="${f1(y + (dy + rnd(-1.2, 1.2)) * s)}" r="${f1(rr * s * rnd(0.9, 1.1))}" fill="${leaf}"/>`).join("");
      h += `<ellipse cx="${f1(x + 2 * s)}" cy="${f1(y - 25 * s)}" rx="${f1(13 * s)}" ry="${f1(5 * s)}" fill="#2c3a1c" opacity=".14"/>`;
      h += `<circle cx="${f1(x - 3 * s)}" cy="${f1(y - 38 * s)}" r="${f1(16 * s)}" fill="${g}"/>`;
      for (let i = 0; i < 7; i++) h += `<circle cx="${f1(x + rnd(-11, 8) * s)}" cy="${f1(y + rnd(-46, -30) * s)}" r="${f1(rnd(0.8, 1.6) * s)}" fill="#fff3c4" opacity=".45"/>`;
      return h;
    },
    // a person as a soft silhouette: a shaded robe, a head cloth draped to the shoulders, no face.
    // o: { kneel, up (arms raised), wave, child, bare (no head cloth), veil (its color), staff, light, carry (a sheep on the shoulders) }
    person: (x, y, hgt, c, o = {}) => {
      if (o.light) c = "#fff6e2";
      const h = o.kneel ? hgt * 0.7 : hgt, w = hgt * (o.child ? 0.24 : 0.2), hr = hgt * (o.child ? 0.11 : 0.085);
      const hy = y - h + hr * 1.15, sy = hy + hr * 1.55, lean = (o.lean || 0) * hgt;
      let s = "";
      if (o.light) s += K.glow(x, y - h * 0.5, hgt * 1.25, "#fff1c2", 0.8, "breathe");
      if (o.staff) s += `<path d="M${f1(x + w * 0.95)} ${f1(y + 1)}L${f1(x + w * 0.8)} ${f1(y - h * 1.05)}q${f1(-hgt * 0.02)} -${f1(hgt * 0.13)} ${f1(-hgt * 0.11)} -${f1(hgt * 0.06)}" fill="none" stroke="${o.staffc || "#6d5340"}" stroke-width="${f1(Math.max(1, hgt * 0.032))}" stroke-linecap="round"/>`;
      const robe = lin([[mixc(c, "#ffffff", 0.22), 0], [c, 0.5], [mixc(c, "#000000", 0.18), 1]], 1, 0);
      s += `<path d="M${f1(x - w)} ${f1(y)}C${f1(x - w * 0.96)} ${f1(y - (y - sy) * 0.45)} ${f1(x - w * 0.78 + lean)} ${f1(sy + (y - sy) * 0.2)} ${f1(x - w * 0.52 + lean)} ${f1(sy)}Q${f1(x + lean)} ${f1(sy - hr * 0.5)} ${f1(x + w * 0.52 + lean)} ${f1(sy)}C${f1(x + w * 0.8 + lean)} ${f1(sy + (y - sy) * 0.2)} ${f1(x + w * 0.98)} ${f1(y - (y - sy) * 0.45)} ${f1(x + w * 1.02)} ${f1(y)}Q${f1(x)} ${f1(y + h * 0.035)} ${f1(x - w)} ${f1(y)}Z" fill="${robe}"/>`;
      if (o.coat) {
        const cid = P + n++;
        defs.push(`<clipPath id="${cid}"><path d="M${f1(x - w)} ${f1(y)}C${f1(x - w * 0.96)} ${f1(y - (y - sy) * 0.45)} ${f1(x - w * 0.78 + lean)} ${f1(sy + (y - sy) * 0.2)} ${f1(x - w * 0.52 + lean)} ${f1(sy)}H${f1(x + w * 0.52 + lean)}C${f1(x + w * 0.8 + lean)} ${f1(sy + (y - sy) * 0.2)} ${f1(x + w * 0.98)} ${f1(y - (y - sy) * 0.45)} ${f1(x + w * 1.02)} ${f1(y)}Z"/></clipPath>`);
        const bw = w * 2.1 / o.coat.length;
        s += `<g clip-path="url(#${cid})" opacity=".82">${o.coat.map((cc, i) => { const bx = x - w * 1.05 + i * bw; return `<path d="M${f1(bx + (bx - x) * -0.35)} ${f1(sy - 2)}Q${f1(bx + bw * 0.2)} ${f1((sy + y) / 2)} ${f1(bx)} ${f1(y + 2)}h${f1(bw)}Q${f1(bx + bw * 1.2)} ${f1((sy + y) / 2)} ${f1(bx + bw + (bx + bw - x) * -0.35)} ${f1(sy - 2)}z" fill="${cc}"/>`; }).join("")}</g>`;
      }
      s += `<path d="M${f1(x - w * 0.1 + lean)} ${f1(sy + h * 0.08)}Q${f1(x + w * 0.05)} ${f1(y - h * 0.4)} ${f1(x - w * 0.15)} ${f1(y - 1)}" fill="none" stroke="${mixc(c, "#000000", 0.25)}" stroke-width=".7" opacity=".45"/>`;
      if (o.up || o.wave) {
        const aw = Math.max(1.2, hgt * 0.065);
        const arm = side => `<path d="M${f1(x + side * w * 0.5 + lean)} ${f1(sy + hr * 0.4)}Q${f1(x + side * w * 1.15 + lean)} ${f1(sy - h * 0.14)} ${f1(x + side * w * 1.2 + lean)} ${f1(sy - h * 0.34)}" fill="none" stroke="${c}" stroke-width="${f1(aw)}" stroke-linecap="round"/>`;
        s += o.up ? arm(-1) + arm(1) : arm(1);
      }
      if (o.carry) s += K.sheep(x + lean - hgt * 0.02, sy + hr * 1.1, hgt * 0.03, "#fffaf0", mixc(c, "#000000", 0.05));
      const hx = x + lean;
      if (o.bare || o.child) s += `<circle cx="${f1(hx)}" cy="${f1(hy)}" r="${f1(hr)}" fill="${mixc(c, "#000000", 0.08)}"/>`;
      else {
        const v = o.veil || mixc(c, "#ffffff", 0.2);
        s += `<path d="M${f1(hx - hr * 1.3)} ${f1(sy + hr * 0.9)}C${f1(hx - hr * 1.55)} ${f1(hy - hr * 0.3)} ${f1(hx - hr * 0.85)} ${f1(hy - hr * 1.4)} ${f1(hx)} ${f1(hy - hr * 1.32)}C${f1(hx + hr * 0.85)} ${f1(hy - hr * 1.4)} ${f1(hx + hr * 1.55)} ${f1(hy - hr * 0.3)} ${f1(hx + hr * 1.3)} ${f1(sy + hr * 0.9)}Q${f1(hx)} ${f1(sy + hr * 0.2)} ${f1(hx - hr * 1.3)} ${f1(sy + hr * 0.9)}Z" fill="${v}"/>`;
        s += `<ellipse cx="${f1(hx + hr * 0.12)}" cy="${f1(hy + hr * 0.15)}" rx="${f1(hr * 0.62)}" ry="${f1(hr * 0.8)}" fill="${mixc(c, "#000000", o.light ? 0.04 : 0.22)}" opacity="${o.light ? 0.5 : 0.9}"/>`;
      }
      return s;
    },
    sheep: (x, y, s, wool = "#fbf6ea", face = "#5b4a45", flip = false) => {
      const d = flip ? -1 : 1;
      let h = `<path d="M${f1(x - 5 * s)} ${f1(y)}v${f1(-3 * s)}M${f1(x - 2 * s)} ${f1(y)}v${f1(-3 * s)}M${f1(x + 2.5 * s)} ${f1(y)}v${f1(-3 * s)}M${f1(x + 5 * s)} ${f1(y)}v${f1(-3 * s)}" stroke="${face}" stroke-width="${f1(1.2 * s)}" stroke-linecap="round"/>`;
      for (const [dx, dy, rr] of [[-4.5, -6, 3.6], [-1, -7.4, 4], [3, -6.8, 3.8], [5.4, -5.4, 3], [0, -4.6, 4.2], [-4, -4.4, 3.2]]) h += `<circle cx="${f1(x + dx * s * d)}" cy="${f1(y + dy * s)}" r="${f1(rr * s)}" fill="${wool}"/>`;
      h += `<ellipse cx="${f1(x + 8.2 * s * d)}" cy="${f1(y - 7 * s)}" rx="${f1(2.2 * s)}" ry="${f1(2.9 * s)}" transform="rotate(${-25 * d} ${f1(x + 8.2 * s * d)} ${f1(y - 7 * s)})" fill="${face}"/>`;
      return h;
    },
    donkey: (x, y, s, c = "#6f6a7e", flip = false) => {
      const d = flip ? -1 : 1, X = v => f1(x + v * s * d), Y = v => f1(y + v * s);
      return `<path d="M${X(-11)} ${Y(0)}L${X(-10)} ${Y(-9)}M${X(-6)} ${Y(0)}L${X(-6.4)} ${Y(-9)}M${X(7)} ${Y(0)}L${X(7.4)} ${Y(-9)}M${X(11)} ${Y(0)}L${X(10.6)} ${Y(-9)}" stroke="${c}" stroke-width="${f1(2 * s)}" stroke-linecap="round"/>`
        + `<path d="M${X(-13)} ${Y(-10)}C${X(-14)} ${Y(-17)} ${X(-6)} ${Y(-19)} ${X(2)} ${Y(-18.5)}C${X(8)} ${Y(-18)} ${X(11)} ${Y(-20)} ${X(13)} ${Y(-25)}C${X(14)} ${Y(-28)} ${X(17)} ${Y(-29)} ${X(19.5)} ${Y(-26.5)}L${X(23)} ${Y(-20)}C${X(24)} ${Y(-17.6)} ${X(21.6)} ${Y(-16.4)} ${X(20)} ${Y(-18)}L${X(17)} ${Y(-20)}C${X(15)} ${Y(-15)} ${X(13)} ${Y(-9)} ${X(9)} ${Y(-8)}C${X(2)} ${Y(-7)} ${X(-6)} ${Y(-7)} ${X(-10)} ${Y(-8)}Q${X(-12.6)} ${Y(-8.6)} ${X(-13)} ${Y(-10)}Z" fill="${c}"/>`
        + `<path d="M${X(16)} ${Y(-27.5)}L${X(14.6)} ${Y(-35)}L${X(17.8)} ${Y(-28.4)}ZM${X(18)} ${Y(-28)}L${X(18.6)} ${Y(-35.4)}L${X(19.8)} ${Y(-27.6)}Z" fill="${c}"/><path d="M${X(-13)} ${Y(-12)}q${f1(-3 * s * d)} ${f1(3 * s)} ${f1(-2 * s * d)} ${f1(7 * s)}" fill="none" stroke="${c}" stroke-width="${f1(1.1 * s)}" stroke-linecap="round"/>`;
    },
    bird: (x, y, s, c = "#5c5a6e") => `<path class="flap" style="animation-delay:-${f1(rnd(0, 2))}s;transform-origin:${f1(x)}px ${f1(y)}px" d="M${f1(x - 5 * s)} ${f1(y - 1 * s)}q${f1(2.6 * s)} -${f1(3 * s)} ${f1(5 * s)} ${f1(1 * s)}q${f1(2.4 * s)} -${f1(4 * s)} ${f1(5 * s)} -${f1(1 * s)}" fill="none" stroke="${c}" stroke-width="${f1(1.1 * s)}" stroke-linecap="round" stroke-linejoin="round"/>`,
    boat: (x, y, s, hull = "#8a5f45", sail) => {
      let h = `<path d="M${f1(x - 24 * s)} ${f1(y - 6 * s)}C${f1(x - 12 * s)} ${f1(y - 3.6 * s)} ${f1(x + 12 * s)} ${f1(y - 3.6 * s)} ${f1(x + 26 * s)} ${f1(y - 7 * s)}C${f1(x + 22 * s)} ${f1(y + 1 * s)} ${f1(x + 16 * s)} ${f1(y + 3 * s)} ${f1(x + 8 * s)} ${f1(y + 3.4 * s)}H${f1(x - 10 * s)}C${f1(x - 17 * s)} ${f1(y + 3 * s)} ${f1(x - 22 * s)} ${f1(y)} ${f1(x - 24 * s)} ${f1(y - 6 * s)}Z" fill="${hull}"/>`;
      h += `<path d="M${f1(x - 20 * s)} ${f1(y - 3 * s)}C${f1(x - 6 * s)} ${f1(y - 1.4 * s)} ${f1(x + 10 * s)} ${f1(y - 1.4 * s)} ${f1(x + 22 * s)} ${f1(y - 4 * s)}" fill="none" stroke="#000" stroke-opacity=".15" stroke-width="${f1(s)}"/>`;
      if (sail) h += `<path d="M${f1(x + 1 * s)} ${f1(y - 5 * s)}V${f1(y - 44 * s)}" stroke="${hull}" stroke-width="${f1(1.4 * s)}" stroke-linecap="round"/><path d="M${f1(x + 2.4 * s)} ${f1(y - 42 * s)}C${f1(x + 12 * s)} ${f1(y - 30 * s)} ${f1(x + 16 * s)} ${f1(y - 18 * s)} ${f1(x + 17 * s)} ${f1(y - 8 * s)}H${f1(x + 2.4 * s)}Z" fill="${sail}"/>`;
      return h;
    },
    trail: (pts, w0, w1, c, op = 0.8) => {
      const n = pts.length - 1, L = [], R = [];
      pts.forEach(([x, y], i) => { const w = w0 + (w1 - w0) * i / n; L.push([x - w, y]); R.push([x + w, y]); });
      return `<path d="${smooth(L)}L${f1(R[n][0])} ${f1(R[n][1])}${smooth(R.reverse()).replace(/^M[^C]*/, "")}Z" fill="${c}" opacity="${op}"/>`;
    },
    palm: (x, y, s, trunk = "#8a6a4f", leaf = "#6f9a5a", bend = 1) => {
      const tx = x + 8 * s * bend, ty = y - 46 * s;
      let h = `<path d="M${f1(x - 2.2 * s)} ${f1(y)}Q${f1(x + 2 * s * bend)} ${f1(y - 26 * s)} ${f1(tx - 1 * s)} ${f1(ty)}L${f1(tx + 1.2 * s)} ${f1(ty)}Q${f1(x + 4.4 * s * bend)} ${f1(y - 26 * s)} ${f1(x + 2.4 * s)} ${f1(y)}Z" fill="${trunk}"/>`;
      h += `<path d="${[0.15, 0.32, 0.5, 0.68, 0.84].map(t => `M${f1(x + (tx - x) * t * t - 2 * s)} ${f1(y + (ty - y) * t)}h${f1(4.4 * s)}`).join("")}" stroke="#000" stroke-opacity=".15" stroke-width="${f1(0.7 * s)}"/>`;
      for (const [a, l] of [[-160, 24], [-130, 20], [-95, 14], [-60, 20], [-25, 24], [10, 20], [170, 20]]) {
        const t = a * Math.PI / 180, ex = tx + Math.cos(t) * l * s, ey = ty + Math.sin(t) * l * s * 0.6 + l * s * 0.35, mx = tx + Math.cos(t) * l * s * 0.5, my = ty + Math.sin(t) * l * s * 0.5 - 4 * s;
        h += `<path d="M${f1(tx)} ${f1(ty)}Q${f1(mx)} ${f1(my - 3 * s)} ${f1(ex)} ${f1(ey)}Q${f1(mx)} ${f1(my + 2 * s)} ${f1(tx)} ${f1(ty)}Z" fill="${leaf}"/>`;
      }
      return h;
    },
    tent: (x, y, s, c = "#c9a27c", inner = "#ffd27a") => {
      let h = K.glow(x, y - 8 * s, 30 * s, inner, 0.5, "breathe");
      h += `<path d="M${f1(x - 34 * s)} ${f1(y)}Q${f1(x - 26 * s)} ${f1(y - 12 * s)} ${f1(x - 20 * s)} ${f1(y - 22 * s)}Q${f1(x)} ${f1(y - 30 * s)} ${f1(x + 20 * s)} ${f1(y - 22 * s)}Q${f1(x + 26 * s)} ${f1(y - 12 * s)} ${f1(x + 34 * s)} ${f1(y)}Z" fill="${lin([[mixc(c, "#ffffff", 0.2), 0], [c, 0.5], [mixc(c, "#000000", 0.25), 1]], 1, 0)}"/>`;
      h += `<path d="M${f1(x - 26 * s)} ${f1(y - 10 * s)}Q${f1(x)} ${f1(y - 15 * s)} ${f1(x + 26 * s)} ${f1(y - 10 * s)}M${f1(x - 30 * s)} ${f1(y - 4 * s)}Q${f1(x)} ${f1(y - 8 * s)} ${f1(x + 30 * s)} ${f1(y - 4 * s)}" fill="none" stroke="${mixc(c, "#000000", 0.3)}" stroke-width="${f1(1.4 * s)}" opacity=".35"/>`;
      h += `<path d="M${f1(x - 7 * s)} ${f1(y)}Q${f1(x - 3 * s)} ${f1(y - 12 * s)} ${f1(x)} ${f1(y - 24 * s)}Q${f1(x + 3 * s)} ${f1(y - 12 * s)} ${f1(x + 7 * s)} ${f1(y)}Z" fill="${inner}"/>`;
      h += `<path d="M${f1(x - 20 * s)} ${f1(y - 22 * s)}L${f1(x - 40 * s)} ${f1(y + 1)}M${f1(x + 20 * s)} ${f1(y - 22 * s)}L${f1(x + 40 * s)} ${f1(y + 1)}" stroke="#7a5a45" stroke-width="${f1(0.6 * s)}" opacity=".6"/>`;
      return h;
    },
    ark: (x, y, s) => {
      const wood = lin([["#b78a5e", 0], ["#946a48", 0.6], ["#6f4d36", 1]]);
      let h = `<path d="M${f1(x - 50 * s)} ${f1(y - 24 * s)}h${f1(58 * s)}v${f1(-14 * s)}q${f1(4 * s)} -${f1(5 * s)} ${f1(8 * s)} 0v${f1(14 * s)}h${f1(30 * s)}v${f1(10 * s)}h${f1(-96 * s)}z" fill="#a27652"/><path d="M${f1(x - 50 * s)} ${f1(y - 26 * s)}L${f1(x - 4 * s)} ${f1(y - 40 * s)}L${f1(x + 44 * s)} ${f1(y - 26 * s)}Z" fill="#7f5a3f"/>`;
      h += `<rect x="${f1(x - 30 * s)}" y="${f1(y - 22 * s)}" width="${f1(6 * s)}" height="${f1(5 * s)}" rx="${f1(1.2 * s)}" fill="#ffd98a"/><rect x="${f1(x + 14 * s)}" y="${f1(y - 22 * s)}" width="${f1(6 * s)}" height="${f1(5 * s)}" rx="${f1(1.2 * s)}" fill="#ffd98a"/>`;
      h += `<path d="M${f1(x - 72 * s)} ${f1(y - 16 * s)}C${f1(x - 40 * s)} ${f1(y - 12 * s)} ${f1(x + 40 * s)} ${f1(y - 12 * s)} ${f1(x + 74 * s)} ${f1(y - 18 * s)}C${f1(x + 66 * s)} ${f1(y + 2 * s)} ${f1(x + 50 * s)} ${f1(y + 8 * s)} ${f1(x + 30 * s)} ${f1(y + 9 * s)}H${f1(x - 32 * s)}C${f1(x - 52 * s)} ${f1(y + 8 * s)} ${f1(x - 66 * s)} ${f1(y + 2 * s)} ${f1(x - 72 * s)} ${f1(y - 16 * s)}Z" fill="${wood}"/>`;
      h += `<path d="M${f1(x - 68 * s)} ${f1(y - 9 * s)}C${f1(x - 30 * s)} ${f1(y - 5 * s)} ${f1(x + 30 * s)} ${f1(y - 5 * s)} ${f1(x + 70 * s)} ${f1(y - 11 * s)}M${f1(x - 60 * s)} ${f1(y - 1 * s)}C${f1(x - 30 * s)} ${f1(y + 2 * s)} ${f1(x + 30 * s)} ${f1(y + 2 * s)} ${f1(x + 62 * s)} ${f1(y - 3 * s)}" fill="none" stroke="#5a3d2a" stroke-width="${f1(0.8 * s)}" opacity=".45"/>`;
      return h;
    },
    rainbow: (cx, cy, R, op = 0.5) => `<g class="breathe" opacity="${op}" fill="none" stroke-linecap="round">${["#e88a8a", "#f2b06d", "#f5d77a", "#9fcf8a", "#86b9e0", "#a99ad8"].map((c, i) => `<path d="M${f1(cx - R + i * 4)} ${f1(cy)}A${f1(R - i * 4)} ${f1(R - i * 4)} 0 0 1 ${f1(cx + R - i * 4)} ${f1(cy)}" stroke="${c}" stroke-width="4.4"/>`).join("")}</g>`,
    camel: (x, y, s, c = "#a57d5e", flip = false) => {
      const d = flip ? -1 : 1, X = v => f1(x + v * s * d), Y = v => f1(y + v * s);
      return `<path d="M${X(-9)} ${Y(0)}L${X(-8)} ${Y(-12)}M${X(-5)} ${Y(0)}L${X(-5)} ${Y(-12)}M${X(6)} ${Y(0)}L${X(6)} ${Y(-12)}M${X(9)} ${Y(0)}L${X(8.4)} ${Y(-12)}" stroke="${c}" stroke-width="${f1(1.8 * s)}" stroke-linecap="round"/>`
        + `<path d="M${X(-12)} ${Y(-12)}C${X(-12)} ${Y(-17)} ${X(-8)} ${Y(-17)} ${X(-6)} ${Y(-22)}C${X(-4)} ${Y(-27)} ${X(2)} ${Y(-27)} ${X(4)} ${Y(-21)}C${X(6)} ${Y(-17)} ${X(10)} ${Y(-17)} ${X(12)} ${Y(-20)}C${X(14)} ${Y(-27)} ${X(16)} ${Y(-31)} ${X(20)} ${Y(-31)}L${X(23)} ${Y(-29)}L${X(19)} ${Y(-27.4)}C${X(17)} ${Y(-24)} ${X(16)} ${Y(-17)} ${X(12)} ${Y(-11)}C${X(4)} ${Y(-10)} ${X(-6)} ${Y(-10)} ${X(-12)} ${Y(-12)}Z" fill="${c}"/>`;
    },
    pyramid: (x, y, s, c = "#e2bf8c") => `<path d="M${f1(x - 30 * s)} ${f1(y)}L${f1(x)} ${f1(y - 30 * s)}L${f1(x + 34 * s)} ${f1(y)}Z" fill="${c}"/><path d="M${f1(x)} ${f1(y - 30 * s)}L${f1(x + 34 * s)} ${f1(y)}H${f1(x + 6 * s)}Z" fill="#000" opacity=".12"/>`,
    reeds: (at, x0, x1, count, c = "#7f9a5a", hh = 26) => { let d = "", tops = ""; for (let i = 0; i < count; i++) { const x = rnd(x0, x1), y = at(x) + 2, l = hh * rnd(0.6, 1.2), b = rnd(-5, 5); d += `M${f1(x)} ${f1(y)}q${f1(b * 0.2)} -${f1(l * 0.6)} ${f1(b)} -${f1(l)}`; if (r() < 0.45) tops += `<ellipse cx="${f1(x + b)}" cy="${f1(y - l + 2)}" rx="1.3" ry="3.6" fill="#8a5f3c" transform="rotate(${f1(b * 3)} ${f1(x + b)} ${f1(y - l + 2)})"/>`; } return `<g class="sway"><path d="${d}" fill="none" stroke="${c}" stroke-width="1.4" stroke-linecap="round"/>${tops}</g>`; },
    flame: (x, y, s) => `<g class="flicker" style="transform-origin:${f1(x)}px ${f1(y)}px">${[["#f08a4b", 1], ["#f7b24f", 0.72], ["#ffe38a", 0.46], ["#fffbe6", 0.22]].map(([c, k]) => `<path d="M${f1(x - 9 * s * k)} ${f1(y)}C${f1(x - 11 * s * k)} ${f1(y - 12 * s * k)} ${f1(x - 2 * s * k)} ${f1(y - 16 * s * k)} ${f1(x)} ${f1(y - 30 * s * k)}C${f1(x + 3 * s * k)} ${f1(y - 18 * s * k)} ${f1(x + 12 * s * k)} ${f1(y - 12 * s * k)} ${f1(x + 9 * s * k)} ${f1(y)}Q${f1(x)} ${f1(y + 3 * s * k)} ${f1(x - 9 * s * k)} ${f1(y)}Z" fill="${c}"/>`).join("")}</g>`,
    dove: (x, y, s, twig) => `<g class="bob"><path d="M${f1(x - 6 * s)} ${f1(y)}C${f1(x - 2 * s)} ${f1(y - 2 * s)} ${f1(x + 4 * s)} ${f1(y - 2 * s)} ${f1(x + 7 * s)} ${f1(y - 3 * s)}L${f1(x + 9 * s)} ${f1(y - 2 * s)}L${f1(x + 7 * s)} ${f1(y - 1 * s)}C${f1(x + 4 * s)} ${f1(y + 2 * s)} ${f1(x - 2 * s)} ${f1(y + 2 * s)} ${f1(x - 6 * s)} ${f1(y)}ZM${f1(x - 1 * s)} ${f1(y - 1 * s)}C${f1(x - 4 * s)} ${f1(y - 8 * s)} ${f1(x - 8 * s)} ${f1(y - 9 * s)} ${f1(x - 10 * s)} ${f1(y - 8 * s)}C${f1(x - 6 * s)} ${f1(y - 5 * s)} ${f1(x - 4 * s)} ${f1(y - 2 * s)} ${f1(x + 2 * s)} ${f1(y - 1 * s)}Z" fill="#fffaf2"/>${twig ? `<path d="M${f1(x + 8 * s)} ${f1(y - 2 * s)}q${f1(3 * s)} ${f1(1 * s)} ${f1(5 * s)} ${f1(3 * s)}" stroke="#7a8a4a" stroke-width="${f1(0.6 * s)}" fill="none"/><ellipse cx="${f1(x + 12 * s)}" cy="${f1(y + 0.4 * s)}" rx="${f1(1.6 * s)}" ry="${f1(0.7 * s)}" fill="#8aa05a"/>` : ""}</g>`,
    defs: () => `<defs>${defs.join("")}</defs>`
  };
  return K;
}
const SCENES = {
  creation: K => {
    K.light = [262, 146];
    const land = K.land([[-20, 182], [40, 178], [110, 184], [170, 192], [230, 204], [290, 222], [320, 246]], K.fill("#a9cf86", "#78a866"));
    return K.sky("dawn") + K.cloud(70, 40, 56, 0.85, "#fff3e2") + K.cloud(338, 28, 42, 0.75, "#fff3e2") + K.cloud(196, 60, 30, 0.5, "#fff3e2")
      + K.rays(262, 146, [-172, -152, -130, -106, -82, -58, -34, -12], 300, "#fff1c8", 0.3)
      + K.sun(262, 146, 17)
      + K.hill(146, 5, "#d7a7a6", 0.55, 46).svg + K.hill(150, 4, "#c3a2ae", 0.5, 70).svg
      + K.sea(150, ["#b9d6cc", "#7aa9ad"], 1.6) + K.mist(152, 14, "#fff1dc", 0.55)
      + K.glints(262, 154, 204) + K.ripples(120, 400, 168, 236, 22, "#fff8e6", 0.4)
      + `<path d="M318 178q7 -15 17 -6" fill="none" stroke="#fff" stroke-width="1" opacity=".6"/><path d="M333 172c3 -4 9 -4 11 0c-3 4 -8 4 -11 0zm-1 0l-4 -3v6z" fill="#ec9a6c"/><path d="M314 180q4 -3 8 0" fill="none" stroke="#fff" stroke-width="1" opacity=".7"/>`
      + K.bird(118, 72, 1.3, "#6b5a6a") + K.bird(140, 62, 1, "#6b5a6a") + K.bird(102, 58, 0.9, "#6b5a6a") + K.bird(160, 76, 0.7, "#6b5a6a")
      + land.svg
      + K.rock(262, 214, 1.3, "#c9a88d") + K.rock(286, 226, 0.9, "#b9977d")
      + K.tree(34, land.at(34) + 2, 1.15, "#6aa05e") + K.tree(88, land.at(88) + 2, 0.8, "#83b46a") + K.tree(150, land.at(150) + 2, 0.58, "#75aa62")
      + K.flowers(land.at, 8, 250, 22, ["#f7bccb", "#fff0a8", "#ffffff", "#f6a07e", "#d9b2f0"])
      + K.tufts(land.at, 0, 260, 18, "#5b9454", 6)
      + K.butterfly(200, 176, "#f4b05f") + K.butterfly(120, 160, "#f7d06a");
  },
  "jesus-born": K => {
    K.light = [250, 184];
    const g = K.ridge(198, 4, 70);
    const town = [[30, 150, 16, 10], [50, 146, 14, 14], [68, 149, 18, 9], [88, 152, 13, 11], [106, 150, 15, 8], [124, 153, 12, 9]];
    return K.sky("night") + K.stars(80, 120, 5)
      + K.rays(250, 32, [96, 100, 104, 108, 112], 190, "#fff3d2", 0.2)
      + K.glow(250, 32, 36, "#fff1c8", 0.75, "breathe") + K.sparkle(250, 32, 12, "#fffdf2")
      + K.hill(150, 7, "#463f73", 1, 60, "#c9a6a0").svg
      + town.map(([x, y, w, hh]) => `<path d="M${x - w / 2} ${y}v${-hh}h${w}v${hh}z" fill="#544a80"/><path d="M${x - w / 2 - 1} ${y - hh}h${w + 2}" stroke="#665a90" stroke-width="1.4"/>`).join("")
      + `<g class="breathe">${town.filter((t, i) => i % 2 === 0 || i === 3).map(([x, y, w, hh]) => `<rect x="${x - 1.4}" y="${y - hh * 0.6}" width="2.8" height="3" rx=".7" fill="#ffd58c"/>`).join("")}</g>`
      + `<path d="M140 152q2 -14 -1 -22M139 130c-5 -2 -9 0 -11 3M139 130c4 -3 9 -2 11 1M139 130c-3 -4 -8 -5 -10 -4M139 130c3 -4 7 -5 9 -3" fill="none" stroke="#4b4478" stroke-width="1.6" stroke-linecap="round"/>`
      + K.mist(160, 18, "#b694b0", 0.35)
      + `<path d="${g.d}" fill="${K.fill("#3d3868", "#2a2750")}"/>`
      + K.glow(250, 182, 84, "#ffc978", 0.8, "breathe")
      + `<path d="M200 196V152h100v44z" fill="#4a3a4c" opacity=".55"/><path d="M206 160h88M206 170h88M206 180h88" stroke="#6a5258" stroke-width=".8" opacity=".5"/>`
      + `<path d="M196 196V150M304 196V148" stroke="#6b4c3b" stroke-width="4" stroke-linecap="round"/><path d="M184 154C210 136 236 124 250 120C266 124 290 136 316 152C312 156 306 156 302 154C284 142 266 134 250 131C234 134 216 144 198 156C194 158 188 158 184 154Z" fill="#9a7552"/>`
      + `<path d="M190 154C214 140 236 130 250 127C266 130 288 140 310 152M196 150l-3 6M206 144l-2 7M218 138l-2 7M230 133l-1 6M270 133l1 6M282 138l2 7M294 144l2 7M304 150l3 6" fill="none" stroke="#d8b07a" stroke-width="1" stroke-linecap="round" opacity=".7"/>`
      + `<path d="M276 140v8" stroke="#6b4c3b" stroke-width=".8"/><rect x="273.4" y="148" width="5.2" height="6.5" rx="1.2" fill="#ffcf73"/>` + K.glow(276, 151, 14, "#ffd27a", 0.8, "breathe")
      + `<path d="M204 196q8 -3 16 0M226 197q10 -3 18 0M262 197q8 -3 16 0M280 196q8 -2 14 0" fill="none" stroke="#d9b578" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>`
      + `<path d="M234 188h32l-3 8h-26z" fill="#9b7653"/><path d="M236 188q14 -8 28 0" fill="#f1d58e"/><path d="M238 187l-2 -3M244 186l-1 -3M256 186l1 -3M262 187l2 -3" stroke="#f1d58e" stroke-width=".9" stroke-linecap="round"/>`
      + K.glow(250, 184, 16, "#fff4d0", 0.95, "breathe") + `<ellipse cx="250" cy="185" rx="6.4" ry="3.2" fill="#fff8ea"/><circle cx="245" cy="184.4" r="2" fill="#fff3dc"/>`
      + K.person(222, 196, 36, "#5d5e94", { kneel: true, veil: "#8f9ad2" }) + K.person(284, 196, 46, "#6a5560", { staff: true, staffc: "#8a6a4f", veil: "#b79c86" })
      + K.donkey(338, 198, 1.15, "#64607e")
      + K.sheep(160, 200, 1, "#ece2d2", "#3e3b52") + K.sheep(140, 204, 0.8, "#e2d8c8", "#3e3b52", true) + K.sheep(176, 206, 0.7, "#e8dfcf", "#3e3b52");
  },
  storm: K => {
    K.light = [250, 20];
    return K.sky("storm")
      + K.glow(250, 26, 90, "#ffe7b0", 0.6, "breathe")
      + K.rays(250, -10, [68, 78, 88, 98, 108, 116], 240, "#fff0c4", 0.34)
      + K.cloud(70, 36, 96, 0.85, "#67708a", "") + K.cloud(24, 70, 64, 0.75, "#737b93", "") + K.cloud(140, 20, 60, 0.6, "#7d849a", "")
      + K.cloud(384, 30, 74, 0.7, "#7f8499", "") + K.cloud(350, 62, 44, 0.45, "#a79c9e", "")
      + K.cloud(170, 46, 40, 0.5, "#f6e2c4") + K.cloud(320, 42, 34, 0.5, "#f6e2c4")
      + K.hill(146, 3, "#9a93a2", 0.75, 40).svg
      + K.sea(148, ["#a9bdb8", "#5f8590"], 2.4) + K.mist(150, 10, "#f3e2c8", 0.5)
      + K.glints(250, 152, 212, "#ffe9b8") + K.ripples(0, 400, 160, 236, 40, "#fff8ea", 0.35)
      + `<g class="bob">` + K.person(226, 182, 22, "#6e5a5a", { veil: "#9b8173" }) + K.person(239, 183, 20, "#7d6560", { veil: "#a78d80" }) + K.person(274, 183, 21, "#6a5d66", { veil: "#958a9a" })
      + `<path d="M262 188V150" stroke="#6d4f3c" stroke-width="1.8" stroke-linecap="round"/><path d="M262 152q-10 3 -20 2" stroke="#e9dcc4" stroke-width="2.4" stroke-linecap="round"/>`
      + K.person(254, 182, 36, "", { light: true, up: true, bare: true }) + K.boat(250, 192, 1.6, "#85604a") + `</g>`
      + `<path d="M188 207q30 4 60 0q30 -4 62 1M170 216q20 3 40 0" fill="none" stroke="#fff6e4" stroke-width="1.2" stroke-linecap="round" opacity=".5"/>`
      + K.bird(320, 92, 1.1, "#fbf3e6") + K.bird(338, 100, 0.9, "#fbf3e6") + K.bird(304, 104, 0.8, "#fbf3e6");
  },
  "lost-sheep": K => {
    K.light = [330, 112];
    const near = K.ridge(198, 7, 80), mid = K.ridge(160, 8, 70);
    return K.sky("dusk") + K.cloud(296, 40, 64, 0.65, "#ffe4c8") + K.cloud(76, 58, 46, 0.55, "#ffe4c8") + K.cloud(190, 30, 34, 0.45, "#ffe4c8")
      + K.rays(330, 112, [-170, -150, -128, -60, -30, -10, 170], 280, "#ffe9c0", 0.22)
      + K.sun(330, 112, 14, "#fff0c8")
      + K.hill(114, 6, "#c79bab", 0.7, 50).svg + K.mist(124, 14, "#fbd9bf", 0.55)
      + K.hill(138, 8, K.fill("#c2b38f", "#aaa47f"), 1, 60, "#ffe2b8").svg
      + [[40, 136], [56, 134], [70, 137], [92, 133], [108, 136]].map(([x, y]) => K.sheep(x, y, 0.32, "#fbf1e0", "#6b6058")).join("")
      + K.land(mid.pts, K.fill("#b0bd88", "#93a874"), 1, "#ffe6bb").svg + K.grove(mid.at, 220, 300, 5, "#7e9566", 1)
      + K.trail([[120, 244], [150, 214], [214, 194], [252, 178], [236, 164]], 16, 2, "#efd9b0", 0.75)
      + K.land(near.pts, K.fill("#97b678", "#76996a"), 1, "#ffe6bb").svg
      + `<path d="M28 ${f1(near.at(28) + 2)}c-6 -10 2 -18 10 -14c6 -8 18 -4 16 6c6 2 6 8 2 10z" fill="#6f8a58"/><path d="M30 ${f1(near.at(30) - 6)}l-3 -3M40 ${f1(near.at(40) - 12)}l2 -4M50 ${f1(near.at(50) - 8)}l3 -2" stroke="#4f6440" stroke-width="1" stroke-linecap="round"/>`
      + K.rock(96, near.at(96) + 4, 1.1, "#c4a68e") + K.rock(300, near.at(300) + 5, 0.9, "#b99c86")
      + K.tree(358, near.at(358) + 2, 0.95, "#70975e", "#6b5040", "#ffe6c0")
      + K.glow(176, near.at(176) - 34, 46, "#ffdcab", 0.5, "breathe")
      + K.person(176, near.at(176) + 2, 58, "#6a5560", { staff: true, staffc: "#7a5b45", carry: true, veil: "#d9c2a8" })
      + K.flowers(near.at, 10, 390, 24, ["#ffffff", "#f6c1cf", "#fff0a8", "#f4a988"])
      + K.tufts(near.at, 0, 400, 22, "#5f8a54", 6)
      + K.butterfly(236, 186, "#f7c56a") + K.bird(80, 80, 0.9, "#7a5a6a") + K.bird(96, 74, 0.7, "#7a5a6a");
  },
  garden: K => {
    K.light = [206, 70];
    const g = K.ridge(196, 6, 70);
    return K.sky("dusk") + K.cloud(80, 40, 50, 0.6, "#ffe6cc") + K.cloud(330, 52, 44, 0.5, "#ffe6cc")
      + K.glow(206, 70, 110, "#ffd99a", 0.55, "breathe")
      + K.hill(128, 7, "#c99aa8", 0.7, 50).svg + K.mist(136, 14, "#fbd8be", 0.5)
      + K.hill(150, 8, K.fill("#a9b884", "#90a670"), 1, 60, "#ffe2b8").svg
      + K.palm(48, 160, 0.8, "#8a6a4f", "#78955a") + K.palm(352, 158, 0.9, "#8a6a4f", "#78955a", -1)
      + `<path d="${g.d}" fill="${K.fill("#9cbc78", "#7a9e66")}"/>`
      + K.tree(206, 194, 2.1, "#6f9c5c", "#6e4e3a", "#ffe2b0")
      + ["#e86b5a", "#f08a5a", "#e65f55", "#f2955e", "#e8705a", "#ef8158"].map((c, i) => `<circle cx="${[184, 198, 214, 228, 190, 222][i]}" cy="${[112, 102, 108, 118, 128, 130][i]}" r="2.6" fill="${c}"/>`).join("")
      + `<circle cx="244" cy="196" r="3.2" fill="#e8705a"/><path d="M246.4 194.6a1.6 1.6 0 0 1 0 3" fill="none" stroke="#fff2e0" stroke-width="1.4"/><path d="M244 193q1 -2 2.4 -2.6" stroke="#6a7a3a" stroke-width=".8" fill="none"/>`
      + K.trail([[60, 244], [80, 220], [110, 206], [96, 196]], 14, 3, "#efd9b0", 0.6)
      + K.person(98, 202, 34, "#8a6e7a", { veil: "#b69aa6" }) + K.person(114, 202, 38, "#6e6a8a")
      + K.flowers(g.at, 10, 390, 26, ["#ffffff", "#f6c1cf", "#fff0a8", "#d9b2f0"])
      + K.tufts(g.at, 0, 400, 20, "#5f8a54", 6) + K.butterfly(300, 170, "#f6b26b") + K.bird(290, 66, 0.9, "#7a5a6a");
  },
  noah: K => {
    K.light = [330, 40];
    const g = K.ridge(196, 8, 70);
    let rain = ""; for (let i = 0; i < 40; i++) { const x = K.rnd(0, 190), y = K.rnd(40, 170); rain += `M${f1(x)} ${f1(y)}l-2 7`; }
    return K.sky("day") + K.sun(338, 40, 12)
      + K.cloud(70, 40, 90, 0.85, "#79839a", "") + K.cloud(30, 64, 60, 0.75, "#858ea4", "") + K.cloud(150, 30, 60, 0.7, "#8f98ac", "")
      + `<path class="rain" d="${rain}" stroke="#a9b8cc" stroke-width="1" stroke-linecap="round" opacity=".5"/>`
      + K.cloud(300, 70, 40, 0.6, "#fff3e2")
      + K.hill(150, 8, "#b8c3a4", 0.8, 60).svg + K.mist(156, 12, "#fff2dc", 0.5)
      + K.land(g.pts, K.fill("#a8c682", "#83a76a"), 1, "#fff0c8").svg
      + K.ark(236, g.at(236) - 6, 1.05)
      + `<path d="M172 ${f1(g.at(172) + 2)}L214 ${f1(g.at(214) - 12)}" stroke="#8a6448" stroke-width="5" stroke-linecap="round"/>`
      + `<g fill="#8d8f9c"><ellipse cx="118" cy="${f1(g.at(118) - 9)}" rx="11" ry="8"/><path d="M107 ${f1(g.at(107) - 9)}q-6 4 -4 12" stroke="#8d8f9c" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M112 ${f1(g.at(112))}v-6M124 ${f1(g.at(124))}v-6" stroke="#8d8f9c" stroke-width="3.4" stroke-linecap="round"/><ellipse cx="104" cy="${f1(g.at(104) - 14)}" rx="4" ry="5"/></g>`
      + `<g fill="#e3b46c"><path d="M146 ${f1(g.at(146))}v-12M154 ${f1(g.at(154))}v-12" stroke="#e3b46c" stroke-width="2" stroke-linecap="round"/><ellipse cx="150" cy="${f1(g.at(150) - 14)}" rx="8" ry="5"/><path d="M156 ${f1(g.at(156) - 16)}L164 ${f1(g.at(164) - 38)}" stroke="#e3b46c" stroke-width="3" stroke-linecap="round"/><ellipse cx="166" cy="${f1(g.at(166) - 40)}" rx="4" ry="2.4"/></g><g fill="#c98d4f" opacity=".7"><circle cx="148" cy="${f1(g.at(148) - 15)}" r="1.2"/><circle cx="153" cy="${f1(g.at(153) - 13)}" r="1.1"/><circle cx="160" cy="${f1(g.at(160) - 26)}" r="1"/></g>`
      + K.sheep(76, g.at(76) + 1, 0.9, "#fbf1e0", "#5a4a45") + K.sheep(60, g.at(60) + 2, 0.8, "#f3e8d6", "#5a4a45")
      + K.person(200, g.at(200) - 10, 30, "#6a5a70", { wave: true, veil: "#c6b098" })
      + K.flowers(g.at, 10, 390, 16, ["#ffffff", "#fff0a8", "#f6c1cf"]) + K.tufts(g.at, 0, 400, 18, "#5f8a54", 6);
  },
  rainbow: K => {
    K.light = [300, 60];
    const g = K.ridge(200, 6, 70);
    return K.sky("day") + K.cloud(60, 40, 60, 0.75, "#fff6e8") + K.cloud(350, 36, 50, 0.7, "#fff6e8")
      + K.glow(300, 60, 120, "#ffe9b5", 0.5, "breathe")
      + K.rainbow(220, 170, 150, 0.55)
      + `<path d="M-20 172C10 150 30 128 48 118C62 108 80 106 96 116C116 128 136 150 168 172Z" fill="${K.fill("#b8a68c", "#93876e")}"/><path d="M48 118C62 108 80 106 96 116" fill="none" stroke="#fff3d2" stroke-width="1.3" opacity=".55"/><path d="M20 150q12 -6 18 -16M110 140q10 6 16 16" fill="none" stroke="#6e624e" stroke-width="1.2" opacity=".2"/><path d="M10 172C30 160 50 156 70 160S110 166 150 172Z" fill="#9ab07a" opacity=".7"/>`
      + K.ark(70, 118, 0.42)
      + K.sea(170, ["#b4d3cf", "#88b2b3"], 1.4) + K.mist(172, 10, "#fff2dc", 0.5)
      + K.land(g.pts, K.fill("#a9cd84", "#80a96a"), 1, "#fff0c8").svg
      + K.dove(248, 92, 1.6, true) + K.bird(280, 80, 0.8, "#8a7a8a") + K.bird(296, 72, 0.6, "#8a7a8a")
      + K.person(190, g.at(190) + 2, 36, "#6a5a70", { up: true, veil: "#c6b098" }) + K.person(212, g.at(212) + 2, 32, "#8a6e7a", { veil: "#b69aa6" }) + K.person(228, g.at(228) + 2, 22, "#7a8a6a", { child: true, wave: true })
      + K.sheep(290, g.at(290) + 1, 0.9, "#fbf1e0", "#5a4a45") + K.sheep(316, g.at(316) + 2, 0.8, "#f3e8d6", "#5a4a45", true)
      + K.rock(140, g.at(140) + 4, 1, "#c4a68e")
      + K.flowers(g.at, 10, 390, 26, ["#ffffff", "#fff0a8", "#f6c1cf", "#f4a988", "#d9b2f0"]) + K.tufts(g.at, 0, 400, 20, "#5f8a54", 6) + K.butterfly(150, 170, "#f7c56a");
  },
  abraham: K => {
    K.light = [120, 180];
    const g = K.ridge(198, 5, 80);
    return K.sky("night") + K.stars(160, 150, 12)
      + K.hill(160, 6, "#4b4274", 1, 60, "#c9a6a0").svg + K.mist(170, 14, "#b694b0", 0.3)
      + `<path d="${g.d}" fill="${K.fill("#463d66", "#2f2a4e")}"/><path d="${smooth(g.pts.slice(0))}" fill="none" stroke="#e0b49a" stroke-width="1" opacity=".3"/>`
      + K.tent(110, g.at(110) + 1, 1.1, "#a47e66")
      + K.camel(46, g.at(46) + 1, 0.9, "#5d5178") + K.palm(352, g.at(352) + 2, 0.8, "#4e4470", "#4f4a7a", -1)
      + K.rock(252, g.at(252) + 2, 2.2, "#6a5a7a")
      + K.person(252, g.at(252) - 13, 40, "#6d5c7a", { wave: true, veil: "#b8a08c", staff: true, staffc: "#8a6a4f" })
      + K.glow(262, 40, 70, "#fff3d0", 0.25, "breathe");
  },
  isaac: K => {
    K.light = [200, 150];
    const g = K.ridge(198, 5, 70);
    return K.sky("gold") + K.cloud(90, 40, 54, 0.7, "#fff6e6") + K.cloud(320, 30, 40, 0.6, "#fff6e6")
      + K.sun(320, 120, 13, "#fff2cc")
      + K.hill(140, 7, "#d6b08e", 0.7, 50).svg + K.mist(148, 12, "#fff0d6", 0.5)
      + K.land(g.pts, K.fill("#c5c48a", "#a3ad76"), 1, "#fff0c8").svg
      + K.tree(60, g.at(60) + 2, 1.6, "#7d9a5c", "#6e4e3a", "#ffe6b8")
      + K.tent(206, g.at(206) + 1, 1.5, "#c49a74")
      + K.glow(172, g.at(172) - 26, 40, "#ffe6b0", 0.6, "breathe")
      + K.person(160, g.at(160) + 2, 42, "#7a6a8a", { staff: true, veil: "#d7c3ad" })
      + K.person(180, g.at(180) + 2, 38, "#9a6e6e", { veil: "#e8d2c0" })
      + `<ellipse cx="180" cy="${f1(g.at(180) - 20)}" rx="7" ry="4" fill="#fff6e8" transform="rotate(-15 180 ${f1(g.at(180) - 20)})"/><circle cx="185" cy="${f1(g.at(180) - 22)}" r="2.6" fill="#f3d6b8"/>`
      + K.sheep(286, g.at(286) + 1, 0.9, "#fbf1e0", "#5a4a45") + K.sheep(310, g.at(310) + 2, 0.75, "#f3e8d6", "#5a4a45", true) + K.palm(356, g.at(356) + 2, 0.8, "#8a6a4f", "#7d9a5c", -1)
      + K.flowers(g.at, 10, 390, 18, ["#ffffff", "#fff0a8", "#f4a988"]) + K.tufts(g.at, 0, 400, 18, "#7a8a54", 6) + K.butterfly(250, 168, "#f6b26b");
  },
  joseph: K => {
    K.light = [300, 50];
    const g = K.ridge(196, 8, 80);
    return K.sky("day") + K.sun(310, 46, 12) + K.cloud(110, 38, 50, 0.7, "#fff6e8")
      + K.hill(146, 5, "#dcbf96", 0.8, 50).svg
      + [0, 1, 2, 3].map(i => K.camel(40 + i * 20, 147 + (i % 2), 0.4, "#b49272")).join("") + K.person(28, 147, 9, "#9a8a7a")
      + K.mist(152, 10, "#fff2dc", 0.5)
      + K.hill(164, 8, K.fill("#c9c68c", "#adb57a"), 1, 60, "#fff0c8").svg
      + K.land(g.pts, K.fill("#a8c37e", "#85a76a"), 1, "#fff0c8").svg
      + K.glow(204, g.at(204) - 28, 46, "#fff0c0", 0.45, "breathe")
      + K.person(204, g.at(204) + 2, 54, "#8a5a5a", { coat: ["#d97a62", "#e9a864", "#e8cf7a", "#93bd7e", "#7ea7c9", "#9d88c4", "#d9849c"], veil: "#e9cf9a" })
      + K.sheep(150, g.at(150) + 1, 0.95, "#fbf1e0", "#5a4a45") + K.sheep(128, g.at(128) + 3, 0.8, "#f3e8d6", "#5a4a45") + K.sheep(260, g.at(260) + 2, 0.9, "#fbf1e0", "#5a4a45", true)
      + K.person(330, g.at(330) + 2, 30, "#6e6a5a", { veil: "#a89a80" }) + K.person(346, g.at(346) + 2, 32, "#6a5a5e", { veil: "#9e8c7a" }) + K.person(360, g.at(360) + 2, 28, "#706258", { veil: "#b0a08a" })
      + K.rock(76, g.at(76) + 4, 1.1, "#c4a68e")
      + K.flowers(g.at, 10, 390, 18, ["#ffffff", "#fff0a8", "#f6c1cf"]) + K.tufts(g.at, 0, 400, 18, "#5f8a54", 6);
  },
  "joseph-forgives": K => {
    K.light = [200, 80];
    const g = K.ridge(198, 4, 80);
    return K.sky("gold") + K.sun(90, 90, 12, "#fff2cc")
      + K.pyramid(70, 150, 1.6, "#e6c193") + K.pyramid(122, 150, 1.1, "#e9c79a") + K.mist(150, 12, "#fff0d6", 0.55)
      + K.hill(150, 3, K.fill("#ead2a2", "#dcbf8c"), 1, 60, "#fff4d8").svg
      + `<g>${[230, 262, 294, 326, 358].map(x => `<rect x="${x - 6}" y="88" width="12" height="76" fill="#f3e2c2"/><rect x="${x - 6}" y="88" width="4" height="76" fill="#fff8ea" opacity=".6"/><rect x="${x - 9}" y="84" width="18" height="6" rx="2" fill="#e8d2aa"/><path d="M${x - 8} 164h16l-1 -5h-14z" fill="#e0c79c"/>`).join("")}<path d="M216 84h156v-8q-78 -10 -156 0z" fill="#e0c79c"/></g>`
      + K.land(g.pts, K.fill("#e2c896", "#cdb07e"), 1, "#fff4d8").svg
      + K.glow(196, g.at(196) - 26, 56, "#fff1c8", 0.6, "breathe")
      + K.person(188, g.at(188) + 2, 50, "#3f6f8a", { bare: true, lean: 0.06, veil: "#f2d98a" }) + K.person(206, g.at(206) + 2, 46, "#8a6a58", { veil: "#c8ad90", lean: -0.07 })
      + K.person(254, g.at(254) + 2, 38, "#7a6a5a", { veil: "#b0a08a" }) + K.person(272, g.at(272) + 2, 40, "#6e5e64", { veil: "#a8968a" }) + K.person(292, g.at(292) + 2, 36, "#806a58", { veil: "#bca48a" })
      + `<g>${[[120, 0], [138, 2], [104, 3]].map(([x, d]) => `<path d="M${x - 8} ${f1(g.at(x) + 3)}q-2 -12 4 -16q4 -3 8 0q6 4 4 16z" fill="#d8b98c"/><path d="M${x - 4} ${f1(g.at(x) - 12 + d * 0)}q4 -3 8 0" stroke="#a88a5c" stroke-width="1" fill="none"/>`).join("")}</g>`
      + K.palm(30, g.at(30) + 2, 0.9, "#8a6a4f", "#86a35e");
  },
  "baby-moses": K => {
    K.light = [80, 70];
    const bank = K.ridge(150, 5, 60);
    return K.sky("dawn") + K.sun(80, 70, 13, "#fff2cc") + K.cloud(260, 40, 50, 0.7, "#fff1e0")
      + K.pyramid(300, 140, 1.2, "#e2bb98") + K.pyramid(340, 140, 0.8, "#e6c3a2")
      + K.hill(140, 3, "#d9b8a0", 0.7, 50).svg + K.palm(250, 142, 0.6, "#8a6a4f", "#86a06a") + K.palm(270, 144, 0.5, "#8a6a4f", "#86a06a", -1)
      + K.sea(146, ["#b5d4cc", "#7fabb0"], 1.2) + K.mist(150, 10, "#fff1dc", 0.55) + K.glints(80, 150, 200)
      + K.ripples(0, 400, 160, 236, 30, "#fff8ea", 0.4)
      + `<g class="bob">` + K.glow(206, 196, 40, "#fff1c8", 0.7, "breathe")
      + `<path d="M186 192q20 12 40 0l-3 8q-17 8 -34 0z" fill="#c9995e"/><path d="M188 194q18 9 36 0M190 197q16 7 32 0" stroke="#9b7046" stroke-width=".9" fill="none"/><path d="M190 192q16 -8 32 0q-16 4 -32 0z" fill="#fff6e8"/><circle cx="198" cy="191" r="3" fill="#f3d6b8"/>`
      + `<path d="M180 204q26 6 52 0" stroke="#fff" stroke-width="1.2" fill="none" opacity=".6"/></g>`
      + `<path d="M-10 244V200Q30 186 70 192T130 214L150 244Z" fill="${K.fill("#9fb878", "#7b9a62")}"/>`
      + K.reeds(x => 200 + (x - 0) * 0.1, 0, 150, 40, "#7f9a5a", 40)
      + K.person(118, 214, 30, "#8a6a7a", { child: true, veil: "#d8b8c0" })
      + K.reeds(x => 226, 110, 150, 12, "#6f8a50", 30)
      + K.reeds(x => 210, 300, 400, 22, "#7f9a5a", 36)
      + K.bird(120, 60, 1, "#7a6a7a") + K.bird(140, 52, 0.8, "#7a6a7a");
  },
  "burning-bush": K => {
    K.light = [230, 150];
    const g = K.ridge(196, 6, 70);
    return K.sky("dusk") + K.cloud(80, 40, 50, 0.55, "#ffe2c8")
      + `<path d="M40 160L120 70Q140 54 160 72L260 160Z" fill="${K.fill("#b58c84", "#9c7a78")}"/><path d="M120 70Q140 54 160 72" fill="none" stroke="#ffe0c0" stroke-width="1.4" opacity=".6"/><path d="M200 160L270 96Q290 86 306 100L380 160Z" fill="#a8858a" opacity=".8"/>`
      + K.mist(150, 16, "#f9d2b4", 0.5)
      + K.hill(160, 6, K.fill("#d1a983", "#b8936f"), 1, 60, "#ffe0b8").svg
      + K.land(g.pts, K.fill("#c8a47a", "#a8865f"), 1, "#ffe2b8").svg
      + K.glow(240, g.at(240) - 30, 100, "#ffb866", 0.75, "breathe")
      + `<path d="M232 ${f1(g.at(240) + 2)}q4 -10 8 -16M248 ${f1(g.at(240) + 2)}q-2 -10 -6 -18" stroke="#6e4e3a" stroke-width="2.4" stroke-linecap="round" fill="none"/>`
      + `<g>${[[-20, -12, 11, "#5f7d44"], [20, -12, 11, "#5f7d44"], [-10, -26, 13, "#6f8f4c"], [10, -28, 13, "#6f8f4c"], [0, -40, 12, "#7a9a52"], [-22, -30, 9, "#6a8a48"], [22, -32, 9, "#6a8a48"], [0, -16, 12, "#68884a"]].map(([dx, dy, rr, c]) => `<circle cx="${240 + dx}" cy="${f1(g.at(240) + dy)}" r="${rr}" fill="${c}"/>`).join("")}</g>`
      + K.flame(240, g.at(240) - 34, 1.15) + K.flame(224, g.at(240) - 22, 0.75) + K.flame(257, g.at(240) - 24, 0.8) + K.flame(232, g.at(240) - 42, 0.6) + K.flame(250, g.at(240) - 44, 0.55) + K.flame(214, g.at(240) - 30, 0.5) + K.flame(266, g.at(240) - 34, 0.5)
      + K.person(178, g.at(178) + 2, 46, "#6a5a6a", { kneel: true, veil: "#c8ad94", staff: true, staffc: "#7a5b45" })
      + `<ellipse cx="150" cy="${f1(g.at(150) + 1)}" rx="4" ry="1.6" fill="#7a5a45"/><ellipse cx="158" cy="${f1(g.at(158) + 2)}" rx="4" ry="1.6" fill="#7a5a45"/>`
      + K.sheep(86, g.at(86) + 1, 0.9, "#fbf1e0", "#5a4a45") + K.sheep(66, g.at(66) + 2, 0.75, "#f3e8d6", "#5a4a45") + K.sheep(330, g.at(330) + 2, 0.85, "#fbf1e0", "#5a4a45", true)
      + K.rock(300, g.at(300) + 4, 1.4, "#b48e78") + K.tufts(g.at, 0, 400, 14, "#8a7a4a", 5);
  },
  manna: K => {
    K.light = [300, 70];
    const g = K.ridge(176, 5, 80);
    let flakes = ""; for (let i = 0; i < 140; i++) { const x = K.rnd(0, 400), y = K.rnd(g.at(x) + 4, 238); flakes += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${K.rnd(1, 2.2).toFixed(1)}" ry="${K.rnd(0.6, 1.2).toFixed(1)}" fill="#fffdf6" opacity="${K.rnd(0.7, 1).toFixed(2)}"/>`; }
    return K.sky("dawn") + K.sun(300, 76, 14) + K.cloud(110, 40, 50, 0.7, "#fff3e2")
      + K.rays(300, 76, [-170, -140, -110, -70, -40, -10], 260, "#fff2cc", 0.22)
      + K.hill(140, 6, "#d6ab9e", 0.6, 50).svg + K.mist(148, 12, "#fff0dc", 0.6)
      + [60, 100, 140, 330, 370].map((x, i) => K.tent(x, 156 + (i % 2) * 2, 0.55, ["#c49a74", "#b88e70", "#caa27e"][i % 3])).join("")
      + K.land(g.pts, K.fill("#e6caa0", "#d4b386"), 1, "#fff4d8").svg + flakes
      + `<g class="tw">${[[150, 196], [250, 210], [320, 190], [90, 216]].map(([x, y]) => K.sparkle(x, y, 2.6, "#ffffff")).join("")}</g>`
      + K.person(160, 198, 36, "#7a6a8a", { kneel: true, veil: "#d7c3ad" }) + `<path d="M174 198q8 4 16 0l-2 -7h-12z" fill="#b88a5a"/><path d="M176 192q6 -3 12 0" fill="#fffdf6"/>`
      + K.person(232, 196, 42, "#8a6a58", { veil: "#e2c8a8", wave: true }) + K.person(258, 200, 24, "#6a8a7a", { child: true })
      + K.bird(110, 92, 1, "#8a6a6a") + K.bird(128, 84, 0.8, "#8a6a6a") + K.bird(96, 80, 0.7, "#8a6a6a");
  },
  "red-sea": K => {
    K.light = [200, 40];
    const wall = (side) => { const d = side < 0 ? "M-20 244V40C40 30 90 50 130 60C150 110 160 170 170 244Z" : "M420 244V40C360 30 310 50 270 60C250 110 240 170 230 244Z"; return `<path d="${d}" fill="${K.fill("#8fc2cc", "#4f8aa0")}"/><path d="${side < 0 ? "M130 60C150 110 160 170 170 244" : "M270 60C250 110 240 170 230 244"}" fill="none" stroke="#f2fbf8" stroke-width="3" stroke-linecap="round" opacity=".7"/>`; };
    let fish = ""; for (let i = 0; i < 10; i++) { const left = i % 2 === 0, x = left ? K.rnd(10, 110) : K.rnd(290, 390), y = K.rnd(80, 200); fish += `<path d="M${f1(x)} ${f1(y)}c3 -3 8 -3 10 0c-2 3 -7 3 -10 0zm0 0l-3 -2v4z" fill="${["#f2b06d", "#e88a8a", "#f5d77a"][i % 3]}" opacity=".7"/>`; }
    return K.sky("dawn") + K.glow(200, 40, 110, "#fff0c4", 0.7, "breathe")
      + K.rays(200, 30, [70, 80, 90, 100, 110], 200, "#fff1cc", 0.25)
      + `<path d="M150 244L190 96Q200 90 210 96L250 244Z" fill="${K.fill("#f0d7ad", "#dcbb88")}"/>`
      + K.mist(100, 20, "#fff2dc", 0.6)
      + wall(-1) + wall(1) + fish
      + K.ripples(0, 120, 60, 230, 20, "#ffffff", 0.35) + K.ripples(280, 400, 60, 230, 20, "#ffffff", 0.35)
      + [[196, 110, 8], [204, 116, 9], [192, 124, 10], [208, 132, 12], [188, 146, 14], [212, 154, 15]].map(([x, y, h], i) => K.person(x, y, h, ["#7a6a8a", "#8a6a58", "#6a7a6a"][i % 3], { veil: "#d7c3ad" })).join("")
      + K.person(204, 222, 48, "#6a5a6a", { up: true, staff: true, staffc: "#7a5b45", veil: "#d2b896" })
      + K.sheep(170, 214, 0.8, "#fbf1e0", "#5a4a45") + K.sheep(238, 218, 0.8, "#fbf1e0", "#5a4a45", true);
  },
  jericho: K => {
    K.light = [80, 60];
    const g = K.ridge(204, 5, 80);
    let stones = ""; for (let i = 0; i < 16; i++) { const x = K.rnd(196, 340), y = K.rnd(130, 196); stones += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(K.rnd(7, 12))}" height="${f1(K.rnd(5, 7))}" rx="1.4" fill="${["#d9b98c", "#cfab7c", "#e2c69a"][i % 3]}" transform="rotate(${f1(K.rnd(-35, 35))} ${f1(x)} ${f1(y)})"/>`; }
    return K.sky("gold") + K.sun(80, 60, 13, "#fff2cc") + K.cloud(260, 36, 50, 0.6, "#fff4e2")
      + K.hill(150, 6, "#d8b08e", 0.7, 50).svg + K.palm(40, 150, 0.6, "#8a6a4f", "#86a06a")
      + `<path d="M150 160V110h40v-10h14v10h40v-8h12v8h30v-12h14v12h40v50z" fill="${K.fill("#e2c294", "#c9a676")}"/><path d="M160 120h170M160 132h170M160 144h170" stroke="#a8875e" stroke-width=".8" opacity=".45"/><path d="M260 104l10 20l-8 18l12 18" fill="none" stroke="#8a6a48" stroke-width="1.4" opacity=".7"/>`
      + `<path d="M246 98l14 -6l6 10M286 96l12 -8l4 12" fill="none" stroke="#c9a676" stroke-width="3" stroke-linecap="round"/>`
      + stones + K.mist(170, 14, "#fff0d6", 0.55)
      + K.land(g.pts, K.fill("#d9c08e", "#c2a676"), 1, "#fff2d0").svg
      + [[60, 0], [84, 1], [108, 0], [132, 1]].map(([x, k]) => K.person(x, g.at(x) + 2, 34, ["#f2ead8", "#ebe1cc"][k], { veil: "#fff8ea" }) + `<path d="M${x + 4} ${f1(g.at(x) - 25)}q8 -2 14 -10l2 3q-6 8 -16 9z" fill="#d9a85a"/>`).join("")
      + `<rect x="148" y="${f1(g.at(160) - 22)}" width="26" height="14" rx="2" fill="#e0b456"/><path d="M150 ${f1(g.at(160) - 8)}v10M172 ${f1(g.at(160) - 8)}v10" stroke="#8a6a48" stroke-width="1.6"/>` + K.glow(161, g.at(160) - 16, 26, "#fff0b8", 0.6, "breathe")
      + K.person(196, g.at(196) + 2, 30, "#6a5a6a", { up: true, veil: "#d2b896" }) + K.person(214, g.at(214) + 2, 26, "#8a6a58", { wave: true, veil: "#e2c8a8" })
      + K.tufts(g.at, 0, 400, 14, "#8a7a4a", 5);
  },
  samuel: K => {
    K.light = [270, 120];
    return `<rect width="400" height="240" fill="${K.fill("#6a4f5a", "#3e2f40")}"/>`
      + `<path d="M60 150V70Q60 34 100 34Q140 34 140 70V150Z" fill="${K.fill("#1f2350", "#3d3a6e")}"/>` + `<g fill="#fffbe9">${[[80, 60], [118, 52], [96, 84], [126, 96], [74, 110], [108, 120]].map(([x, y]) => `<circle class="tw" cx="${x}" cy="${y}" r="1"/>`).join("")}</g>` + K.sparkle(102, 66, 3)
      + `<path d="M56 150V70Q56 30 100 30Q144 30 144 70V150" fill="none" stroke="#8a6a5a" stroke-width="6"/>`
      + `<path d="M180 0V240M360 0V240" stroke="#2e2232" stroke-width="18" opacity=".35"/><path d="M170 0q20 60 0 130M370 0q-20 60 0 130" fill="#7a3a46" opacity=".55"/>`
      + K.glow(272, 118, 120, "#ffc978", 0.55, "breathe")
      + `<path d="M268 182V118M256 182h24" stroke="#c9a05a" stroke-width="3" stroke-linecap="round"/><path d="M262 118q10 -4 20 0l-3 -8q-7 -3 -14 0z" fill="#e0b456"/>` + K.flame(272, 110, 0.42)
      + `<rect y="182" width="400" height="58" fill="${K.fill("#5a4250", "#3a2c38")}"/><path d="M0 182h400" stroke="#8a6a5a" stroke-width="1.4" opacity=".5"/>`
      + `<path d="M120 200q60 -10 120 0q-4 10 -60 10q-56 0 -60 -10z" fill="#c9a88a"/><path d="M126 196q30 -8 50 -4" stroke="#e8d4bc" stroke-width="5" stroke-linecap="round"/>`
      + K.glow(196, 180, 44, "#ffe2a8", 0.4, "breathe")
      + K.person(196, 200, 36, "#d7c8e0", { child: true, kneel: true }) + `<path d="M205 178q8 -6 10 -14" stroke="#d7c8e0" stroke-width="2.6" stroke-linecap="round" fill="none"/>`
      + `<path d="M222 150q6 -10 14 -12M226 160q10 -10 20 -10M230 170q12 -8 22 -6" fill="none" stroke="#fff0c8" stroke-width="1.1" stroke-linecap="round" opacity=".55" class="breathe"/>`;
  },
  "david-goliath": K => {
    K.light = [120, 50];
    const g = K.ridge(200, 6, 70);
    return K.sky("day") + K.sun(120, 50, 12) + K.cloud(300, 40, 56, 0.7, "#fff6e8")
      + K.hill(130, 10, "#b9b7a0", 0.75, 50).svg + K.hill(150, 8, K.fill("#c3c48e", "#a9b07c"), 1, 60, "#fff0c8").svg
      + K.mist(160, 12, "#fff2dc", 0.5)
      + [[300, 150], [316, 148], [332, 151], [348, 149]].map(([x, y]) => K.person(x, y, 14, "#7a7088", {})).join("")
      + K.land(g.pts, K.fill("#a8c37e", "#85a76a"), 1, "#fff0c8").svg
      + `<path d="M120 244C140 224 170 214 196 212S240 220 260 244Z" fill="${K.fill("#a9d2d0", "#7fb0b5")}"/>` + K.ripples(140, 250, 220, 240, 8, "#ffffff", 0.5)
      + [[170, 224], [184, 230], [200, 226], [214, 232], [228, 228]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="2.6" fill="#ddd6cc"/><ellipse cx="${x - 1}" cy="${y - 1}" rx="1.6" ry=".8" fill="#fff" opacity=".6"/>`).join("")
      + `<g>` + K.person(304, g.at(304) + 2, 96, "#9a7a5e", { bare: true }) + `<path d="M296 ${f1(g.at(304) - 86)}q8 -12 16 0v3h-16z" fill="#c9a26a"/><path d="M304 ${f1(g.at(304) - 98)}v-6" stroke="#c9a26a" stroke-width="2"/><ellipse cx="282" cy="${f1(g.at(304) - 40)}" rx="9" ry="16" fill="#b58e5e"/><ellipse cx="282" cy="${f1(g.at(304) - 40)}" rx="3" ry="5" fill="#d9b680"/><path d="M326 ${f1(g.at(304) + 2)}L332 ${f1(g.at(304) - 100)}" stroke="#8a6a48" stroke-width="2.8" stroke-linecap="round"/></g>`
      + K.glow(110, g.at(110) - 22, 44, "#fff2c8", 0.55, "breathe")
      + K.person(110, g.at(110) + 2, 38, "#a8714f", { child: true, wave: true }) + `<path d="M124 ${f1(g.at(110) - 36)}q6 -10 2 -16" stroke="#8a6a48" stroke-width="1" fill="none"/><circle cx="126" cy="${f1(g.at(110) - 52)}" r="2" fill="#c9c0b4"/>`
      + K.sheep(60, g.at(60) + 1, 0.9, "#fbf1e0", "#5a4a45") + K.sheep(40, g.at(40) + 2, 0.75, "#f3e8d6", "#5a4a45")
      + K.flowers(g.at, 10, 140, 10, ["#ffffff", "#fff0a8"]) + K.tufts(g.at, 0, 400, 16, "#5f8a54", 6);
  },
  "shepherd-song": K => {
    K.light = [320, 60];
    const g = K.ridge(204, 6, 80);
    return K.sky("day") + K.sun(320, 60, 13) + K.cloud(90, 36, 60, 0.75, "#fff6e8") + K.cloud(220, 52, 38, 0.55, "#fff6e8")
      + K.hill(128, 8, "#bcc3a6", 0.7, 50).svg + K.mist(136, 12, "#fff2dc", 0.5)
      + K.hill(150, 9, K.fill("#b5cd8a", "#97b778"), 1, 60, "#fff4cc").svg
      + `<path d="M190 168C220 158 280 156 320 162S364 174 348 180S230 184 200 178S180 172 190 168Z" fill="${K.fill("#b9dcd4", "#8cc0bf")}"/>` + K.glints(280, 162, 178, "#ffffff") + K.ripples(210, 340, 164, 178, 8, "#ffffff", 0.5)
      + K.land([[-20, 184], [40, 180], [100, 186], [150, 192], [210, 196], [280, 194], [340, 190], [420, 186]], K.fill("#a8c87e", "#84a96a"), 1, "#fff4cc").svg
      + K.tree(46, 184, 1.5, "#6f9c5c", "#6e4e3a", "#ffe6b8")
      + K.glow(106, 170, 40, "#fff2c8", 0.4, "breathe")
      + K.person(106, 190, 50, "#6a5a70", { staff: true, staffc: "#7a5b45", veil: "#d9c2a8" })
      + [[146, 196, 1], [170, 200, 0.9], [194, 198, 1], [132, 204, 0.8], [218, 204, 0.85], [246, 200, 0.95]].map(([x, y, s], i) => K.sheep(x, y, s, "#fbf1e0", "#5a4a45", i % 3 === 2)).join("")
      + K.flowers(x => 198, 0, 400, 26, ["#ffffff", "#fff0a8", "#f6c1cf", "#d9b2f0"]) + K.butterfly(290, 170, "#f6b26b") + K.butterfly(70, 150, "#f7d06a");
  },
  elijah: K => {
    K.light = [200, 30];
    return K.sky("gold") + K.glow(200, 30, 100, "#fff0c4", 0.5, "breathe")
      + `<path d="M-20 244V30C20 40 40 70 60 100C80 130 110 160 130 244Z" fill="${K.fill("#c59a7c", "#9a7258")}"/><path d="M420 244V20C380 40 350 80 330 110C310 140 290 170 280 244Z" fill="${K.fill("#bf9478", "#94705a")}"/>`
      + `<path d="M20 60q14 16 20 40M380 60q-14 20 -18 46M60 120q10 10 14 26M340 140q-8 12 -10 26" fill="none" stroke="#6e4e3a" stroke-width="1.4" opacity=".3"/>`
      + K.tree(56, 104, 0.6, "#7d9a5c") + K.tree(344, 112, 0.55, "#7d9a5c")
      + K.mist(150, 16, "#fff0d6", 0.5)
      + `<path d="M120 244C150 200 180 170 200 150S240 170 280 244Z" fill="${K.fill("#d4bc94", "#b89c74")}"/>`
      + `<path d="M180 244C190 214 198 190 204 170Q206 190 214 214T232 244Z" fill="${K.fill("#b2d6d2", "#83b3b6")}"/>` + K.ripples(190, 230, 200, 238, 8, "#ffffff", 0.55)
      + K.rock(160, 196, 1.8, "#b49078") + K.rock(250, 204, 1.3, "#a8866e")
      + K.person(160, 184, 42, "#6a5a6a", { kneel: true, veil: "#cdb49a" })
      + `<g>${[[150, 70, 1.4], [230, 50, 1.6], [280, 90, 1.2]].map(([x, y, s]) => `<g class="bob"><path d="M${x - 8 * s} ${y}q4 -6 8 -1q4 -5 8 1q-4 2 -8 1q-4 1 -8 -1z" fill="#3e3a48"/><ellipse cx="${x}" cy="${y + 2 * s}" rx="${3.6 * s}" ry="${2.2 * s}" fill="#3e3a48"/><path d="M${x + 3 * s} ${y + 1.6 * s}l${2.4 * s} ${0.6 * s}" stroke="#d9a85a" stroke-width="${s}"/><ellipse cx="${x + 6.6 * s}" cy="${y + 2.8 * s}" rx="${2.6 * s}" ry="${1.6 * s}" fill="#e6c08a"/></g>`).join("")}</g>`
      + K.tufts(x => 236, 120, 300, 10, "#7a8a54", 5);
  },
  furnace: K => {
    K.light = [220, 150];
    const g = K.ridge(212, 3, 80);
    return K.sky("dusk") + K.cloud(80, 34, 46, 0.5, "#ffd8b8")
      + K.hill(160, 4, "#b98a8a", 0.7, 50).svg + K.palm(36, 164, 0.6, "#7a5a4a", "#7f8e5a")
      + K.glow(220, 140, 160, "#ff9a4a", 0.55, "breathe")
      + `<path d="M120 212C120 140 160 90 220 90S320 140 320 212Z" fill="${K.fill("#b0705a", "#86503e")}"/>`
      + `<path d="M130 170h180M124 192h192M146 140h148M170 112h100" stroke="#6a3a2a" stroke-width="1" opacity=".35"/>`
      + `<path d="M160 212C160 166 186 130 220 130S280 166 280 212Z" fill="${K.fill("#ffcf6a", "#ff8a3a")}"/>`
      + K.flame(178, 212, 1.4) + K.flame(262, 212, 1.4) + K.flame(220, 212, 1.8) + K.flame(198, 212, 1) + K.flame(244, 212, 1)
      + K.glow(220, 176, 60, "#fff4cc", 0.7, "breathe")
      + K.person(192, 208, 34, "#7a4a3a", { veil: "#b8785a" }) + K.person(210, 206, 36, "#7a4a3a", { veil: "#b8785a" }) + K.person(250, 208, 34, "#7a4a3a", { veil: "#b8785a" })
      + K.person(230, 206, 40, "", { light: true, bare: true })
      + K.land(g.pts, K.fill("#c49a7c", "#a27a60"), 1, "#ffd8b0").svg
      + K.person(356, g.at(356) + 2, 34, "#6a3a5a", { veil: "#d9a84a" }) + `<path d="M350 ${f1(g.at(356) - 30)}l2 -5l2 3l2 -4l2 4l2 -3l2 5z" fill="#f2c24a"/>`
      + K.person(60, g.at(60) + 2, 24, "#6a5060", {}) + K.person(76, g.at(76) + 2, 22, "#6a5060", {});
  },
  daniel: K => {
    K.light = [200, 10];
    const lion = (x, y, s, flip) => { const d = flip ? -1 : 1, X = v => f1(x + v * s * d), Y = v => f1(y + v * s); return `<path d="M${X(-18)} ${Y(0)}C${X(-20)} ${Y(-8)} ${X(-12)} ${Y(-12)} ${X(-2)} ${Y(-11)}C${X(6)} ${Y(-11)} ${X(10)} ${Y(-9)} ${X(12)} ${Y(-6)}L${X(14)} ${Y(0)}Z" fill="#d9a85e"/><path d="M${X(-18)} ${Y(-2)}q${f1(-6 * s * d)} ${f1(-2 * s)} ${f1(-8 * s * d)} ${f1(-8 * s)}" stroke="#d9a85e" stroke-width="${f1(1.4 * s)}" fill="none" stroke-linecap="round"/><circle cx="${X(-26)}" cy="${Y(-10)}" r="${f1(1.6 * s)}" fill="#a8743e"/><circle cx="${X(14)}" cy="${Y(-9)}" r="${f1(8 * s)}" fill="#b9783e"/><circle cx="${X(15)}" cy="${Y(-8.4)}" r="${f1(5.4 * s)}" fill="#e6b46e"/><path d="M${X(13)} ${Y(-8)}q${f1(1.5 * s * d)} ${f1(1 * s)} ${f1(3 * s * d)} 0" stroke="#7a4a2a" stroke-width="${f1(0.6 * s)}" fill="none"/><circle cx="${X(17)}" cy="${Y(-6.4)}" r="${f1(0.9 * s)}" fill="#7a4a2a"/>`; };
    return `<rect width="400" height="240" fill="${K.fill("#5d4a5a", "#3c2f3c")}"/>`
      + `<path d="M150 0C160 30 180 40 200 40S240 30 250 0Z" fill="${K.fill("#f6e2b8", "#fff2d4")}"/>`
      + K.rays(200, -10, [76, 84, 90, 96, 104], 260, "#fff2cc", 0.4) + K.glow(200, 20, 80, "#fff2cc", 0.6, "breathe")
      + `<path d="M0 0H150C140 40 120 60 90 80S20 120 0 140ZM400 0H250C260 40 280 60 310 80S380 120 400 140Z" fill="#4e3c4a"/>`
      + `<path d="M20 60q30 10 50 30M380 50q-30 14 -50 36M40 170q20 -10 40 -6M330 180q20 -8 46 -4" fill="none" stroke="#7a5f6a" stroke-width="1.4" opacity=".4"/>`
      + `<rect y="184" width="400" height="56" fill="${K.fill("#7a6066", "#5a4650")}"/><path d="M0 184q100 -8 200 -2t200 0" fill="none" stroke="#a08a7a" stroke-width="1.2" opacity=".5"/>`
      + K.glow(200, 160, 70, "#ffe6b0", 0.5, "breathe")
      + lion(112, 196, 1.3, false) + lion(296, 198, 1.3, true) + lion(62, 206, 1, false) + lion(346, 206, 1.05, true)
      + K.person(200, 194, 52, "#6a5a8a", { up: true, veil: "#cdb49a" })
      + K.person(236, 150, 30, "", { light: true, bare: true });
  },
  jonah: K => {
    K.light = [320, 30];
    return K.sky("storm") + K.sun(320, 34, 10, "#fff2cc") + K.cloud(80, 30, 70, 0.7, "#7a8299", "") + K.cloud(300, 54, 40, 0.5, "#f6e2c4")
      + `<path d="M330 104q10 -16 30 -14q14 -10 30 0v18h-60z" fill="#a8949e" opacity=".7"/><path d="M340 96v-10h6v10M360 92v-14h8v14M378 94v-8h6v8" fill="#a8949e" opacity=".7"/>`
      + `<g class="bob">` + K.boat(140, 100, 1, "#85604a", "#efe2c8") + `</g>`
      + `<rect y="104" width="400" height="136" fill="${K.fill("#6fa3b2", "#2f5d78")}"/>`
      + `<path d="M0 104q20 -5 40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0" fill="none" stroke="#e8f6f4" stroke-width="2" opacity=".6"/>`
      + K.rays(140, 96, [70, 80, 90, 100], 160, "#e8fbf8", 0.18)
      + `<g class="bob"><path d="M110 180C120 140 200 124 260 140C290 148 304 160 312 170L340 150Q346 168 340 188L312 180C300 196 270 214 230 216C170 218 104 210 110 180Z" fill="${K.fill("#7f9ec0", "#566f94")}"/><path d="M130 190C170 204 250 206 300 182" fill="#c8d8e4" opacity=".55"/><circle cx="144" cy="162" r="3.2" fill="#2e3a50"/><circle cx="145" cy="161" r="1" fill="#fff"/><path d="M118 184q10 4 22 2" stroke="#2e3a50" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>`
      + K.glow(220, 176, 30, "#fff2c8", 0.6, "breathe")
      + `<g opacity=".7">${[[90, 150, 2], [96, 136, 1.4], [92, 124, 1], [180, 120, 1.6], [186, 110, 1]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#e8f6f4" stroke-width=".8"/>`).join("")}</g>`
      + `<path d="M20 240q-4 -30 6 -50M32 240q6 -24 -2 -44M370 240q-6 -26 4 -46M384 240q4 -20 -4 -36" fill="none" stroke="#5f8a6a" stroke-width="3" stroke-linecap="round" class="sway"/>`
      + `<path d="M0 232q100 -10 200 -4t200 -2V240H0z" fill="#c9b48c" opacity=".7"/>`
      + [[50, 200], [300, 220], [360, 160]].map(([x, y], i) => `<path d="M${x} ${y}c3 -3 8 -3 10 0c-2 3 -7 3 -10 0zm0 0l-3 -2v4z" fill="${["#f2b06d", "#e88a8a", "#f5d77a"][i]}" opacity=".8"/>`).join("");
  },
  shepherds: K => {
    K.light = [250, 60];
    const g = K.ridge(194, 7, 80);
    return K.sky("night") + K.stars(70, 120, 4)
      + K.glow(250, 76, 150, "#fff0c4", 0.55, "breathe") + K.rays(250, 76, [20, 50, 80, 110, 140, 160], 200, "#fff3d2", 0.16)
      + K.person(212, 98, 30, "", { light: true, up: true, bare: true }) + K.person(250, 84, 38, "", { light: true, up: true, bare: true }) + K.person(290, 100, 30, "", { light: true, up: true, bare: true })
      + K.sparkle(180, 70, 3) + K.sparkle(320, 64, 3.4) + K.sparkle(232, 40, 2.6) + K.sparkle(270, 110, 2.4)
      + K.hill(150, 7, "#4e4676", 1, 60, "#e8c8a8").svg + `<g fill="#5a4f82">${[[40, 150], [56, 147], [72, 150]].map(([x, y]) => `<path d="M${x - 6} ${y}v-8q6 -3 12 0v8z"/>`).join("")}</g>` + K.sparkle(56, 128, 3, "#fff6d8")
      + K.mist(160, 14, "#c8a8c0", 0.3)
      + K.land(g.pts, K.fill("#4a4a72", "#34345a"), 1, "#f2d2a8").svg
      + K.glow(170, g.at(170) - 20, 60, "#ffd99a", 0.3, "breathe")
      + K.person(140, g.at(140) + 2, 40, "#6a5a6a", { staff: true, staffc: "#8a6a4f", veil: "#cdb49a", wave: true }) + K.person(166, g.at(166) + 2, 36, "#7a6058", { veil: "#c8a890" }) + K.person(186, g.at(186) + 2, 26, "#6a6a80", { child: true, up: true })
      + [[230, 0.9], [256, 1], [282, 0.85], [306, 0.95], [70, 0.8], [96, 0.9]].map(([x, s], i) => K.sheep(x, g.at(x) + 2, s, "#ece2d2", "#3e3b52", i % 2 === 1)).join("")
      + K.tufts(g.at, 0, 400, 14, "#3e4a5a", 5);
  },
  "wise-men": K => {
    K.light = [300, 40];
    const g = K.ridge(192, 9, 90);
    return K.sky("night") + K.stars(80, 130, 4)
      + K.rays(300, 40, [100, 110, 120, 130, 140], 220, "#fff3d2", 0.16) + K.glow(300, 40, 40, "#fff1c8", 0.8, "breathe") + K.sparkle(300, 40, 13, "#fffdf2")
      + K.hill(150, 10, "#5a4c7a", 1, 70, "#e6b898").svg + K.palm(340, 150, 0.6, "#4a4070", "#4f4a7a", -1) + K.palm(358, 152, 0.5, "#4a4070", "#4f4a7a")
      + K.mist(162, 14, "#c8a0a8", 0.3)
      + K.land(g.pts, K.fill("#8a6a7a", "#5e4a62"), 1, "#f6d2a8").svg
      + [[110, 1.15, "#8a5a6a", "#e2b05a"], [160, 1.05, "#4a6a8a", "#d9a05a"], [206, 0.95, "#6a5a8a", "#e6c06a"]].map(([x, s, robe, gift]) => K.camel(x, g.at(x) + 2, s, "#b48c6c") + K.person(x + 1, g.at(x) - 24 * s, 22 * s, robe, { veil: gift }) + `<circle cx="${f1(x + 8 * s)}" cy="${f1(g.at(x) - 34 * s)}" r="${f1(2.2 * s)}" fill="${gift}"/>`).join("")
      + `<path d="M60 ${f1(g.at(60) + 2)}q60 6 200 2" stroke="#f4d8b0" stroke-width="1" opacity=".3" fill="none"/>`;
  },
  "boy-jesus": K => {
    K.light = [200, 110];
    return `<rect width="400" height="240" fill="${K.fill("#e8cfa6", "#cfae84")}"/>`
      + K.glow(200, 110, 140, "#fff2cc", 0.6, "breathe")
      + `<path d="M160 0V60Q200 30 240 60V0Z" fill="#f6e2c0"/>` + K.rays(200, -10, [80, 90, 100], 220, "#fff6dc", 0.3)
      + [40, 100, 300, 360].map(x => `<rect x="${x - 9}" y="20" width="18" height="170" fill="${K.fill("#f6e8cc", "#dcc29a")}"/><rect x="${x - 9}" y="20" width="5" height="170" fill="#fff8ea" opacity=".5"/><rect x="${x - 12}" y="16" width="24" height="7" rx="2" fill="#e8d2aa"/><rect x="${x - 12}" y="186" width="24" height="7" rx="2" fill="#e0c79c"/>`).join("")
      + `<rect y="190" width="400" height="50" fill="${K.fill("#c9a878", "#b08e62")}"/><path d="M0 190h400M0 204h400" stroke="#8a6a48" stroke-width=".8" opacity=".3"/>`
      + [[130, "#6a5a7a"], [160, "#7a5a58"], [244, "#5a6a7a"], [274, "#7a6a58"]].map(([x, c]) => K.person(x, 192, 44, c, { kneel: true, veil: "#f2ead8" })).join("")
      + `<path d="M138 172h18M248 170h18" stroke="#f6ead0" stroke-width="5" stroke-linecap="round"/><path d="M138 172h18M248 170h18" stroke="#c9a06a" stroke-width="1" stroke-linecap="round" opacity=".6"/>`
      + K.person(202, 192, 40, "", { light: true, child: true, wave: true })
      + `<path d="M330 190V120Q350 104 370 120V190Z" fill="#b48c62" opacity=".55"/>` + K.person(344, 190, 24, "#6a5a8a", { veil: "#9aa6d2" }) + K.person(358, 190, 28, "#6a5560", { veil: "#c8ad94" });
  },
  fishers: K => {
    K.light = [80, 60];
    const shore = K.ridge(196, 4, 80);
    let net = ""; for (let i = 0; i < 6; i++) net += `M${236 + i * 6} 168q-4 14 -10 24M${226 + i * 2} ${172 + i * 4}h${30 - i * 2}`;
    return K.sky("dawn") + K.sun(80, 66, 13) + K.cloud(300, 36, 52, 0.7, "#fff1e0")
      + K.hill(124, 7, "#c9a6a8", 0.7, 50).svg + K.hill(132, 6, "#b9b29a", 0.8, 60).svg
      + K.sea(134, ["#bcd8d0", "#7fafb2"], 1.4) + K.mist(138, 10, "#fff2dc", 0.55) + K.glints(80, 140, 180)
      + `<g class="bob">` + K.person(270, 164, 22, "#6e5a5a", { veil: "#a48a7a", wave: true }) + K.person(290, 165, 22, "#5e6a7a", { veil: "#9aa8b4" }) + K.boat(280, 174, 1.4, "#85604a")
      + `<path d="${net}" stroke="#e8dcc0" stroke-width=".8" fill="none" opacity=".8"/>` + [[230, 186], [238, 190], [246, 184], [228, 194], [252, 192]].map(([x, y]) => `<path d="M${x} ${y}c2 -2 6 -2 8 0c-2 2 -6 2 -8 0zm0 0l-2 -1.6v3.2z" fill="#c9d6dc"/>`).join("") + `</g>`
      + K.ripples(150, 400, 170, 200, 16, "#ffffff", 0.45)
      + K.land(shore.pts, K.fill("#e2cca2", "#cdb284"), 1, "#fff4d8").svg
      + K.rock(70, shore.at(70) + 4, 1.4, "#b99a82") + K.tufts(shore.at, 0, 160, 10, "#8a9a5a", 5)
      + K.person(120, shore.at(120) + 2, 50, "", { light: true, wave: true, bare: true })
      + K.person(168, shore.at(168) + 2, 40, "#6a6a58", { veil: "#b8a890" })
      + `<path d="M180 ${f1(shore.at(180) + 2)}q10 -2 18 0" stroke="#d8c4a0" stroke-width="1" fill="none"/>`
      + K.bird(220, 60, 1, "#7a6a7a") + K.bird(236, 54, 0.8, "#7a6a7a");
  },
  loaves: K => {
    K.light = [300, 50];
    const far = K.ridge(150, 7, 60), g = K.ridge(176, 10, 70);
    let crowd = ""; for (let i = 0; i < 44; i++) { const x = K.rnd(10, 390), y = K.rnd(far.at(x) + 4, 176); crowd += K.person(x, y, K.rnd(9, 13) * (0.7 + (y - 150) / 80), ["#8a6a7a", "#6a7a8a", "#9a7a5a", "#7a8a6a", "#a07a7a"][i % 5], { kneel: i % 3 === 0, veil: ["#e2c8a8", "#c8d0dc", "#f0dcc0"][i % 3] }); }
    return K.sky("day") + K.sun(300, 50, 12) + K.cloud(110, 34, 50, 0.7, "#fff6e8")
      + K.sea(118, ["#bcd8d4", "#9cc4c8"], 1) + K.hill(120, 5, "#b9b29a", 0.7, 50).svg
      + K.land(far.pts, K.fill("#c2cc8a", "#a9b878"), 1, "#fff4cc").svg + crowd
      + K.land(g.pts, K.fill("#a9c47e", "#89aa6a"), 1, "#fff4cc").svg
      + K.glow(240, g.at(240) - 30, 56, "#fff2c8", 0.6, "breathe")
      + K.person(244, g.at(244) + 2, 54, "", { light: true, up: true, bare: true })
      + K.person(190, g.at(190) + 2, 32, "#8a6a4a", { child: true })
      + `<path d="M172 ${f1(g.at(190) - 18)}q18 10 36 0l-3 10q-15 6 -30 0z" fill="#c9995e"/><path d="M174 ${f1(g.at(190) - 18)}q16 -6 32 0" fill="none" stroke="#9b7046" stroke-width=".8"/>`
      + [[178, -21], [185, -23], [192, -24], [199, -23], [205, -21]].map(([x, dy]) => `<ellipse cx="${x}" cy="${f1(g.at(190) + dy)}" rx="3.6" ry="2.6" fill="#e6b876"/>`).join("")
      + `<path d="M182 ${f1(g.at(190) - 26)}c3 -3 8 -3 10 0c-2 3 -7 3 -10 0zm0 0l-3 -2v4zM194 ${f1(g.at(190) - 27)}c3 -3 8 -3 10 0c-2 3 -7 3 -10 0zm0 0l-3 -2v4z" fill="#a9c0cc"/>`
      + K.flowers(g.at, 10, 390, 22, ["#ffffff", "#fff0a8", "#f6c1cf"]) + K.tufts(g.at, 0, 400, 18, "#5f8a54", 6);
  },
  samaritan: K => {
    K.light = [330, 90];
    const g = K.ridge(194, 6, 80);
    return K.sky("dusk") + K.sun(330, 96, 12, "#fff0c8") + K.cloud(90, 36, 50, 0.55, "#ffe2c8")
      + K.hill(126, 10, "#c09aa6", 0.7, 50).svg + K.mist(134, 12, "#fbd8be", 0.5)
      + `<path d="M300 132v-12h22v12zM326 132v-8h14v8z" fill="#b48a7a" opacity=".85"/><rect x="306" y="124" width="4" height="4" fill="#ffd58c"/>` + K.glow(308, 126, 12, "#ffd58c", 0.6, "breathe")
      + K.hill(150, 10, K.fill("#cbb08a", "#b09670"), 1, 60, "#ffe2b8").svg
      + K.trail([[40, 244], [90, 214], [170, 196], [250, 170], [300, 140]], 18, 3, "#ecd2a6", 0.7)
      + K.land(g.pts, K.fill("#c0aa7e", "#a28a64"), 1, "#ffe2b8").svg
      + K.rock(70, g.at(70) + 4, 1.8, "#b08e76") + K.rock(340, g.at(340) + 4, 1.4, "#a8866e")
      + K.donkey(270, g.at(270) + 2, 1.15, "#8a7a8a", true)
      + K.glow(186, g.at(186) - 16, 50, "#ffe2b0", 0.5, "breathe")
      + `<ellipse cx="160" cy="${f1(g.at(160) - 3)}" rx="20" ry="5" fill="#a88a7a"/><circle cx="138" cy="${f1(g.at(138) - 5)}" r="4.6" fill="#8a6a5a"/><path d="M146 ${f1(g.at(146) - 6)}h20" stroke="#fff8ea" stroke-width="2.4" stroke-linecap="round"/>`
      + K.person(190, g.at(190) + 2, 42, "#4f6a8a", { kneel: true, veil: "#e8cf9a", lean: -0.1 })
      + `<path d="M176 ${f1(g.at(176) - 18)}q-8 6 -18 10" stroke="#4f6a8a" stroke-width="2.6" stroke-linecap="round" fill="none"/>`
      + `<path d="M210 ${f1(g.at(210) + 1)}l6 -8h6l-2 8z" fill="#b98a5a"/>` + K.tufts(g.at, 0, 400, 12, "#7a7a4a", 5);
  },
  children: K => {
    K.light = [180, 100];
    const g = K.ridge(194, 7, 80);
    return K.sky("gold") + K.cloud(320, 36, 52, 0.65, "#fff6e6") + K.cloud(90, 50, 36, 0.5, "#fff6e6")
      + K.hill(136, 7, "#d6b08e", 0.6, 50).svg + K.mist(146, 12, "#fff0d6", 0.5)
      + K.land(g.pts, K.fill("#b4ca84", "#94ae70"), 1, "#fff2c8").svg
      + K.tree(310, g.at(310) + 2, 2, "#76a060", "#6e4e3a", "#ffe8b8")
      + K.glow(196, g.at(196) - 24, 80, "#fff0c4", 0.65, "breathe")
      + K.person(196, g.at(196) + 2, 50, "", { light: true, kneel: true, bare: true })
      + K.person(176, g.at(176) + 2, 22, "#e8826a", { child: true, up: true }) + K.person(218, g.at(218) + 2, 24, "#7ab0d8", { child: true })
      + K.person(160, g.at(160) + 2, 20, "#f2c45a", { child: true, wave: true }) + K.person(236, g.at(236) + 2, 18, "#a890d8", { child: true, up: true })
      + K.person(198, g.at(198) - 14, 14, "#f39ab0", { child: true })
      + K.person(110, g.at(110) + 2, 38, "#7a6a8a", { veil: "#d7c3ad" }) + K.person(92, g.at(92) + 2, 42, "#6a5a5e", { veil: "#c8b098" }) + K.person(270, g.at(270) + 2, 36, "#8a6a58", { veil: "#e2c8a8" })
      + K.flowers(g.at, 10, 390, 30, ["#ffffff", "#fff0a8", "#f6c1cf", "#f4a988", "#d9b2f0"]) + K.tufts(g.at, 0, 400, 18, "#5f8a54", 6)
      + K.butterfly(150, 150, "#f6b26b") + K.butterfly(250, 140, "#9fc0f0");
  },
  zacchaeus: K => {
    K.light = [80, 50];
    const g = K.ridge(196, 4, 80);
    return K.sky("day") + K.sun(80, 50, 12) + K.cloud(300, 36, 54, 0.7, "#fff6e8")
      + `<g>${[[20, 160, 34, 30], [56, 160, 26, 40], [330, 162, 34, 34], [366, 160, 30, 44]].map(([x, y, w, h]) => `<rect x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" fill="#e6cfa6"/><rect x="${x - w / 2 - 1}" y="${y - h - 3}" width="${w + 2}" height="4" fill="#d6bb8e"/><rect x="${x - 3}" y="${y - h + 8}" width="6" height="7" rx="3" fill="#9a7a5a"/>`).join("")}</g>`
      + K.mist(160, 12, "#fff2dc", 0.5)
      + K.land(g.pts, K.fill("#ddc596", "#c6ab7c"), 1, "#fff4d8").svg
      + `<path d="M192 ${f1(g.at(192) + 3)}C196 170 198 146 200 128C190 116 176 112 162 114L163 108C178 105 192 108 203 117C208 104 222 96 242 98L242 104C226 104 214 112 209 124C211 146 214 170 222 ${f1(g.at(222) + 3)}Z" fill="${K.fill("#8a684e", "#6e4e3a")}"/><path d="M204 190C204 170 205 150 205 130" stroke="#a8866a" stroke-width="1.2" fill="none" opacity=".5"/><path d="M188 ${f1(g.at(188) + 3)}q6 -6 6 -12M226 ${f1(g.at(226) + 3)}q-6 -6 -6 -12" stroke="#6e4e3a" stroke-width="3" stroke-linecap="round" fill="none"/>`
      + [[208, 80, 30], [176, 92, 22], [242, 90, 24], [190, 64, 20], [228, 64, 22], [160, 108, 14], [258, 108, 14]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${["#7aa362", "#6a9658", "#86ae6a"][x % 3]}"/>`).join("")
      + `<circle cx="196" cy="70" r="34" fill="#fff8d8" opacity=".15"/>`
      + K.person(238, 112, 22, "#8a5a6a", { veil: "#e2b05a", wave: true })
      + [[60, "#8a6a7a"], [84, "#6a7a8a"], [106, "#9a7a5a"], [290, "#7a8a6a"], [312, "#a07a7a"], [336, "#6a6a8a"]].map(([x, c]) => K.person(x, g.at(x) + 2, 36, c, { veil: "#e8d6b8" })).join("")
      + K.glow(150, g.at(150) - 26, 50, "#fff2c8", 0.6, "breathe")
      + K.person(150, g.at(150) + 2, 48, "", { light: true, wave: true, bare: true });
  },
  lazarus: K => {
    K.light = [250, 140];
    const g = K.ridge(198, 5, 80);
    return K.sky("gold") + K.cloud(80, 36, 50, 0.6, "#fff4e2")
      + `<path d="M150 198C150 120 190 70 260 64S380 90 420 120V198Z" fill="${K.fill("#c9a888", "#a8866a")}"/><path d="M190 90q30 -16 70 -20M330 84q30 10 60 30" fill="none" stroke="#fff0d0" stroke-width="1.4" opacity=".4"/>`
      + K.glow(256, 150, 90, "#fff2c8", 0.8, "breathe")
      + `<path d="M226 198V150Q226 120 256 120Q286 120 286 150V198Z" fill="${K.fill("#fff6dc", "#ffe6b0")}"/>`
      + K.rays(256, 150, [-160, -140, -40, -20, 160, 180], 150, "#fff3d2", 0.3)
      + `<circle cx="318" cy="174" r="26" fill="${K.fill("#b49478", "#8e7058")}"/><path d="M300 164q10 -10 26 -6" stroke="#e8d2b0" stroke-width="1.2" fill="none" opacity=".5"/>`
      + K.person(256, 198, 46, "#fbf6ec", { bare: true }) + `<path d="M246 162l20 6M244 174l24 6M245 186l22 6" stroke="#d8cbb4" stroke-width="1" opacity=".8"/>`
      + K.land(g.pts.map(([x, y]) => [x, y + 4]), K.fill("#b8c084", "#98a46e"), 1, "#fff2c8").svg
      + K.glow(130, g.at(130) - 24, 50, "#fff2c8", 0.6, "breathe")
      + K.person(130, g.at(130) + 4, 50, "", { light: true, wave: true, bare: true })
      + K.person(84, g.at(84) + 4, 38, "#8a6a7a", { veil: "#d7b8c0", up: true }) + K.person(62, g.at(62) + 4, 36, "#6a7a8a", { veil: "#c8d0dc" }) + K.person(40, g.at(40) + 4, 34, "#7a6a58", { veil: "#d8c4a8" })
      + K.flowers(g.at, 10, 200, 14, ["#ffffff", "#fff0a8"]) + K.tufts(g.at, 0, 220, 12, "#6a8a54", 5);
  },
  "palm-sunday": K => {
    K.light = [330, 50];
    const g = K.ridge(196, 5, 80);
    let cloaks = ""; for (let i = 0; i < 8; i++) { const x = 60 + i * 34 + K.rnd(-6, 6); cloaks += `<ellipse cx="${f1(x)}" cy="${f1(g.at(x) + 6)}" rx="12" ry="3.4" fill="${["#d97a62", "#7ea7c9", "#e9c46a", "#9d88c4", "#93bd7e"][i % 5]}" opacity=".85"/>`; }
    const frond = (x, y) => `<path d="M${x} ${y}q4 -10 2 -22M${x + 2} ${y - 20}q-6 2 -8 6M${x + 2} ${y - 16}q-7 1 -9 5M${x + 2} ${y - 20}q6 0 8 4M${x + 2} ${y - 15}q7 0 9 4M${x + 1} ${y - 11}q-6 1 -8 5M${x + 1} ${y - 11}q6 0 8 4" stroke="#6f9a5a" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;
    return K.sky("day") + K.sun(330, 50, 12) + K.cloud(120, 36, 50, 0.7, "#fff6e8")
      + `<path d="M230 150V96h30v-8h10v8h40v-12h12v12h40v54z" fill="${K.fill("#efdcb4", "#dcc398")}"/><path d="M296 150v-26q0 -14 14 -14t14 14v26z" fill="#a8865e"/><path d="M240 110h150" stroke="#c9a676" stroke-width=".8" opacity=".5"/>`
      + K.palm(206, 152, 0.8, "#8a6a4f", "#78a05a") + K.palm(30, 160, 0.9, "#8a6a4f", "#78a05a", -1)
      + K.mist(152, 12, "#fff2dc", 0.5)
      + K.land(g.pts, K.fill("#dcc896", "#c6ae7e"), 1, "#fff4d8").svg + cloaks
      + K.glow(196, g.at(196) - 30, 56, "#fff2c8", 0.6, "breathe")
      + K.donkey(196, g.at(196) + 2, 1.25, "#8a7a8a")
      + K.person(200, g.at(196) - 18, 32, "", { light: true, bare: true, wave: true })
      + [[96, "#8a6a7a", 1], [124, "#6a7a8a", 0], [262, "#9a7a5a", 1], [290, "#7a8a6a", 0], [318, "#a07a7a", 1]].map(([x, c, k]) => K.person(x, g.at(x) + 2, 38, c, { veil: "#e8d6b8", wave: true }) + frond(x + 9, g.at(x) - 26)).join("")
      + K.person(144, g.at(144) + 2, 22, "#e8826a", { child: true, up: true }) + frond(150, g.at(144) - 16)
      + K.tufts(g.at, 0, 400, 10, "#8a9a5a", 5);
  },
  cross: K => {
    K.light = [200, 120];
    const g = K.ridge(196, 6, 80);
    return K.sky("dusk") + K.glow(200, 130, 160, "#ffd08a", 0.55, "breathe")
      + K.cloud(80, 40, 60, 0.55, "#f6cbb0") + K.cloud(320, 30, 54, 0.5, "#f6cbb0")
      + K.rays(200, 130, [-170, -150, -130, -110, -90, -70, -50, -30, -10], 260, "#fff0c4", 0.2)
      + K.hill(150, 6, "#b88a98", 0.7, 50).svg + K.mist(156, 12, "#f8cfb2", 0.5)
      + `<path d="M110 200C140 150 170 120 200 116S260 150 290 200Z" fill="${K.fill("#a8906e", "#8a765a")}"/><path d="M150 150q24 -30 50 -34q26 4 50 34" fill="none" stroke="#ffe2b8" stroke-width="1.2" opacity=".5"/>`
      + `<path d="M200 118V40M184 62h32" stroke="#6e4e3a" stroke-width="6" stroke-linecap="round"/><path d="M198 118V40" stroke="#8a6a50" stroke-width="1.4" opacity=".6"/>`
      + K.land(g.pts, K.fill("#a8a47a", "#8a8a64"), 1, "#ffe2b8").svg
      + K.person(150, g.at(150) + 2, 34, "#5d6a9a", { kneel: true, veil: "#9aa6d2" }) + K.person(172, g.at(172) + 2, 40, "#7a6058", { veil: "#c8a890" })
      + K.flowers(g.at, 10, 390, 26, ["#ffffff", "#f6c1cf", "#fff0a8", "#d9b2f0"]) + K.tufts(g.at, 0, 400, 18, "#6a7a4a", 6)
      + K.bird(290, 70, 0.9, "#7a5a6a") + K.dove(320, 92, 1.2);
  },
  risen: K => {
    K.light = [120, 70];
    const g = K.ridge(196, 6, 80);
    return K.sky("dawn") + K.sun(120, 76, 15) + K.rays(120, 76, [-170, -150, -125, -100, -75, -50, -25, -5, 15], 300, "#fff2c8", 0.26)
      + K.cloud(300, 36, 52, 0.7, "#fff1e0")
      + K.hill(140, 6, "#d4a8a4", 0.6, 50).svg + K.mist(148, 12, "#fff0dc", 0.6)
      + `<path d="M200 196C200 120 240 90 300 88S410 110 420 130V196Z" fill="${K.fill("#d2b494", "#b09274")}"/>`
      + `<path d="M266 196V154Q266 128 290 128Q314 128 314 154V196Z" fill="${K.fill("#fff6dc", "#ffe6b0")}"/>` + K.glow(290, 160, 60, "#fff4d0", 0.8, "breathe")
      + `<circle cx="226" cy="176" r="24" fill="${K.fill("#c4a488", "#9e8068")}"/><path d="M210 166q10 -10 24 -6" stroke="#fff0d0" stroke-width="1.2" fill="none" opacity=".5"/>`
      + K.person(228, 152, 26, "", { light: true, bare: true, kneel: true })
      + K.land(g.pts, K.fill("#aac884", "#86a86a"), 1, "#fff2c8").svg
      + K.person(120, g.at(120) + 2, 38, "#8a6a7a", { veil: "#e2c8d0", up: true }) + K.person(96, g.at(96) + 2, 36, "#6a7a8a", { veil: "#c8d6dc" }) + K.person(76, g.at(76) + 2, 34, "#9a7a5a", { veil: "#f0dcc0" })
      + `<path d="M108 ${f1(g.at(108) - 12)}h8l-1 6h-6z" fill="#c9a26a"/>`
      + K.tree(360, g.at(360) + 2, 0.9, "#76a060")
      + K.flowers(g.at, 10, 390, 34, ["#ffffff", "#f6c1cf", "#fff0a8", "#f4a988", "#d9b2f0"]) + K.tufts(g.at, 0, 400, 18, "#5f8a54", 6)
      + K.butterfly(170, 150, "#f6b26b") + K.bird(40, 60, 1, "#7a6a7a") + K.bird(58, 52, 0.8, "#7a6a7a");
  },
  pentecost: K => {
    K.light = [200, 60];
    return `<rect width="400" height="240" fill="${K.fill("#e8c8a2", "#c9a27c")}"/>`
      + [80, 200, 320].map(x => `<path d="M${x - 22} 110V60Q${x - 22} 34 ${x} 34Q${x + 22} 34 ${x + 22} 60V110Z" fill="${K.fill("#bcd8e4", "#f6e6c8")}"/><path d="M${x - 24} 112V60Q${x - 24} 30 ${x} 30Q${x + 24} 30 ${x + 24} 60V112" fill="none" stroke="#a8825e" stroke-width="3"/>`).join("")
      + K.glow(200, 60, 160, "#fff2c8", 0.55, "breathe")
      + `<g class="sway" fill="none" stroke="#fff8ea" stroke-width="1.6" stroke-linecap="round" opacity=".7"><path d="M30 80q40 -30 90 -10t90 -6"/><path d="M190 50q50 -24 100 -4t80 -10"/><path d="M60 130q60 -20 120 0t120 -4"/></g>`
      + `<rect y="190" width="400" height="50" fill="${K.fill("#b48c62", "#9a764e")}"/>`
      + [[70, "#8a6a7a", 1], [110, "#6a7a8a", 0], [150, "#9a7a5a", 1], [196, "#7a8a6a", 0], [240, "#a07a7a", 1], [284, "#6a6a8a", 0], [326, "#8a7a5a", 1]].map(([x, c, k]) => K.person(x, 192, 46, c, { kneel: k === 1, veil: "#efdcc0", up: k === 0 }) + K.flame(x, 192 - (k ? 46 * 0.7 : 46) - 4, 0.45) + K.glow(x, 192 - (k ? 32 : 46) - 10, 14, "#ffd27a", 0.6)).join("");
  },
  jail: K => {
    K.light = [120, 70];
    const note = (x, y, s) => `<g class="bob" fill="#fff3d0"><ellipse cx="${x}" cy="${y}" rx="${2.6 * s}" ry="${2 * s}" transform="rotate(-20 ${x} ${y})"/><path d="M${x + 2.2 * s} ${y - 0.6 * s}v${-10 * s}q${3 * s} ${1 * s} ${5 * s} ${4 * s}" stroke="#fff3d0" stroke-width="${0.9 * s}" fill="none"/></g>`;
    return `<rect width="400" height="240" fill="${K.fill("#5a5068", "#3a3448")}"/>`
      + Array.from({ length: 7 }, (_, j) => Array.from({ length: 9 }, (_, i) => `<rect x="${i * 48 - (j % 2) * 24}" y="${j * 30}" width="46" height="28" rx="4" fill="#64586e" opacity="${(0.25 + ((i * 7 + j * 3) % 5) * 0.06).toFixed(2)}"/>`).join("")).join("")
      + `<rect x="80" y="40" width="80" height="64" rx="6" fill="${K.fill("#1f2350", "#3d3a6e")}"/>` + K.glow(140, 56, 20, "#f7efd9", 0.6) + `<circle cx="140" cy="56" r="6" fill="#f7efd9"/>` + `<g fill="#fffbe9">${[[96, 52], [110, 80], [126, 90], [150, 86]].map(([x, y]) => `<circle class="tw" cx="${x}" cy="${y}" r="1"/>`).join("")}</g>`
      + `<path d="M100 40v64M120 40v64M140 40v64" stroke="#3a3044" stroke-width="3"/><path d="M100 40v64" stroke="#3a3044" stroke-width="3" transform="rotate(10 100 104)" opacity="0"/>`
      + K.rays(120, 70, [40, 55, 70, 85], 200, "#e8e4ff", 0.14)
      + `<path d="M300 190V60h70v130z" fill="${K.fill("#fff2cc", "#ffd99a")}"/><path d="M300 60l-30 10v130l30 -10z" fill="#6a5a50"/><path d="M276 80v100M286 76v108" stroke="#4a3e38" stroke-width="2"/>` + K.glow(336, 130, 90, "#ffd99a", 0.55, "breathe")
      + `<rect y="190" width="400" height="50" fill="${K.fill("#4e4458", "#38303f")}"/>`
      + K.glow(170, 160, 70, "#ffe2b0", 0.4, "breathe")
      + K.person(150, 192, 44, "#6a5a6a", { kneel: true, veil: "#cdb49a", up: true }) + K.person(196, 192, 46, "#5a6a7a", { kneel: true, veil: "#b8c0c8", up: true })
      + `<path d="M130 196q6 4 12 0t12 0M206 196q6 4 12 0t12 0" stroke="#9a92a0" stroke-width="2" fill="none"/><circle cx="232" cy="196" r="3" fill="none" stroke="#9a92a0" stroke-width="1.6"/>`
      + note(176, 120, 1.3) + note(206, 100, 1) + note(230, 126, 1.2) + note(160, 92, 0.9);
  },
  "new-world": K => {
    K.light = [200, 70];
    const g = K.ridge(196, 6, 80);
    return K.sky("gold") + K.glow(200, 70, 170, "#fff0c4", 0.7, "breathe") + K.rays(200, 70, [-170, -145, -120, -95, -70, -45, -20, -5], 300, "#fff4d0", 0.26)
      + K.rainbow(200, 120, 110, 0.35)
      + `<g>${[[150, 40], [172, 58], [200, 70], [228, 58], [250, 40]].map(([x, h]) => `<rect x="${x - 10}" y="${120 - h}" width="20" height="${h}" fill="#fff6dc"/><rect x="${x - 10}" y="${120 - h}" width="20" height="4" fill="#f3d58a"/><rect x="${x - 3}" y="${126 - h}" width="6" height="8" rx="3" fill="#ffe6a0"/>`).join("")}<path d="M130 130V112h140v18z" fill="#fff2d0"/><path d="M190 130v-12q10 -10 20 0v12z" fill="#ffd98a"/></g>`
      + K.hill(130, 6, K.fill("#cbd29a", "#b3c084"), 1, 60, "#fff6d0").svg
      + `<path d="M196 130C190 150 160 170 150 196S170 236 160 244H240C232 236 250 210 240 190S210 150 204 130Z" fill="${K.fill("#c8ecec", "#8cc8d0")}"/>` + K.glints(200, 140, 236, "#ffffff")
      + K.land(g.pts.map(([x, y]) => [x, y]), K.fill("#b4d08a", "#94b874"), 1, "#fff4cc").svg
      + `<path d="M150 244C160 220 170 204 196 196S236 210 248 244Z" fill="${K.fill("#c8ecec", "#8cc8d0")}" opacity=".9"/>`
      + K.tree(110, g.at(110) + 2, 1.6, "#6fa862", "#6e4e3a", "#fff0c0") + K.tree(292, g.at(292) + 2, 1.6, "#6fa862", "#6e4e3a", "#fff0c0")
      + [[96, 140], [116, 132], [124, 148], [280, 138], [298, 130], [306, 146]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#f08a6a"/>`).join("")
      + `<g><ellipse cx="332" cy="${f1(g.at(332) - 6)}" rx="14" ry="6" fill="#e2b46e"/><circle cx="346" cy="${f1(g.at(346) - 10)}" r="7" fill="#c98a4a"/><circle cx="347" cy="${f1(g.at(346) - 9.6)}" r="4.6" fill="#ecc07e"/></g>` + K.sheep(316, g.at(316) + 2, 0.9, "#fffaf0", "#6a5a56")
      + K.person(60, g.at(60) + 2, 22, "#e8826a", { child: true, up: true }) + K.person(78, g.at(78) + 2, 24, "#7ab0d8", { child: true, wave: true }) + K.person(364, g.at(364) + 2, 22, "#a890d8", { child: true, up: true })
      + K.flowers(g.at, 10, 390, 34, ["#ffffff", "#f6c1cf", "#fff0a8", "#f4a988", "#d9b2f0"]) + K.tufts(g.at, 0, 400, 18, "#5f8a54", 6)
      + K.butterfly(150, 150, "#f6b26b") + K.butterfly(260, 160, "#9fc0f0") + K.dove(240, 60, 1.2);
  }
};
// the story's picture as an <svg>, or "" if it has none yet
const SCENE_DONE = new Map();
const sceneSVG = (id, cls) => {
  const key = id + "|" + (cls || "");
  if (!SCENE_DONE.has(key)) SCENE_DONE.set(key, drawScene(id, cls));
  return SCENE_DONE.get(key);
};
function drawScene(id, cls) {
  const draw = SCENES[id]; if (!draw) return "";
  const K = sceneKit(id, [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483646 + 1), body = draw(K) + K.finish(...(K.light || []));
  return `<svg class="scene-art${cls ? " " + cls : ""}" viewBox="0 0 ${SCENE_W} ${SCENE_H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${K.defs()}${body}</svg>`;
}
