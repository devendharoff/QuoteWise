"use client";

import React, { useEffect, useState } from "react";

const TILES = [
  {
    num: "01",
    label: "LANDED COST",
    metric: "₹38,33,500",
    bg: "bg-[#1f1e1c] text-[#f3f4ef] border-white/15",
    accent: "text-[#afff4e]",
  },
  {
    num: "02",
    label: "GST & FREIGHT",
    metric: "+18% AUDIT",
    bg: "bg-[#f3f4ef] text-[#0e0e0e] border-[#0e0e0e]/20",
    accent: "text-[#d72424]",
  },
  {
    num: "03",
    label: "RISK RADAR",
    metric: "5 CHECKS",
    bg: "bg-[#d72424] text-[#f3f4ef] border-[#d72424]",
    accent: "text-[#afff4e]",
  },
  {
    num: "04",
    label: "RIGHT AWARD",
    metric: "92 / 100",
    bg: "bg-[#afff4e] text-[#0e0e0e] border-[#afff4e]",
    accent: "text-[#0e0e0e]",
  },
];

export function PreloaderCurtain({ onComplete }: { onComplete: () => void }) {
  const [progress, setProgress] = useState(0);
  const [closing, setClosing] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const duration = 1350;

    const tick = (now: number) => {
      const elapsed = now - start;
      const raw = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - raw, 4);
      setProgress(Math.round(eased * 100));

      if (raw < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setTimeout(() => {
          setClosing(true);
          onComplete();
          setTimeout(() => setDone(true), 900);
        }, 220);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onComplete]);

  if (done) return null;

  return (
    <div
      style={{
        transitionTimingFunction: "cubic-bezier(0.76, 0, 0.24, 1)",
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#141414] text-[#f3f4ef] transition-transform duration-[900ms] ${
        closing ? "-translate-y-full pointer-events-none" : "translate-y-0"
      }`}
      aria-hidden={closing}
    >
      {/* Architectural Duo Studio [ 4-tile ] Frame */}
      <div className="flex items-center gap-3 sm:gap-5 px-4">
        {/* Left Stepped Bracket */}
        <svg viewBox="0 0 32 136" className="h-24 sm:h-36 w-auto text-[#f3f4ef]" fill="none">
          <path d="M32 0H0V136H32V118H14V18H32V0Z" fill="currentColor" />
        </svg>

        {/* 4 Editorial Visual Posters */}
        <div className="grid grid-cols-4 gap-2 sm:gap-3.5">
          {TILES.map((tile, idx) => {
            const revealed = progress >= idx * 20;
            return (
              <div
                key={tile.num}
                style={{
                  transitionDelay: `${idx * 60}ms`,
                  transitionTimingFunction: "cubic-bezier(0.165, 0.84, 0.44, 1)",
                }}
                className={`flex h-24 w-20 sm:h-36 sm:w-32 flex-col justify-between border p-2.5 sm:p-3.5 transition-all duration-500 ${
                  tile.bg
                } ${revealed ? "opacity-100 scale-100" : "opacity-0 scale-95"}`}
              >
                <div className="flex items-center justify-between font-mono text-[9px] sm:text-[10px] opacity-70">
                  <span>{tile.num}</span>
                  <span>●</span>
                </div>
                <div>
                  <p className={`font-display text-sm sm:text-xl font-bold leading-none ${tile.accent}`}>
                    {tile.metric}
                  </p>
                  <p className="mt-1 text-[8px] sm:text-[10px] font-semibold uppercase tracking-wider opacity-80">
                    {tile.label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Stepped Bracket */}
        <svg viewBox="0 0 32 136" className="h-24 sm:h-36 w-auto text-[#f3f4ef]" fill="none">
          <path d="M0 0H32V136H0V118H18V18H0V0Z" fill="currentColor" />
        </svg>
      </div>

      {/* Centered Percentage Counter */}
      <div className="mt-6 font-mono text-xs tracking-widest text-[#f3f4ef]/80 tabular-nums">
        {progress}%
      </div>
    </div>
  );
}
