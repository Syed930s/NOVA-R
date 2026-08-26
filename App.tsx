import Viewport from "./components/Viewport";
import Pipeline from "./components/Pipeline";
import TextureLab from "./components/TextureLab";
import GradingLab from "./components/GradingLab";
import DownloadCenter from "./components/DownloadCenter";
import { useTelemetry } from "./hooks";
import { VERSION } from "./lib/zipbuild";

const NAV = [
  ["#viewport", "Viewport"],
  ["#pipeline", "Pipeline"],
  ["#materials", "Materials"],
  ["#grade", "Grade"],
  ["#build", "Build"],
] as const;

function StatusBar() {
  const t = useTelemetry(500);
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-asphalt-950/92 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href="#viewport" className="flex items-center gap-3">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
            <rect x="2" y="2" width="28" height="28" fill="none" stroke="#f5a83c" strokeWidth="2.5" />
            <path d="M9 23V9l7 10 7-10v14" fill="none" stroke="#f5a83c" strokeWidth="2.5" />
          </svg>
          <span className="font-display text-sm font-bold uppercase tracking-[0.22em] text-bone">
            NOVA-R<span className="text-sodium">//</span>
            <span className="hidden text-bone-dim sm:inline">Shader Engine</span>
          </span>
        </a>

        <nav className="hidden items-center gap-6 md:flex">
          {NAV.map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-mute transition-colors duration-200 hover:text-sodium-hot"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-4 font-mono text-[0.62rem] tabular-nums sm:flex">
            <span className="text-mute">
              frame <span className="text-teal-g">{t.ms.toFixed(1)}ms</span>
            </span>
            <span className="text-mute">
              gpu <span className="text-sodium-hot">{t.gpu}%</span>
            </span>
          </div>
          <span className="border border-sodium/50 px-2 py-1 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-sodium-hot">
            v{VERSION}
          </span>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="relative mt-10 border-t border-line">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1fr_auto]">
          <div>
            <div className="font-display text-4xl font-bold uppercase tracking-tight text-bone sm:text-5xl">
              NOVA-R<span className="text-sodium">.</span>
            </div>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-mute">
              Engine sign-off: 14 programs linked, 38 material maps authored, 28-step volumetrics stable across
              one million frames of soak testing. The pipeline holds. Ship it.
            </p>
            <p className="mt-6 max-w-2xl font-mono text-[0.6rem] leading-relaxed text-mute/70">
              NOVA-R is an unofficial fan-made project. Not affiliated with Mojang Studios, Microsoft, Rockstar Games,
              or Take-Two Interactive. "Grand Theft Auto" is a trademark of Take-Two Interactive Software, Inc.
              Minecraft is a trademark of Mojang Synergies AB. All render targets on this page are stylized
              interpretations, not captured gameplay.
            </p>
          </div>
          <div className="flex flex-col gap-2 font-mono text-[0.62rem] text-mute">
            <div className="mono-label mb-1">manifest</div>
            <span>renderer &nbsp;· OpenGL 4.6 core</span>
            <span>pipeline &nbsp;· Iris 1.6 / OptiFine I7</span>
            <span>pack fmt · 15 (Java 1.20.x)</span>
            <span>grade &nbsp;&nbsp;· ACEScg → Rec.709</span>
            <span className="mt-3 text-sodium-hot">build {VERSION} — sealed</span>
          </div>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-6">
          <span className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-mute">
            rendered in-browser · archives assembled client-side
          </span>
          <span className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-mute">
            NOVA-R SHADER ENGINE © 2026 — 0 errors, 0 warnings
          </span>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <div className="relative min-h-screen">
      {/* ambient layers */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute inset-0 bg-blueprint" />
        <div className="absolute inset-0 glow-sodium" />
        <div className="absolute inset-0 glow-teal" />
        <div className="absolute inset-0 vignette" />
      </div>
      <div className="noise-veil" aria-hidden="true" />

      <StatusBar />

      <main className="relative z-10">
        <Viewport />
        <div className="mx-auto h-px max-w-7xl bg-gradient-to-r from-transparent via-line to-transparent" />
        <Pipeline />
        <div className="mx-auto h-px max-w-7xl bg-gradient-to-r from-transparent via-line to-transparent" />
        <TextureLab />
        <div className="mx-auto h-px max-w-7xl bg-gradient-to-r from-transparent via-line to-transparent" />
        <GradingLab />
        <div className="mx-auto h-px max-w-7xl bg-gradient-to-r from-transparent via-line to-transparent" />
        <DownloadCenter />
      </main>

      <Footer />
    </div>
  );
}
