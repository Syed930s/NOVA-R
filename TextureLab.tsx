import { useMemo, useState } from "react";
import { buildTextures, TexDef } from "../lib/textures";
import { Reveal, SectionHeader, Tag, Corners } from "./ui";
import { IMG_MATERIALS } from "./Viewport";

type Channel = "albedo" | "normal" | "specular";

const GROUPS: Array<{ id: TexDef["group"] | "all"; label: string }> = [
  { id: "all", label: "All targets" },
  { id: "terrain", label: "Terrain" },
  { id: "stone", label: "Stone & Masonry" },
  { id: "wood", label: "Wood" },
  { id: "metal", label: "Metal" },
  { id: "utility", label: "Utility" },
];

export default function TextureLab() {
  const textures = useMemo(() => buildTextures(), []);
  const [group, setGroup] = useState<TexDef["group"] | "all">("all");
  const [channel, setChannel] = useState<Channel>("albedo");
  const [selectedId, setSelectedId] = useState("stone");

  const visible = textures.filter((t) => group === "all" || t.group === group);
  const selected = textures.find((t) => t.id === selectedId) ?? textures[0];

  const srcOf = (t: TexDef, ch: Channel) =>
    ch === "normal" ? t.channels.normal : ch === "specular" ? t.channels.specular : t.channels.albedo;

  return (
    <section id="materials" className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <SectionHeader
        index="02"
        code="MAT.LAB"
        title="Material library — 38 authored maps"
        lede="Every target is synthesized in-browser from seeded noise fields and structural rules — deterministic, rebuild-stable, labPBR 1.3 compliant. Inspect the channels below; these exact PNGs ship in the resource archive."
      />

      {/* controls */}
      <Reveal className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {GROUPS.map((g) => (
            <button key={g.id} className={`chip ${group === g.id ? "active" : ""}`} onClick={() => setGroup(g.id)}>
              {g.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="mono-label mr-1">channel</span>
          {(["albedo", "normal", "specular"] as Channel[]).map((c) => (
            <button key={c} className={`chip ${channel === c ? "active" : ""}`} onClick={() => setChannel(c)}>
              {c === "albedo" ? "ALB" : c === "normal" ? "NRM" : "SPC"}
            </button>
          ))}
        </div>
      </Reveal>

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        {/* grid */}
        <div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6">
            {visible.map((t, i) => {
              const src = srcOf(t, channel);
              const isSel = t.id === selected.id;
              return (
                <Reveal key={t.id} delay={(i % 6) * 55}>
                  <button
                    onClick={() => setSelectedId(t.id)}
                    className={`group/hoverable hud-frame relative block w-full p-2 text-left transition-all duration-200 hover:-translate-y-1 ${
                      isSel ? "border-sodium/70" : "hover:border-sodium/40"
                    } ${!src && channel !== "albedo" ? "opacity-40" : ""}`}
                    aria-pressed={isSel}
                  >
                    <div className="aspect-square w-full overflow-hidden bg-asphalt-950">
                      <img
                        src={src ?? t.channels.albedo}
                        alt={`${t.label} ${channel}`}
                        className="pixelate h-full w-full object-cover transition-transform duration-300 group-hover/hoverable:scale-110"
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <span className="truncate font-mono text-[0.58rem] text-bone-dim">{t.id}.png</span>
                      {isSel && <span className="h-1.5 w-1.5 shrink-0 bg-sodium" />}
                    </div>
                  </button>
                </Reveal>
              );
            })}
          </div>
          <Reveal delay={150}>
            <p className="mt-5 font-mono text-[0.64rem] leading-relaxed text-mute">
              {visible.length} targets in view · all authored at 32×32 with mips down to 1px · normals are
              Sobel-derived from the synthesized height field (strength 2.2) · smoothness is authored per-pixel, not
              per-material.
            </p>
          </Reveal>

          {/* materials render strip */}
          <Reveal delay={100} as="figure" className="group/hoverable hud-frame relative mt-10 overflow-hidden">
            <Corners />
            <img src={IMG_MATERIALS} alt="NOVA-R material cubes under studio lighting" className="h-64 w-full object-cover transition-transform duration-700 group-hover/hoverable:scale-[1.03] sm:h-80" />
            <figcaption className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-asphalt-950/95 to-transparent px-4 pb-3 pt-10">
              <span className="mono-label">target validation — studio light probe</span>
              <span className="font-mono text-[0.6rem] uppercase tracking-[0.16em] text-sodium">F0-correct metals</span>
            </figcaption>
          </Reveal>
        </div>

        {/* inspector */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Reveal delay={80}>
            <div className="hud-frame group/hoverable relative">
              <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                <span className="mono-label">material inspector</span>
                <span className="font-mono text-[0.6rem] text-teal-g">labPBR 1.3</span>
              </div>
              <div className="p-4">
                <div className="relative mx-auto aspect-square w-full max-w-[240px] overflow-hidden border border-line-soft bg-asphalt-950">
                  <img
                    key={selected.id + channel}
                    src={srcOf(selected, channel) ?? selected.channels.albedo}
                    alt={`${selected.label} — ${channel} channel`}
                    className="pixelate h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0" style={{ boxShadow: "inset 0 0 40px rgba(5,7,10,0.55)" }} />
                  {!(srcOf(selected, channel)) && channel !== "albedo" && (
                    <div className="absolute inset-0 flex items-center justify-center bg-asphalt-950/70">
                      <span className="font-mono text-[0.6rem] uppercase tracking-[0.18em] text-mute">channel not authored</span>
                    </div>
                  )}
                </div>

                <h3 className="mt-4 font-display text-xl font-bold uppercase tracking-wide text-bone">{selected.label}</h3>
                <div className="mt-1 font-mono text-[0.62rem] text-mute">
                  assets/minecraft/textures/block/{selected.id}.png
                </div>

                <p className="mt-3 text-xs leading-relaxed text-bone-dim">{selected.note}</p>

                <div className="mt-4 space-y-2 border-t border-line-soft pt-4">
                  <div className="flex justify-between font-mono text-[0.62rem]">
                    <span className="text-mute">RESOLUTION</span><span className="text-bone-dim">32 × 32 px</span>
                  </div>
                  <div className="flex justify-between font-mono text-[0.62rem]">
                    <span className="text-mute">MEAN SMOOTHNESS</span>
                    <span className="text-sodium-hot tabular-nums">{(selected.smoothness * 100).toFixed(0)}%</span>
                  </div>
                  <div className="mt-1 h-[4px] bg-asphalt-800">
                    <div className="h-full bg-sodium transition-all duration-500" style={{ width: `${selected.smoothness * 100}%` }} />
                  </div>
                  <div className="flex justify-between font-mono text-[0.62rem]">
                    <span className="text-mute">EMISSIVE</span>
                    <span className={selected.emissive ? "text-sodium-hot" : "text-bone-dim"}>{selected.emissive ? "YES — HDR bloom source" : "no"}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    <Tag tone="sodium">ALB</Tag>
                    {selected.channels.normal ? <Tag tone="teal">NRM</Tag> : <Tag>NRM —</Tag>}
                    {selected.channels.specular ? <Tag tone="teal">SPC</Tag> : <Tag>SPC —</Tag>}
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
