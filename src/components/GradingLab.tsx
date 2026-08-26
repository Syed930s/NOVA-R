import { CSSProperties, useState } from "react";
import { Reveal, SectionHeader, Corners } from "./ui";
import { IMG_LIBERTY, IMG_SANTOS, IMG_RAINWIN } from "./Viewport";

type Grade = { exp: number; con: number; sat: number; split: number; grain: number };

const PRESETS: Record<string, Grade> = {
  reference: { exp: 1.0, con: 1.05, sat: 0.92, split: 0.4, grain: 0.45 },
  midnight: { exp: 0.82, con: 1.28, sat: 0.6, split: 0.85, grain: 0.7 },
  heatwave: { exp: 1.12, con: 1.02, sat: 1.18, split: 0.6, grain: 0.3 },
  bleach: { exp: 1.05, con: 1.42, sat: 0.4, split: 0.2, grain: 0.55 },
};

function Slider({
  label, value, min, max, step, onChange, fmt,
}: {
  label: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; fmt: (v: number) => string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="grid grid-cols-[86px_1fr_52px] items-center gap-3">
      <span className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-mute">{label}</span>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ "--fill": `${pct}%` } as CSSProperties}
        aria-label={label}
      />
      <span className="text-right font-mono text-[0.64rem] text-sodium-hot tabular-nums">{fmt(value)}</span>
    </div>
  );
}

function GradeStation({
  title, code, img, alt, initial, accent,
}: {
  title: string; code: string; img: string; alt: string; initial: Grade; accent: "sodium" | "teal";
}) {
  const [g, setG] = useState<Grade>(initial);
  const [preset, setPreset] = useState("reference");

  const set = (k: keyof Grade) => (v: number) => { setG((p) => ({ ...p, [k]: v })); setPreset(""); };
  const applyPreset = (name: string) => { setPreset(name); setG(PRESETS[name]); };

  const filter = `brightness(${g.exp}) contrast(${g.con}) saturate(${g.sat})`;

  return (
    <Reveal as="article" className="group/hoverable hud-frame relative flex flex-col">
      <Corners />
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <span className="mono-label">{code}</span>
        <span className={`font-mono text-[0.6rem] uppercase tracking-[0.16em] ${accent === "sodium" ? "text-sodium-hot" : "text-teal-g"}`}>
          {title}
        </span>
      </div>

      {/* graded frame */}
      <div className="letterbox relative aspect-[16/9] overflow-hidden">
        <img src={img} alt={alt} className="absolute inset-0 h-full w-full object-cover transition-[filter] duration-200" style={{ filter }} />
        {/* split-tone: teal into shadows */}
        <div className="absolute inset-0 bg-[#0e3d42] transition-opacity duration-200" style={{ opacity: g.split * 0.28, mixBlendMode: "color" }} />
        {/* sodium into highlights */}
        <div className="absolute inset-0 bg-[#f5a83c] transition-opacity duration-200" style={{ opacity: g.split * 0.16, mixBlendMode: "overlay" }} />
        {/* grain */}
        <div
          className="noise-veil !absolute z-[6]"
          style={{ opacity: g.grain * 0.22, animation: "none" }}
        />
        <div className="absolute bottom-[8%] right-3 z-[7] font-mono text-[0.56rem] uppercase tracking-[0.16em] text-bone/80">
          EV {(Math.log2(g.exp)).toFixed(2)} · {preset || "custom"}
        </div>
      </div>

      {/* controls */}
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap gap-1.5">
          {Object.keys(PRESETS).map((p) => (
            <button key={p} className={`chip ${preset === p ? "active" : ""}`} onClick={() => applyPreset(p)}>
              {p === "reference" ? "Reference" : p === "midnight" ? "Midnight run" : p === "heatwave" ? "Heatwave" : "Bleach bypass"}
            </button>
          ))}
        </div>
        <Slider label="Exposure" value={g.exp} min={0.7} max={1.4} step={0.01} onChange={set("exp")} fmt={(v) => `${v.toFixed(2)}×`} />
        <Slider label="Contrast" value={g.con} min={0.8} max={1.5} step={0.01} onChange={set("con")} fmt={(v) => v.toFixed(2)} />
        <Slider label="Saturation" value={g.sat} min={0} max={1.4} step={0.01} onChange={set("sat")} fmt={(v) => v.toFixed(2)} />
        <Slider label="Teal/Sodium" value={g.split} min={0} max={1} step={0.01} onChange={set("split")} fmt={(v) => `${Math.round(v * 100)}%`} />
        <Slider label="Grain" value={g.grain} min={0} max={1} step={0.01} onChange={set("grain")} fmt={(v) => `${Math.round(v * 100)}%`} />
      </div>
    </Reveal>
  );
}

export default function GradingLab() {
  return (
    <section id="grade" className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <SectionHeader
        index="03"
        code="ATMOS.GRADE"
        title="Atmospheric grade stations"
        lede="Two reference looks, one pipeline. The sliders mirror the uniforms shipped in final.fsh — what you dial here is what NOVA_PROFILE evaluates per fragment in-game."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <GradeStation
          title="Profile 0 — Liberty Rain"
          code="station A / night"
          img={IMG_LIBERTY}
          alt="Graded voxel city street at rainy night"
          initial={PRESETS.midnight}
          accent="teal"
        />
        <GradeStation
          title="Profile 1 — Santos Sun"
          code="station B / golden hour"
          img={IMG_SANTOS}
          alt="Graded voxel highway at sunset"
          initial={PRESETS.heatwave}
          accent="sodium"
        />
      </div>

      {/* visual expectations */}
      <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_400px]">
        <Reveal>
          <div className="grid gap-px overflow-hidden border border-line bg-line-soft sm:grid-cols-2">
            {[
              ["23:00 — RAIN", "Sodium pools stretch into mirror streaks on wet asphalt. Brick facades darken 14% as porous maps re-seal. Fog banks roll through the avenue at 0.6 density, god rays breaking wherever a rooftop gap catches the streetlamp cone."],
              ["06:15 — DAWN", "Crepuscular shafts rake across the valley from the −25° sun path. Dew smoothness lifts grass specular to 0.4 for the first in-game hour. Sky scattering walks from 4800K to 6500K without a single banded step."],
              ["17:40 — GOLDEN HOUR", "Long shadows stretch 6× object height. The Santos split pushes shadows teal-0.02 and highlights amber-1.08. Diamond block facets strobe as the GGX lobe sweeps past the camera — pure F0 0.92 response."],
              ["UNDERGROUND", "Glowstone reads as a 3.2-nit HDR source: bloom bleeds softly, cave fog pools in low geometry, and ore normals catch torchlight with per-pixel parallax. Darkness stays dark — ACES toe does the work, not a black clamp."],
            ].map(([t, d], i) => (
              <div key={t} className="group bg-asphalt-900 p-5 transition-colors duration-300 hover:bg-asphalt-850">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-sm font-bold uppercase tracking-[0.18em] text-sodium-hot">{t}</span>
                  <span className="font-mono text-[0.58rem] text-mute">0{i + 1}</span>
                </div>
                <p className="text-xs leading-relaxed text-bone-dim">{d}</p>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal delay={120} as="figure" className="group/hoverable hud-frame relative overflow-hidden">
          <Corners />
          <img src={IMG_RAINWIN} alt="Rain-streaked window looking onto a night city" className="h-full min-h-[280px] w-full object-cover transition-transform duration-700 group-hover/hoverable:scale-[1.04]" />
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-asphalt-950/95 via-asphalt-950/60 to-transparent p-4 pt-12">
            <p className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-bone">Field report — interior wet-glass pass</p>
            <p className="mt-1 text-xs leading-relaxed text-bone-dim">
              Droplet field is a high-frequency normal layer over the windowpane; city lights defocus through it at
              40mm-equivalent CoC. This is the look players screenshot.
            </p>
          </figcaption>
        </Reveal>
      </div>
    </section>
  );
}
