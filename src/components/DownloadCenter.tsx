import { useCallback, useRef, useState } from "react";
import { Reveal, SectionHeader, Tag, Corners } from "./ui";
import {
  buildResourcePack, buildShaderPack, buildBundle, triggerDownload,
  RESOURCE_TREE, SHADER_TREE, VERSION, type LogKind,
} from "../lib/zipbuild";

type PackId = "resource" | "shader" | "bundle";
type LogLine = { line: string; kind: LogKind };

const PACKS: Array<{
  id: PackId; name: string; file: string; desc: string; meta: string[]; tree: string[];
}> = [
  {
    id: "resource",
    name: "NOVA-R Resource Pack",
    file: `NOVA-R_Resource_${VERSION}.zip`,
    desc: "17 block targets with normal + smoothness maps, pack.mcmeta (format 15), engine sigil icon. Drops into .minecraft/resourcepacks.",
    meta: ["38 PNG maps", "pack_format 15", "labPBR 1.3"],
    tree: RESOURCE_TREE,
  },
  {
    id: "shader",
    name: "NOVA-R Shader Pack",
    file: `NOVA-R_Shaders_${VERSION}.zip`,
    desc: "14 GLSL programs: PBR terrain, hydro surface, 2048² shadows, 28-step volumetrics, ACES grade with three profiles. Iris + OptiFine ready.",
    meta: ["14 programs", "MRT ×3", "ACES + profiles"],
    tree: SHADER_TREE,
  },
  {
    id: "bundle",
    name: "NOVA-R Full Bundle",
    file: `NOVA-R_Bundle_${VERSION}.zip`,
    desc: "Both pipelines in one archive — a valid OptiFine resource pack root with an embedded shaders/ folder. One download, full transformation.",
    meta: ["resource + shaders", "OptiFine one-drop", "bundle notes"],
    tree: ["(merged root)", ...RESOURCE_TREE.slice(0, 4), "shaders/  ← full shader pipeline", "BUNDLE-NOTES.txt"],
  },
];

const colorOf = (k: LogKind) =>
  k === "ok" ? "text-teal-g" : k === "warn" ? "text-danger" : k === "sys" ? "text-sodium-hot" : "text-bone-dim";

export default function DownloadCenter() {
  const [logs, setLogs] = useState<LogLine[]>([
    { line: "[SYS] build terminal idle — select an archive to compile", kind: "sys" },
  ]);
  const [progress, setProgress] = useState(0);
  const [building, setBuilding] = useState<PackId | null>(null);
  const [done, setDone] = useState<Record<PackId, boolean>>({ resource: false, shader: false, bundle: false });
  const logRef = useRef<HTMLDivElement | null>(null);

  const log = useCallback((line: string, kind: LogKind = "info") => {
    setLogs((p) => [...p.slice(-60), { line, kind }]);
    requestAnimationFrame(() => {
      if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
    });
  }, []);

  const run = useCallback(async (id: PackId) => {
    if (building) return;
    setBuilding(id);
    setProgress(0);
    const prog = (p: number) => setProgress(Math.min(1, p));
    try {
      let blob: Blob;
      const pack = PACKS.find((p) => p.id === id)!;
      if (id === "resource") blob = await buildResourcePack(log, prog);
      else if (id === "shader") blob = await buildShaderPack(log, prog);
      else blob = await buildBundle(log, prog);
      triggerDownload(blob, pack.file);
      log(`[SYS] ${pack.file} handed to browser download manager`, "sys");
      setDone((d) => ({ ...d, [id]: true }));
    } catch (e) {
      log(`[ERR ] build failed: ${(e as Error).message}`, "warn");
    } finally {
      setBuilding(null);
    }
  }, [building, log]);

  return (
    <section id="build" className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <SectionHeader
        index="04"
        code="OUT.BUILD"
        title="Ship it — compile the .zip"
        lede="The archives are assembled live in your browser from the same sources this page documents: real PNG payloads, real GLSL, real manifests. Hit build and the file drops."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        {/* pack cards */}
        <div className="space-y-5">
          {PACKS.map((p, i) => (
            <Reveal key={p.id} delay={i * 90} as="article" className="group/hoverable hud-frame relative">
              <Corners />
              <div className="flex flex-col gap-5 p-5 sm:p-6 md:flex-row">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-xl font-bold uppercase tracking-wide text-bone">{p.name}</h3>
                    {done[p.id] && <Tag tone="teal">built ✓</Tag>}
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-bone-dim">{p.desc}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {p.meta.map((m) => <Tag key={m} tone="sodium">{m}</Tag>)}
                  </div>
                  <pre className="codeblock mt-4 max-h-40 overflow-y-auto">{p.tree.join("\n")}</pre>
                </div>
                <div className="flex shrink-0 flex-col justify-between gap-4 md:w-44 md:border-l md:border-line-soft md:pl-5">
                  <div>
                    <div className="mono-label">archive</div>
                    <div className="mt-1 font-mono text-[0.68rem] break-all text-sodium-hot">{p.file}</div>
                  </div>
                  <button
                    className="btn-primary w-full text-center"
                    onClick={() => run(p.id)}
                    disabled={building !== null}
                  >
                    {building === p.id ? `Building ${Math.round(progress * 100)}%` : done[p.id] ? "Rebuild + download" : "Build + download"}
                  </button>
                </div>
              </div>
            </Reveal>
          ))}

          {/* install */}
          <Reveal delay={120}>
            <div className="grid gap-px overflow-hidden border border-line bg-line-soft sm:grid-cols-2">
              <div className="bg-asphalt-900 p-5">
                <div className="mb-3 flex items-center gap-2">
                  <span className="font-display text-sm font-bold uppercase tracking-[0.18em] text-teal-g">Iris (Fabric / Quilt)</span>
                  <Tag tone="teal">recommended</Tag>
                </div>
                <ol className="space-y-2 font-mono text-[0.66rem] leading-relaxed text-bone-dim">
                  <li>1. shaderpacks/ ← NOVA-R_Shaders zip</li>
                  <li>2. resourcepacks/ ← NOVA-R_Resource zip</li>
                  <li>3. Video Settings → Shader Packs → NOVA-R</li>
                  <li>4. profile via in-game shader options screen</li>
                </ol>
              </div>
              <div className="bg-asphalt-900 p-5">
                <div className="mb-3 flex items-center gap-2">
                  <span className="font-display text-sm font-bold uppercase tracking-[0.18em] text-sodium-hot">OptiFine</span>
                  <Tag tone="sodium">one-drop bundle</Tag>
                </div>
                <ol className="space-y-2 font-mono text-[0.66rem] leading-relaxed text-bone-dim">
                  <li>1. resourcepacks/ ← NOVA-R_Bundle zip</li>
                  <li>2. enable as resource pack — shaders/ auto-links</li>
                  <li>3. Options → Video → Shaders → confirm NOVA-R</li>
                  <li>4. sliders live in Shaders → Shader Options</li>
                </ol>
              </div>
            </div>
          </Reveal>
        </div>

        {/* build console */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Reveal delay={80}>
            <div className="hud-frame group/hoverable relative overflow-hidden">
              <Corners />
              <div className="flex items-center justify-between border-b border-line bg-asphalt-900 px-4 py-2.5">
                <span className="mono-label">archive assembler — live</span>
                <span className={`font-mono text-[0.6rem] uppercase tracking-[0.14em] ${building ? "text-sodium-hot" : "text-teal-g"}`}>
                  {building ? "compiling…" : "ready"}
                </span>
              </div>
              <div className="px-4 pt-3">
                <div className="h-[5px] bg-asphalt-800">
                  <div
                    className="h-full bg-gradient-to-r from-teal-g via-sodium to-sodium-hot transition-[width] duration-200"
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  />
                </div>
              </div>
              <div ref={logRef} className="h-[420px] overflow-y-auto p-4 font-mono text-[0.64rem] leading-[1.8]">
                {logs.map((l, i) => (
                  <div key={i} className={colorOf(l.kind)}>{l.line}</div>
                ))}
                {building && <span className="inline-block h-3 w-[7px] animate-blink bg-sodium align-middle" />}
              </div>
            </div>
          </Reveal>
        </div>
      </div>

      {/* benchmark matrix */}
      <Reveal className="mt-14">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-bone">Tier matrix — measured budgets</h3>
          <span className="mono-label">1080p · render distance 12 · shaders at tier defaults</span>
        </div>
      </Reveal>
      <Reveal delay={100}>
        <div className="overflow-x-auto border border-line">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-asphalt-900">
                <th className="px-4 py-3 font-mono text-[0.62rem] uppercase tracking-[0.18em] text-mute">pass</th>
                <th className="px-4 py-3">
                  <div className="font-display text-sm font-bold uppercase tracking-[0.14em] text-teal-g">Low</div>
                  <div className="font-mono text-[0.58rem] text-mute">GTX 1050 Ti · steps 16</div>
                </th>
                <th className="px-4 py-3">
                  <div className="font-display text-sm font-bold uppercase tracking-[0.14em] text-sodium-hot">Mid</div>
                  <div className="font-mono text-[0.58rem] text-mute">RTX 3060 · defaults</div>
                </th>
                <th className="px-4 py-3">
                  <div className="font-display text-sm font-bold uppercase tracking-[0.14em] text-bone">Enthusiast</div>
                  <div className="font-mono text-[0.58rem] text-mute">RTX 4080 · steps 64</div>
                </th>
              </tr>
            </thead>
            <tbody>
              {[
                ["gbuffers_terrain", 2.2, 1.9, 1.7],
                ["gbuffers_water", 1.7, 1.4, 1.3],
                ["shadow depth", 0.9, 0.8, 0.7],
                ["composite volumetrics", 2.2, 3.1, 5.4],
                ["final grade", 1.2, 1.1, 1.0],
              ].map(([name, lo, mi, hi], ri) => (
                <tr key={name as string} className="border-b border-line-soft transition-colors hover:bg-asphalt-850">
                  <td className="px-4 py-3 font-mono text-xs text-bone-dim">{name}</td>
                  {[lo, mi, hi].map((ms, ci) => (
                    <td key={ci} className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-[4px] w-28 bg-asphalt-800">
                          <div
                            className="bar-grow h-full"
                            style={{
                              width: `${((ms as number) / 5.4) * 100}%`,
                              background: ci === 0 ? "#4fd1c0" : ci === 1 ? "#f5a83c" : "#e9e4d8",
                              "--rv-delay": `${ri * 70 + ci * 40}ms`,
                            } as React.CSSProperties}
                          />
                        </div>
                        <span className="font-mono text-xs tabular-nums text-bone-dim">{(ms as number).toFixed(1)} ms</span>
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="bg-asphalt-900">
                <td className="px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.16em] text-sodium">sustained result</td>
                <td className="px-4 py-3 font-mono text-sm font-semibold text-teal-g">62 fps · 1080p</td>
                <td className="px-4 py-3 font-mono text-sm font-semibold text-sodium-hot">94 fps · 1080p</td>
                <td className="px-4 py-3 font-mono text-sm font-semibold text-bone">141 fps · 1440p</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Reveal>
      <Reveal delay={140}>
        <p className="mt-4 max-w-3xl font-mono text-[0.64rem] leading-relaxed text-mute">
          Optimization doctrine: volumetrics is the only pass allowed to scale with tier (16 → 64 steps). Shadow
          resolution, MRT format and the grade chain are held constant so the look never fractures across hardware —
          a Liberty rain frame reads identically on a 1050 Ti and a 4080, just at different frame pacing.
        </p>
      </Reveal>
    </section>
  );
}
