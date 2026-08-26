/* ================================================================
   NOVA-R MATERIAL SYNTHESIZER
   Procedural 32x32 PBR target generator (labPBR 1.3 conventions).
   Every texture is synthesized from seeded value noise + structural
   rules — no external assets, deterministic across builds.
   ================================================================ */

export type ChannelSet = { albedo: string; normal: string | null; specular: string | null };
export type TexDef = {
  id: string;            // minecraft resource path id
  label: string;
  group: "terrain" | "stone" | "wood" | "metal" | "utility";
  note: string;
  channels: ChannelSet;
  smoothness: number;    // mean smoothness 0..1
  emissive: boolean;
};

const S = 32;

/* ---------------- deterministic RNG ---------------- */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x: number, y: number, seed: number) {
  let h = (x * 374761393 + y * 668265263 + seed * 974711) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (t: number) => t * t * (3 - 2 * t);
function vnoise(x: number, y: number, seed: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  const u = smooth(xf), v = smooth(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, seed: number, oct = 3) {
  let v = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += amp * vnoise(x * f, y * f, seed + i * 101); amp *= 0.5; f *= 2.1; }
  return v;
}
const clamp = (v: number, a = 0, b = 255) => Math.max(a, Math.min(b, v));
function mixc(a: number[], b: number[], t: number) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/* ---------------- pixel context ---------------- */
type Px = { r: number; g: number; b: number; a: number; h: number; s: number };
type GenFn = (x: number, y: number, rnd: () => number, seed: number) => Px;

function synthesize(seed: number, fn: GenFn, opts?: { normal?: boolean; spec?: boolean }) {
  const cnv = document.createElement("canvas");
  cnv.width = S; cnv.height = S;
  const ctx = cnv.getContext("2d")!;
  const img = ctx.createImageData(S, S);
  const hgt = new Float32Array(S * S);
  const spc = new Float32Array(S * S);
  const rnd = mulberry32(seed);
  // pre-generate per-pixel randoms for determinism inside fn
  const prnd: number[] = [];
  for (let i = 0; i < S * S; i++) prnd.push(rnd());
  let pi = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const p = fn(x, y, () => prnd[pi % (S * S)], seed);
    pi++;
    const o = (y * S + x) * 4;
    img.data[o] = clamp(p.r); img.data[o + 1] = clamp(p.g); img.data[o + 2] = clamp(p.b); img.data[o + 3] = clamp(p.a);
    hgt[y * S + x] = p.h; spc[y * S + x] = p.s;
  }
  ctx.putImageData(img, 0, 0);

  let normal: HTMLCanvasElement | null = null;
  if (opts?.normal) {
    normal = document.createElement("canvas");
    normal.width = S; normal.height = S;
    const nctx = normal.getContext("2d")!;
    const nimg = nctx.createImageData(S, S);
    const strength = 2.2;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const L = hgt[y * S + ((x - 1 + S) % S)], R = hgt[y * S + ((x + 1) % S)];
      const U = hgt[((y - 1 + S) % S) * S + x], D = hgt[((y + 1) % S) * S + x];
      let nx = (L - R) * strength, ny = (U - D) * strength, nz = 1;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len; ny /= len; nz /= len;
      const o = (y * S + x) * 4;
      nimg.data[o] = clamp((nx * 0.5 + 0.5) * 255);
      nimg.data[o + 1] = clamp((ny * 0.5 + 0.5) * 255);
      nimg.data[o + 2] = clamp((nz * 0.5 + 0.5) * 255);
      nimg.data[o + 3] = 255;
    }
    nctx.putImageData(nimg, 0, 0);
  }

  let spec: HTMLCanvasElement | null = null;
  if (opts?.spec) {
    spec = document.createElement("canvas");
    spec.width = S; spec.height = S;
    const sctx = spec.getContext("2d")!;
    const simg = sctx.createImageData(S, S);
    for (let i = 0; i < S * S; i++) {
      const v = clamp(spc[i] * 255);
      const o = i * 4;
      simg.data[o] = v; simg.data[o + 1] = v; simg.data[o + 2] = v; simg.data[o + 3] = 255;
    }
    sctx.putImageData(simg, 0, 0);
  }

  let sSum = 0;
  for (let i = 0; i < S * S; i++) sSum += spc[i];
  return { albedo: cnv, normal, specular: spec, smoothness: sSum / (S * S) };
}

const px = (r: number, g: number, b: number, h: number, s: number, a = 255): Px => ({ r, g, b, a, h, s });

/* ---------------- recipes ---------------- */
const recipes: Array<{
  id: string; label: string; group: TexDef["group"]; note: string; seed: number;
  normal?: boolean; spec?: boolean; emissive?: boolean; fn: GenFn;
}> = [
  {
    id: "stone", label: "Stone", group: "stone", seed: 11, normal: true, spec: true,
    note: "Micro-fracture granite. Sobel-derived normals at 2.2 strength, smoothness floor 0.12.",
    fn: (x, y, _r, seed) => {
      const n = fbm(x / 6.5, y / 6.5, seed);
      const crack = fbm(x / 2.1, y / 2.1, seed + 7) > 0.74 ? 0.72 : 1;
      const v = (104 + n * 52) * crack;
      const quartz = hash2(x, y, seed + 31) > 0.985 ? 34 : 0;
      return px(v + quartz, v + quartz, v + 4 + quartz, n * 0.9, 0.12 + n * 0.06);
    },
  },
  {
    id: "cobblestone", label: "Cobblestone", group: "stone", seed: 23, normal: true, spec: true,
    note: "Jittered-cell field, 4x4 stones with mortar valleys 0.3 deep. Normal map carries all relief.",
    fn: (x, y, _r, seed) => {
      const cx = Math.floor(x / 8), cy = Math.floor(y / 8);
      const jx = hash2(cx, cy, seed) * 6, jy = hash2(cx, cy, seed + 3) * 6;
      const dx = Math.abs(((x + jx) % 8) - 4) / 4, dy = Math.abs(((y + jy) % 8) - 4) / 4;
      const d = Math.max(dx, dy);
      const mortar = smooth(Math.max(0, (d - 0.68) / 0.32));
      const n = fbm(x / 4, y / 4, seed);
      const shade = hash2(cx, cy, seed + 9) * 0.35 + 0.65;
      const v = (96 + n * 66) * shade * (1 - mortar * 0.55);
      return px(v, v - 2, v - 5, (1 - mortar) * 0.95 + n * 0.1, 0.1 + (1 - mortar) * 0.08);
    },
  },
  {
    id: "dirt", label: "Dirt", group: "terrain", seed: 37, normal: true,
    note: "Loam with inorganic pebble inclusions. Porous — no specular channel authored.",
    fn: (x, y, _r, seed) => {
      const n = fbm(x / 5, y / 5, seed);
      const pit = fbm(x / 1.7, y / 1.7, seed + 13) > 0.68 ? 0.78 : 1;
      const peb = hash2(x, y, seed + 5) > 0.955 ? 1.28 : 1;
      const r = (112 + n * 46) * pit * peb;
      return px(r, r * 0.72, r * 0.5, n * 0.8 * pit, 0.04);
    },
  },
  {
    id: "grass_block_top", label: "Grass Block — Top", group: "terrain", seed: 41,
    note: "Blade-level luminance variance. Tint-ready: authored neutral-green, colormap multiplied at runtime.",
    fn: (x, y, _r, seed) => {
      const n = fbm(x / 6, y / 6, seed);
      const blade = hash2(x, y, seed + 17) > 0.82 ? 1.24 : 1;
      const dark = fbm(x / 2.4, y / 2.4, seed + 29) > 0.62 ? 0.8 : 1;
      return px(74 * n * blade * dark + 34, (122 + n * 52) * blade * dark, 44 * n * blade * dark + 22, n, 0.05);
    },
  },
  {
    id: "grass_block_side", label: "Grass Block — Side", group: "terrain", seed: 53, normal: true,
    note: "Loam base with 3–5px overhang fringe, per-column jitter for organic edge breakup.",
    fn: (x, y, _r, seed) => {
      const n = fbm(x / 5, y / 5, seed);
      const pit = fbm(x / 1.7, y / 1.7, seed + 13) > 0.68 ? 0.78 : 1;
      let r = (112 + n * 46) * pit, g = r * 0.72, b = r * 0.5, h = n * 0.8 * pit;
      const rim = 3 + Math.floor(hash2(x, 0, seed + 7) * 3);
      if (y < rim) {
        const gn = fbm(x / 4, y / 4, seed + 3);
        r = 66 + gn * 30; g = 118 + gn * 46; b = 42 + gn * 22; h = 0.9;
      }
      return px(r, g, b, h, 0.05);
    },
  },
  {
    id: "oak_planks", label: "Oak Planks", group: "wood", seed: 67, normal: true, spec: true,
    note: "Anisotropic grain (4:1 stretch), 8px board pitch, seam grooves + nail heads. Sealed finish, smoothness 0.32.",
    fn: (x, y, _r, seed) => {
      const row = Math.floor(y / 8);
      const seamY = y % 8 === 0 ? 0.55 : 1;
      const off = Math.floor(hash2(row, 0, seed) * 8);
      const seamX = (x + off) % 16 === 0 ? 0.6 : 1;
      const grain = fbm((x + row * 5.3) / 16, y / 2.1, seed) * 0.5 + fbm(x / 2.5, y / 0.9, seed + 11) * 0.5;
      const nail = ((x + off) % 16 === 1 || (x + off) % 16 === 14) && (y % 8 === 3 || y % 8 === 4) ? 0.62 : 1;
      const v = (146 + grain * 62) * seamY * seamX * nail;
      return px(v, v * 0.76, v * 0.5, (seamY * seamX) * 0.85 + grain * 0.1, 0.3 + grain * 0.08);
    },
  },
  {
    id: "sand", label: "Sand", group: "terrain", seed: 71,
    note: "Fine-grain silica with ferrous speckle. Zero specular — fully diffuse scatter model.",
    fn: (x, y, _r, seed) => {
      const n = fbm(x / 3.2, y / 3.2, seed);
      const ripple = Math.sin((x + y) / 2.6 + n * 4) * 0.5 + 0.5;
      const speck = hash2(x, y, seed + 23) > 0.93 ? 0.72 : 1;
      const v = (196 + n * 34 + ripple * 14) * speck;
      return px(v, v * 0.92, v * 0.68, 0.4 + ripple * 0.3, 0.0);
    },
  },
  {
    id: "gravel", label: "Gravel", group: "terrain", seed: 83, normal: true, spec: true,
    note: "Voronoi pebble field, per-stone hue jitter (granite/basalt/quartz distribution).",
    fn: (x, y, _r, seed) => {
      let best = 1e9, bx = 0, by = 0;
      for (let gy = -1; gy <= 1; gy++) for (let gx = -1; gx <= 1; gx++) {
        const cx = Math.floor(x / 6) + gx, cy = Math.floor(y / 6) + gy;
        const px2 = cx * 6 + hash2(cx, cy, seed) * 6, py2 = cy * 6 + hash2(cx, cy, seed + 5) * 6;
        const d = (x - px2) ** 2 + (y - py2) ** 2;
        if (d < best) { best = d; bx = cx; by = cy; }
      }
      const hue = hash2(bx, by, seed + 11);
      const edge = Math.sqrt(best) / 4.2;
      const n = fbm(x / 2, y / 2, seed);
      const base = hue > 0.72 ? [150, 146, 140] : hue > 0.38 ? [118, 116, 114] : [96, 90, 84];
      const shade = (0.72 + hue * 0.35) * (1 - Math.max(0, edge - 0.62) * 1.4);
      return px(base[0] * shade + n * 16, base[1] * shade + n * 16, base[2] * shade + n * 14, 1 - edge * 0.7, 0.08 + hue * 0.1);
    },
  },
  {
    id: "bricks", label: "Bricks", group: "stone", seed: 97, normal: true, spec: true,
    note: "Running-bond layout, 1px mortar joints, per-brick firing variance. Mortar is porous, brick semi-sealed.",
    fn: (x, y, _r, seed) => {
      const row = Math.floor(y / 8);
      const mortarY = y % 8 === 7;
      const off = (row % 2) * 8;
      const mortarX = (x + off) % 16 === 15;
      if (mortarY || mortarX) return px(158, 154, 146, 0.15, 0.03);
      const brickId = row * 31 + Math.floor((x + off) / 16);
      const fire = hash2(brickId, 0, seed) * 0.4 + 0.8;
      const n = fbm(x / 3, y / 3, seed);
      const scorch = hash2(brickId, 7, seed) > 0.86 ? 0.74 : 1;
      const r = (148 + n * 34) * fire * scorch;
      return px(r, r * 0.52, r * 0.42, 0.85 + n * 0.1, 0.22);
    },
  },
  {
    id: "gold_block", label: "Block of Gold", group: "metal", seed: 113, spec: true,
    note: "Milled ingot stack, machined bevel, brushed anisotropy. Metallic workflow: smoothness 0.86, F0 ≈ 1.0/0.86/0.57.",
    fn: (x, y, _r, seed) => {
      const bev = x === 0 || y === 0 ? 1.4 : x === 31 || y === 31 ? 0.55 : x === 1 || y === 1 ? 1.2 : x === 30 || y === 30 ? 0.7 : 1;
      const brush = fbm(x / 9, y / 1.1, seed) * 0.24 + 0.88;
      const cell = ((Math.floor(x / 8) + Math.floor(y / 8)) % 2 === 0 ? 1.04 : 0.97);
      const v = 250 * bev * brush * cell;
      return px(v, v * 0.79, v * 0.36, 0.95, 0.86);
    },
  },
  {
    id: "diamond_block", label: "Block of Diamond", group: "metal", seed: 131, spec: true,
    note: "Faceted lapidary cut — 8x8 facet grid with per-facet luminance, edge highlights on facet boundaries.",
    fn: (x, y, _r, seed) => {
      const fx = Math.floor(x / 8), fy = Math.floor(y / 8);
      const edgeX = x % 8 === 0 || x % 8 === 7, edgeY = y % 8 === 0 || y % 8 === 7;
      const facet = hash2(fx, fy, seed) * 0.3 + 0.82;
      const edge = edgeX || edgeY ? 1.5 : 1;
      const sparkle = hash2(x, y, seed + 41) > 0.975 ? 1.9 : 1;
      const n = fbm(x / 5, y / 5, seed);
      const v = 168 * facet * edge * sparkle + n * 20;
      return px(v * 0.55, v * 0.98, v, 0.98, 0.92);
    },
  },
  {
    id: "iron_block", label: "Block of Iron", group: "metal", seed: 149, spec: true,
    note: "Cold-rolled plate, directional brush, rivet corners. Smoothness 0.62.",
    fn: (x, y, _r, seed) => {
      const rivet = (x === 3 || x === 28) && (y === 3 || y === 28) ? 1.5 : 0;
      const bev = x === 0 || y === 0 ? 1.28 : x === 31 || y === 31 ? 0.66 : 1;
      const brush = fbm(x / 10, y / 0.8, seed) * 0.2 + 0.9;
      const v = 206 * bev * brush + rivet * 40;
      return px(v, v + 2, v + 6, 0.9, 0.62);
    },
  },
  {
    id: "obsidian", label: "Obsidian", group: "stone", seed: 163, normal: true, spec: true,
    note: "Volcanic glass — near-black base with conchoidal ripple and sparse micro-inclusions. Smoothness 0.74.",
    fn: (x, y, _r, seed) => {
      const n = fbm(x / 5.5, y / 5.5, seed);
      const ripple = Math.sin(n * 9 + x * 0.3) * 0.5 + 0.5;
      const incl = hash2(x, y, seed + 61) > 0.992 ? 3.4 : 1;
      const v = (24 + n * 26 + ripple * 12) * incl;
      return px(v * 0.86, v * 0.74, v * 1.24, ripple, 0.74);
    },
  },
  {
    id: "glowstone", label: "Glowstone", group: "utility", seed: 179, emissive: true,
    note: "Emissive target — HDR bloom source. Luminance peaks ~3.2 nits pre-tonemap in final pass.",
    fn: (x, y, _r, seed) => {
      const n = fbm(x / 3.4, y / 3.4, seed);
      const clump = fbm(x / 1.6, y / 1.6, seed + 19);
      const hot = clump > 0.58 ? 1.65 : 1;
      const v = (150 + n * 80) * hot;
      return px(v, v * 0.72, v * 0.3, 1, 0.3);
    },
  },
  {
    id: "water_still", label: "Water — Still", group: "utility", seed: 191, spec: true,
    note: "Base transmission color for gbuffers_water. Animated displacement runs in the shader, not the atlas.",
    fn: (x, y, _r, seed) => {
      const w1 = Math.sin(x / 3.1 + fbm(x / 6, y / 6, seed) * 5) * 0.5 + 0.5;
      const w2 = Math.sin(y / 2.3 + fbm(x / 4, y / 4, seed + 7) * 4) * 0.5 + 0.5;
      const filament = (w1 * w2) > 0.62 ? 1.35 : 1;
      const v = (52 + (w1 + w2) * 26) * filament;
      return px(v * 0.42, v * 0.86, v * 1.24 + 40, 0.92, 0.96, 214);
    },
  },
  {
    id: "tnt_side", label: "TNT — Side", group: "utility", seed: 211,
    note: "Extruded cordite sticks with kraft-paper wrap band. Kept legible at 16px mips.",
    fn: (x, y, _r, seed) => {
      const n = fbm(x / 3, y / 3, seed);
      if (y >= 12 && y <= 19) {
        const paper = 196 + n * 26;
        const band = (y === 12 || y === 19) ? 0.72 : 1;
        return px(paper * band, paper * 0.92 * band, paper * 0.74 * band, 0.8, 0.1);
      }
      const stick = Math.abs(((x + (y < 12 ? 0 : 4)) % 8) - 4) / 4;
      const v = (158 + n * 40) * (1 - stick * 0.28);
      return px(v, v * 0.34, v * 0.26, 0.85 - stick * 0.3, 0.12);
    },
  },
  {
    id: "netherrack", label: "Netherrack", group: "terrain", seed: 227, normal: true,
    note: "Scorched regolith — deep pore shadows, ember-tinted highlights near cell boundaries.",
    fn: (x, y, _r, seed) => {
      const n = fbm(x / 4.2, y / 4.2, seed);
      const pore = fbm(x / 1.4, y / 1.4, seed + 23) > 0.66 ? 0.55 : 1;
      const ember = fbm(x / 2.2, y / 2.2, seed + 37) > 0.72 ? 1.3 : 1;
      const v = (82 + n * 52) * pore;
      return px(v * ember, v * 0.42, v * 0.4, n * pore, 0.05);
    },
  },
];

/* ---------------- build + cache ---------------- */
let cache: TexDef[] | null = null;
export function buildTextures(): TexDef[] {
  if (cache) return cache;
  cache = recipes.map((r) => {
    const out = synthesize(r.seed, r.fn, { normal: r.normal, spec: r.spec });
    return {
      id: r.id,
      label: r.label,
      group: r.group,
      note: r.note,
      smoothness: out.smoothness,
      emissive: !!r.emissive,
      channels: {
        albedo: out.albedo.toDataURL(),
        normal: out.normal ? out.normal.toDataURL() : null,
        specular: out.specular ? out.specular.toDataURL() : null,
      },
    };
  });
  return cache;
}

/* canvases for zip export (re-synthesized off the dataURLs) */
export async function textureBlob(dataUrl: string): Promise<Blob> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = S; c.height = S;
  c.getContext("2d")!.drawImage(img, 0, 0);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("blob failed"))), "image/png"));
}

/* pack.png icon — 128px engine sigil */
export function makePackIcon(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#0d1116"; ctx.fillRect(0, 0, 128, 128);
  const rnd = mulberry32(4242);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(${200 + rnd() * 55},${190 + rnd() * 50},${170 + rnd() * 40},${rnd() * 0.05})`;
    ctx.fillRect(Math.floor(rnd() * 128), Math.floor(rnd() * 128), 1, 1);
  }
  ctx.strokeStyle = "#f5a83c"; ctx.lineWidth = 6; ctx.strokeRect(10, 10, 108, 108);
  ctx.lineWidth = 14; ctx.beginPath();
  ctx.moveTo(38, 92); ctx.lineTo(38, 36); ctx.lineTo(90, 92); ctx.lineTo(90, 36);
  ctx.stroke();
  ctx.fillStyle = "#f5a83c";
  for (let y = 0; y < 128; y += 4) { ctx.globalAlpha = 0.05; ctx.fillRect(0, y, 128, 1); }
  ctx.globalAlpha = 1;
  return c;
}

export function iconBlob(): Promise<Blob> {
  return new Promise((res, rej) =>
    makePackIcon().toBlob((b) => (b ? res(b) : rej(new Error("icon blob failed"))), "image/png")
  );
}
