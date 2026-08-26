import { useMemo, useState } from "react";
import { Reveal, SectionHeader, Tag } from "./ui";
import { PASS_SNIPPETS } from "../lib/shaders";
import { useInView, useTypedLines } from "../hooks";

type Pass = {
  id: string;
  num: string;
  name: string;
  file: string;
  cost: number;       // ms at 1080p mid tier
  max: number;        // scale for bar
  tiers: { low: boolean; mid: boolean; high: boolean };
  desc: string;
  snippet: string;
};

const PASSES: Pass[] = [
  {
    id: "terrain", num: "P-01", name: "Terrain Material Resolve", file: "gbuffers_terrain.fsh", cost: 1.9, max: 8,
    tiers: { low: true, mid: true, high: true },
    desc: "MRT geometry pass. Albedo, reconstructed tangent-space normal and smoothness are written to three color attachments. Rain wetness re-seals porous surfaces in real time — stone darkens 14%, smoothness floors at 0.82 on up-facing planes.",
    snippet: PASS_SNIPPETS.terrain,
  },
  {
    id: "water", num: "P-02", name: "Hydro Surface", file: "gbuffers_water.fsh", cost: 1.4, max: 8,
    tiers: { low: true, mid: true, high: true },
    desc: "Dual-octave displacement normals drive a Schlick fresnel term (F0 0.02). Depth absorption tints toward abyssal teal, a 180-exponent GGX lobe carries the sun glint, and two procedural caustic fields stack on shallow floors.",
    snippet: PASS_SNIPPETS.water,
  },
  {
    id: "shadow", num: "P-03", name: "Shadow Depth Atlas", file: "shadow.fsh", cost: 0.8, max: 8,
    tiers: { low: true, mid: true, high: true },
    desc: "2048\u00B2 depth pass at 110m range with a \u221225\u00B0 sun path rotation for long cinematic rakes. Foliage alpha-tested at 0.45 so leaf canopies throw believable broken penumbra instead of solid slabs.",
    snippet: PASS_SNIPPETS.shadow,
  },
  {
    id: "volumetrics", num: "P-04", name: "Volumetric Atmosphere", file: "composite.fsh", cost: 3.1, max: 8,
    tiers: { low: false, mid: true, high: true },
    desc: "28-step ray-march per pixel through an fbm density field with valley pooling and wind advection. Each sample is shadow-queried (2-tap PCF) so god rays break correctly through architecture. Dithered per-frame for temporal stability.",
    snippet: PASS_SNIPPETS.volumetrics,
  },
  {
    id: "grade", num: "P-05", name: "ACES Grade + Film Response", file: "final.fsh", cost: 1.1, max: 8,
    tiers: { low: true, mid: true, high: true },
    desc: "Narkowicz ACES fit after a lift/gamma/gain profile stage. Profile 0 is the Liberty treatment — teal shadows, sodium midtones, 26% bleach bypass. Then radial 3-tap chromatic aberration, luminance-weighted 35mm grain, and vignette.",
    snippet: PASS_SNIPPETS.grade,
  },
];

function PassCard({ pass, i }: { pass: Pass; i: number }) {
  return (
    <Reveal delay={i * 70} as="article" className="group/hoverable hud-frame relative p-5 transition-colors duration-300 hover:border-sodium/50 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-xs font-semibold text-sodium">{pass.num}</span>
          <h3 className="font-display text-lg font-bold uppercase tracking-wide text-bone sm:text-xl">{pass.name}</h3>
        </div>
        <span className="font-mono text-[0.62rem] text-mute">{pass.file}</span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-bone-dim">{pass.desc}</p>

      {/* cost bar */}
      <div className="mt-4 flex items-center gap-3">
        <div className="h-[5px] flex-1 bg-asphalt-800">
          <div
            className="bar-grow h-full bg-gradient-to-r from-teal-g to-sodium"
            style={{ width: `${(pass.cost / pass.max) * 100}%`, "--rv-delay": `${200 + i * 80}ms` } as React.CSSProperties}
          />
        </div>
        <span className="font-mono text-xs text-sodium-hot tabular-nums">{pass.cost.toFixed(1)} ms</span>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <span className="mono-label !text-[0.55rem]">tiers</span>
        {pass.tiers.low && <Tag tone="teal">low</Tag>}
        {pass.tiers.mid && <Tag tone="sodium">mid</Tag>}
        {pass.tiers.high && <Tag>enthusiast</Tag>}
      </div>

      <pre className="codeblock mt-4">{pass.snippet}</pre>
    </Reveal>
  );
}

/* ---------------- compile console ---------------- */
const mkCompileLog = (jitter: number) => [
  "[SYS] recompiling 14 programs — optimization level O2",
  "[GLSL] gbuffers_basic ......... 0.4 ms",
  `[GLSL] gbuffers_terrain ....... ${(2.6 + jitter).toFixed(1)} ms`,
  `[GLSL] gbuffers_water ......... ${(2.4 + jitter * 0.7).toFixed(1)} ms`,
  `[GLSL] gbuffers_entities ...... ${(1.1 + jitter * 0.3).toFixed(1)} ms`,
  "[GLSL] shadow ................. 0.6 ms",
  `[GLSL] composite (volu) ....... ${(5.8 + jitter * 1.9).toFixed(1)} ms`,
  `[GLSL] final (grade) .......... ${(1.8 + jitter * 0.5).toFixed(1)} ms`,
  "[MEM ] shadow atlas 2048\u00B2 ..... 16.8 MB VRAM",
  "[MEM ] MRT 3\u00D7RGBA16F .......... 49.8 MB VRAM",
  "[PERF] estimated frame ........ 8.3 ms @ 1080p (mid tier)",
  "[WARN] NOVA_RAY_STEPS=64 needs 10+ GB VRAM headroom",
  "[OK  ] pipeline linked — 0 errors, 0 warnings",
];

function CompileConsole() {
  const { ref, inView } = useInView<HTMLDivElement>(0.3);
  const [replay, setReplay] = useState(0);
  const [jitter, setJitter] = useState(0.5);
  const lines = useMemo(() => mkCompileLog(jitter), [jitter]);
  const typed = useTypedLines(lines, inView || replay > 0, 150, replay);

  const colorOf = (l: string) =>
    l.startsWith("[OK") ? "text-teal-g" : l.startsWith("[WARN") ? "text-danger" : l.startsWith("[PERF") || l.startsWith("[MEM") ? "text-sodium-hot" : "text-bone-dim";

  return (
    <div ref={ref} className="hud-frame group/hoverable relative overflow-hidden">
      <div className="flex items-center justify-between border-b border-line bg-asphalt-900 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-danger/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-sodium/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-teal-g/80" />
          <span className="mono-label ml-3">nova-r://compiler — live log</span>
        </div>
        <button
          onClick={() => { setJitter(Math.random() * 1.6); setReplay((r) => r + 1); }}
          className="chip active"
          aria-label="Recompile pipeline"
        >
          Recompile
        </button>
      </div>
      <div className="h-64 overflow-hidden bg-[#0a0e13] p-4 font-mono text-[0.68rem] leading-[1.75]">
        {lines.slice(0, typed).map((l, i) => (
          <div key={`${replay}-${i}`} className={colorOf(l)}>{l}</div>
        ))}
        <span className="inline-block h-3 w-[7px] animate-blink bg-teal-g align-middle" />
      </div>
    </div>
  );
}

export default function Pipeline() {
  return (
    <section id="pipeline" className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <SectionHeader
        index="01"
        code="SYS.PIPELINE"
        title="The render pipeline"
        lede="Five stages own the frame. Each is a real, shipped program from the archive — the snippets below are extracted verbatim from the .fsh sources."
      />
      <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
        {/* sticky rail */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Reveal>
            <div className="hud-frame group/hoverable relative p-5">
              <div className="tick-rail absolute bottom-4 left-5 top-4 w-px" aria-hidden="true" />
              <div className="pl-6">
                <p className="text-sm leading-relaxed text-bone-dim">
                  The frame is a contract: geometry writes{" "}
                  <span className="font-mono text-xs text-teal-g">albedo / normal / smoothness</span> once, and every
                  downstream pass reads that truth. No per-pass re-lighting, no fake ambient hacks — the shadow atlas
                  and the volumetric integrator both consume the same MRT data the terrain pass authored.
                </p>
                <p className="mt-4 text-sm leading-relaxed text-bone-dim">
                  Total budget on a mid-tier GPU:{" "}
                  <span className="font-display font-bold text-sodium-hot">8.3 ms</span> of a 16.6 ms frame. That leaves
                  headroom for the game itself, which is the whole point of engine discipline.
                </p>
              </div>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="mt-6 border border-line-soft bg-asphalt-900/60 p-5">
              <div className="mono-label mb-3">frame budget — 1080p / mid tier</div>
              {[
                ["geometry + gbuffer", 2.6, "#4fd1c0"],
                ["shadow depth", 0.8, "#4fd1c0"],
                ["volumetrics", 3.1, "#f5a83c"],
                ["grade + film", 1.1, "#f5a83c"],
                ["engine (MC itself)", 4.1, "#7d8894"],
              ].map(([label, ms, color]) => (
                <div key={label as string} className="mb-2.5">
                  <div className="flex justify-between font-mono text-[0.62rem] text-bone-dim">
                    <span>{label}</span>
                    <span className="tabular-nums">{(ms as number).toFixed(1)} ms</span>
                  </div>
                  <div className="mt-1 h-[4px] bg-asphalt-800">
                    <div className="bar-grow h-full" style={{ width: `${((ms as number) / 16.6) * 100}%`, background: color } as React.CSSProperties} />
                  </div>
                </div>
              ))}
              <div className="mt-3 flex justify-between border-t border-line-soft pt-2 font-mono text-[0.62rem] text-sodium-hot">
                <span>total</span><span>11.7 / 16.6 ms</span>
              </div>
            </div>
          </Reveal>
        </div>

        {/* pass cards */}
        <div className="space-y-5">
          {PASSES.map((p, i) => (
            <PassCard key={p.id} pass={p} i={i} />
          ))}
          <CompileConsole />
        </div>
      </div>
    </section>
  );
}
