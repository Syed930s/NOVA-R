import { useEffect, useRef, useState } from "react";
import { useScramble, useTypedLines, useInView, useTelemetry, useDragValue, usePrefersReducedMotion } from "../hooks";
import { Corners, Stat } from "./ui";

export const IMG_LIBERTY = "https://image.qwenlm.ai/generated-images/71959674-9bc8-43f9-895c-b96dc6f5ce0c/_result.png";
export const IMG_SANTOS = "https://image.qwenlm.ai/generated-images/c6e70096-1d8b-47ec-8ea7-418d2757af1f/_result.png";
export const IMG_MATERIALS = "https://image.qwenlm.ai/generated-images/040c70fd-6982-4cde-a058-ea4324db2003/_result.png";
export const IMG_RAINWIN = "https://image.qwenlm.ai/generated-images/03865617-152d-49c6-b44d-4cfbb65bf6d7/_result.png";

const BOOT_LINES = [
  "> NOVA-R SHADER ENGINE v4.2.1 — cold boot",
  "> GL context 4.6 CORE ................. OK",
  "> linking 14 programs ................. 41.3 ms",
  "> compiling gbuffers_terrain .......... 3.1 ms",
  "> compiling gbuffers_water ............ 2.8 ms",
  "> compiling composite (volumetrics) ... 6.9 ms",
  "> compiling final (ACES grade) ........ 2.2 ms",
  "> PBR atlas: 17 targets / 38 maps ..... LOADED",
  "> shadow map 2048\u00B2 allocated .......... OK",
  "> pipeline linked — 0 errors, 0 warnings",
  "> RENDER READY. PROFILE: LIBERTY RAIN",
];

function CompareFrame() {
  const { value, setValue, trackRef, start } = useDragValue(0.56);
  const [interacted, setInteracted] = useState(false);
  const reduced = usePrefersReducedMotion();
  const raf = useRef(0);

  useEffect(() => {
    if (reduced || interacted) return;
    const t0 = performance.now();
    const loop = (t: number) => {
      const p = (t - t0) / 1000;
      setValue(0.5 + Math.sin(p * 0.55) * 0.26);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [interacted, reduced, setValue]);

  const pos = `${(value * 100).toFixed(2)}%`;

  return (
    <div
      ref={trackRef}
      className="group/hoverable hud-frame relative aspect-[16/10] w-full cursor-ew-resize touch-none select-none overflow-hidden"
      onPointerDown={(e) => { setInteracted(true); start(e); }}
    >
      <Corners />
      {/* AFTER — NOVA-R */}
      <img src={IMG_LIBERTY} alt="NOVA-R render of a voxel city street" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      {/* BEFORE — vanilla, same frame pixelated via CSS downscale */}
      <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 calc(100% - ${pos}) 0 0)` }}>
        <div className="absolute inset-0 overflow-hidden" style={{ width: "8%", height: "8%", transform: "scale(12.5)", transformOrigin: "top left" }}>
          <img
            src={IMG_LIBERTY}
            alt="Vanilla Minecraft look"
            className="pixelate h-full w-full object-cover"
            style={{ filter: "saturate(0.62) contrast(0.92) brightness(1.04)" }}
            draggable={false}
          />
        </div>
      </div>
      {/* divider */}
      <div className="absolute inset-y-0 z-10" style={{ left: pos }}>
        <div className="absolute inset-y-0 -ml-px w-0.5 bg-sodium shadow-[0_0_14px_rgba(245,168,60,0.8)]" />
        <div className="absolute top-1/2 -ml-[13px] flex h-[26px] w-[26px] -translate-y-1/2 items-center justify-center border border-sodium bg-asphalt-950/90">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M4 2 1 6l3 4M8 2l3 4-3 4" stroke="#f5a83c" strokeWidth="1.4" />
          </svg>
        </div>
      </div>
      {/* labels */}
      <div className="absolute left-3 top-3 z-10 border border-line bg-asphalt-950/80 px-2 py-1 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-bone-dim">
        Vanilla — flat lighting
      </div>
      <div className="absolute right-3 top-3 z-10 border border-sodium/60 bg-asphalt-950/85 px-2 py-1 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-sodium-hot">
        NOVA-R 4.2.1
      </div>
      <div className="absolute bottom-3 left-3 z-10 hidden font-mono text-[0.6rem] uppercase tracking-[0.16em] text-bone-dim/90 sm:block">
        drag the amber rail — same scene, two pipelines
      </div>
    </div>
  );
}

export default function Viewport() {
  const { ref: bootRef, inView } = useInView<HTMLDivElement>(0.2);
  const typed = useTypedLines(BOOT_LINES, inView, 210);
  const title = useScramble("NOVA-R", inView, 60);
  const t = useTelemetry();
  const { ref: statRef, inView: statsIn } = useInView<HTMLDivElement>(0.4);

  return (
    <section id="viewport" className="relative mx-auto max-w-7xl px-4 pb-16 pt-28 sm:px-6 lg:pt-32">
      <div className="grid gap-10 lg:grid-cols-[430px_1fr] lg:gap-12">
        {/* ---- engine console column ---- */}
        <div ref={bootRef} className="flex flex-col justify-center">
          <div className="mono-label mb-5 flex items-center gap-3">
            <span className="inline-block h-2 w-2 animate-pulse-dot bg-teal-g" />
            Minecraft Java — shader + resource engine
          </div>

          {/* boot log */}
          <div className="hud-frame group/hoverable mb-6 p-4">
            <Corners />
            <div className="mb-3 flex items-center justify-between border-b border-line-soft pb-2">
              <span className="mono-label">boot.log — cold start</span>
              <span className="font-mono text-[0.6rem] text-teal-g">TTY0</span>
            </div>
            <div className="min-h-[188px] font-mono text-[0.66rem] leading-[1.7] text-bone-dim">
              {BOOT_LINES.slice(0, typed).map((l, i) => (
                <div key={i} className={i === BOOT_LINES.length - 1 && typed >= BOOT_LINES.length ? "text-sodium-hot" : undefined}>
                  {l}
                </div>
              ))}
              <span className="inline-block h-3 w-[7px] animate-blink bg-sodium align-middle" />
            </div>
          </div>

          <h1 className="font-display text-6xl font-bold uppercase leading-[0.95] tracking-tight text-bone sm:text-7xl">
            {title || "\u00A0"}
            <span className="text-sodium">.</span>
          </h1>
          <p className="mt-3 font-mono text-[0.68rem] uppercase tracking-[0.24em] text-sodium">
            GTA-grade realism pipeline — build {`4.2.1`}
          </p>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-bone-dim">
            Fourteen linked GLSL programs and a 38-map PBR material library, engineered to pull Minecraft Java out of
            flat-light land and into rain-slicked, sodium-lit, ACES-graded territory. Volumetric atmosphere, honest
            penumbra, wet-surface response, 35&nbsp;mm grain. No stubs. No placeholders. It ships as real archives.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#build" className="btn-primary">Build the .zip</a>
            <a href="#pipeline" className="btn-ghost">Inspect pipeline</a>
          </div>

          <div ref={statRef} className="mt-9 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            <Stat value={14} suffix="" label="GLSL programs" active={statsIn} />
            <Stat value={38} suffix="" label="PBR map targets" active={statsIn} />
            <Stat value={28} suffix="" label="ray-march steps" active={statsIn} />
            <Stat value={0} suffix="" label="stubs shipped" active={statsIn} />
          </div>
        </div>

        {/* ---- capture frame column ---- */}
        <div className="flex flex-col justify-center">
          <div className="mb-3 flex items-center justify-between">
            <span className="mono-label">capture_07 — liberty district — 23:41 — rain 0.80</span>
            <span className="hidden font-mono text-[0.6rem] uppercase tracking-[0.16em] text-sodium sm:block">profile 0 / liberty rain</span>
          </div>
          <CompareFrame />
          {/* telemetry strip */}
          <div className="hud-frame mt-3 grid grid-cols-2 gap-px overflow-hidden bg-line-soft p-px sm:grid-cols-5">
            {[
              ["frame", `${t.ms.toFixed(1)} ms`],
              ["gpu load", `${t.gpu}%`],
              ["core temp", `${t.temp}\u00B0C`],
              ["shadow map", "2048\u00B2"],
              ["volumetrics", "28-step"],
            ].map(([k, v]) => (
              <div key={k} className="bg-asphalt-900 px-3 py-2.5">
                <div className="mono-label !text-[0.55rem]">{k}</div>
                <div className="mt-0.5 font-mono text-sm font-medium text-sodium-hot tabular-nums">{v}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ---- ticker ---- */}
      <div className="relative mt-14 overflow-hidden border-y border-line py-3" aria-hidden="true">
        <div className="flex w-max animate-marquee gap-0 whitespace-nowrap">
          {[0, 1].map((rep) => (
            <div key={rep} className="flex items-center">
              {[
                "RAY-MARCHED VOLUMETRICS",
                "ACES TONE-MAPPING",
                "labPBR 1.3 MATERIALS",
                "SOFT PENUMBRA SHADOWS",
                "MULTI-LAYER CAUSTICS",
                "ATMOSPHERIC SCATTERING",
                "WET-SURFACE RESPONSE",
                "35MM FILM GRAIN",
                "SODIUM-VAPOR NIGHT GRADE",
                "BLEACH BYPASS PROFILE",
                "2048\u00B2 SHADOW ATLAS",
                "FRAGMENT DITHERING",
              ].map((item) => (
                <span key={item + rep} className="flex items-center font-display text-sm font-semibold uppercase tracking-[0.22em] text-mute">
                  <span className="px-6">{item}</span>
                  <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
                    <rect x="1" y="1" width="6" height="6" fill="#f5a83c" transform="rotate(45 4 4)" />
                  </svg>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
