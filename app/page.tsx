"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Show, UserButton, useAuth } from "@clerk/nextjs";
import {
  DuoAwardSealSvg,
  DuoBracketMark,
  DuoCostAuditSvg,
  DuoExtractionSvg,
  DuoRiskRadarSvg,
} from "@/components/ui/DuoIcons";
import { PreloaderCurtain } from "@/components/landing/PreloaderCurtain";
import { Reveal } from "@/components/ui/Reveal";
import {
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Lock,
} from "lucide-react";

const HERO_WORDS = ["SUPPLIER", "LANDED COST", "RISK PROFILE", "VALUE"];

const CAPABILITIES = [
  {
    index: "01",
    title: "Landed Cost & Hidden Charge Audit",
    description:
      "Side-by-side deterministic math exposes unbundled freight, customs clearance, liftgate fees, and 18% GST variances before you award a PO.",
    Svg: DuoCostAuditSvg,
    href: "/login?next=/comparisons/cmp-workstations-001",
    tag: "INR (₹) Math",
  },
  {
    index: "02",
    title: "Multi-Format Quote Extraction",
    description:
      "Upload PDF, XLSX, CSV, JPG, or PNG supplier quotations. Line items, unit prices, lead times, and payment terms are structured automatically.",
    Svg: DuoExtractionSvg,
    href: "/login?next=/files",
    tag: "PDF • XLSX • CSV",
  },
  {
    index: "03",
    title: "AI Risk & Term Analysis",
    description:
      "Flags omitted warranties, 50% advance payment exposure, specification mismatches, and delivery lead-time risks with source evidence.",
    Svg: DuoRiskRadarSvg,
    href: "/login?next=/risk-analysis",
    tag: "5 Risk Pillars",
  },
  {
    index: "04",
    title: "Executive Award Recommendations",
    description:
      "Weight cost, delivery speed, quality, warranty, and payment flexibility to generate an audit-ready decision report in PDF, CSV, or Markdown.",
    Svg: DuoAwardSealSvg,
    href: "/login?next=/recommendations",
    tag: "PDF & CSV Export",
  },
];

export default function DuoLandingPage() {
  const router = useRouter();
  const [heroOpen, setHeroOpen] = useState(false);
  const [wordIdx, setWordIdx] = useState(0);
  const [guestLoading, setGuestLoading] = useState(false);
  const { isSignedIn } = useAuth();
  const signedIn = Boolean(isSignedIn);

  const handleGuestDemo = async () => {
    setGuestLoading(true);
    try {
      const res = await fetch("/api/demo-auth", { method: "POST" });
      if (res.ok) {
        router.push("/dashboard");
        router.refresh();
      }
    } finally {
      setGuestLoading(false);
    }
  };
  const [enteringDemo, setEnteringDemo] = useState(false);

  const handleBrowseDemo = async (targetPath = "/dashboard") => {
    setEnteringDemo(true);
    try {
      await fetch("/api/demo-auth", { method: "POST" });
      localStorage.setItem("qw_signed_in", "true");
    } catch {
      // ignore
    }
    router.push(targetPath);
  };

  // Smooth scroll-driven transform state
  const [scrollY, setScrollY] = useState(0);
  const [stageScale, setStageScale] = useState(0.9);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setWordIdx((i) => (i + 1) % HERO_WORDS.length);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let raf = 0;
    const updateScroll = () => {
      const y = window.scrollY;
      setScrollY(y);

      if (stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        // As stage enters viewport, smoothly scale from 0.90 -> 1.00
        const progress = Math.min(1, Math.max(0, (vh - rect.top) / (vh * 0.85)));
        const eased = 1 - Math.pow(1 - progress, 3);
        setStageScale(0.9 + eased * 0.1);
      }
    };

    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(updateScroll);
    };

    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const dashboardHref = signedIn ? "/dashboard" : "/login?next=/dashboard";

  return (
    <div className="min-h-screen bg-[#f3f4ef] text-[#0e0e0e] selection:bg-[#afff4e] selection:text-[#0e0e0e]">
      {/* First-Load Curtain Preloader */}
      <PreloaderCurtain onComplete={() => setHeroOpen(true)} />

      {/* Minimal Editorial Top Header */}
      <header className="sticky top-0 z-40 border-b border-[#0e0e0e]/12 bg-[#f3f4ef]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5 group">
            <DuoBracketMark className="h-7 w-7 text-[#0e0e0e] transition-transform duration-300 group-hover:scale-105" />
            <span className="font-display text-xl font-bold uppercase tracking-tight">
              QuoteWise
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium uppercase tracking-wider text-[#0e0e0e]/80">
            <a href="#capabilities" className="hover:text-[#d72424] transition-colors">
              Capabilities
            </a>
            <a href="#case-study" className="hover:text-[#d72424] transition-colors">
              Case Study
            </a>
            <a href="#contact" className="hover:text-[#d72424] transition-colors">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Show when="signed-out">
              <button
                type="button"
                onClick={handleGuestDemo}
                disabled={guestLoading}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#0e0e0e]/25 bg-[#afff4e]/40 px-3.5 py-1.5 text-xs font-semibold text-[#0e0e0e] hover:bg-[#afff4e] transition-all duration-300 disabled:opacity-60"
              >
                {guestLoading ? "Opening Demo..." : "Continue as Guest"}
              </button>
              <Link
                href="/sign-in"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#0e0e0e]/25 px-3.5 py-1.5 text-xs font-semibold hover:border-[#0e0e0e] hover:bg-[#0e0e0e] hover:text-[#f3f4ef] transition-all duration-300"
              >
                <Lock className="h-3 w-3" />
                Sign In
              </Link>
              <Link
                href="/sign-up"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0e0e0e] px-4 py-1.5 text-xs font-semibold text-[#f3f4ef] hover:bg-[#d72424] transition-colors duration-300"
              >
                Sign Up
              </Link>
            </Show>
            <Show when="signed-in">
              <Link
                href="/comparisons/new"
                className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#0e0e0e]/25 px-3.5 py-1.5 text-xs font-semibold hover:border-[#0e0e0e] hover:bg-[#0e0e0e] hover:text-[#f3f4ef] transition-all duration-300"
              >
                + New Comparison
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0e0e0e] px-4 py-1.5 text-xs font-semibold text-[#f3f4ef] hover:bg-[#d72424] transition-colors duration-300"
              >
                Dashboard
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <UserButton />
            </Show>
          </div>
        </div>
      </header>

      {/* Hero Section — Slowly opens after preloader curtain lifts */}
      <section className="mx-auto max-w-7xl px-4 pt-14 pb-12 sm:px-8 sm:pt-20 sm:pb-16 overflow-hidden">
        <div
          style={{
            transitionTimingFunction: "cubic-bezier(0.165, 0.84, 0.44, 1)",
            transform: heroOpen
              ? `translate3d(0, ${Math.min(40, scrollY * -0.06)}px, 0) scale(1)`
              : "translate3d(0, 36px, 0) scale(0.96)",
          }}
          className={`transition-all duration-[1000ms] ${
            heroOpen ? "opacity-100" : "opacity-0"
          }`}
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <h1 className="font-display text-5xl font-bold uppercase leading-[0.93] tracking-tight sm:text-7xl lg:text-[5.75rem]">
                CHOOSE THE RIGHT{" "}
                <span className="inline-flex overflow-hidden align-bottom bg-[#afff4e] px-3 py-0.5 text-[#0e0e0e]">
                  <span key={wordIdx} className="inline-block animate-slot-in">
                    {HERO_WORDS[wordIdx]}
                  </span>
                </span>
                <br />
                NOT JUST THE CHEAPEST ONE.
              </h1>
            </div>

            <div className="lg:col-span-4 space-y-5">
              <p className="text-sm sm:text-base leading-relaxed text-[#0e0e0e]/75">
                Compare supplier quotations side by side, uncover hidden freight and GST
                charges, audit contract risks, and award the most suitable vendor.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={dashboardHref}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0e0e0e] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#f3f4ef] hover:bg-[#d72424] transition-all duration-300"
                >
                  {signedIn ? "Enter Dashboard" : "Sign In to Dashboard"}
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  disabled={enteringDemo}
                  onClick={() => handleBrowseDemo("/dashboard")}
                  className="inline-flex items-center gap-2 rounded-full border border-[#0e0e0e]/30 bg-white/80 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider hover:border-[#0e0e0e] hover:bg-[#afff4e] transition-all duration-300 disabled:opacity-50"
                >
                  {enteringDemo ? "Opening Demo..." : "Browse Demo Data"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Scroll-Expanding Duo Stage Preview */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-8 sm:pb-24">
        <div
          ref={stageRef}
          style={{
            transform: `scale(${stageScale})`,
            transition: "transform 120ms linear",
          }}
          className="rounded-2xl border border-[#0e0e0e]/15 bg-[#0e0e0e] p-6 sm:p-10 text-[#f3f4ef] shadow-xl origin-center will-change-transform"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-5">
            <div className="flex items-center gap-3">
              <DuoBracketMark className="h-7 w-7 text-[#afff4e]" />
              <div>
                <p className="font-display text-xl font-bold uppercase tracking-tight">
                  Side-by-Side Landed Cost Matrix
                </p>
                <p className="text-xs text-white/60">
                  Engineering Workstations Q4 Refresh • 15 Units • Budget ₹40,00,000
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleBrowseDemo("/comparisons/cmp-workstations-001")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#afff4e] px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#0e0e0e] hover:bg-white transition-colors"
            >
              Inspect Matrix <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-[#afff4e]/60 bg-white/5 p-5 space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#afff4e]">
                Recommended • Score 92/100
              </span>
              <p className="font-display text-2xl font-bold uppercase">Nexus Tech Components</p>
              <p className="text-2xl font-bold tabular-nums">₹38,33,500</p>
              <p className="text-xs text-white/70">
                10-day delivery • 3-Year Onsite • Net 45 • 64GB ECC
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-5 space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                Spec Mismatch
              </span>
              <p className="font-display text-2xl font-bold uppercase">Apex Industrial Supply</p>
              <p className="text-2xl font-bold tabular-nums">₹38,44,400</p>
              <p className="text-xs text-white/70">
                18-day delivery • 1-Year Depot • Non-ECC RAM • ₹38,000 liftgate fee
              </p>
            </div>
            <div className="rounded-xl border border-[#d72424]/70 bg-[#d72424]/10 p-5 space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#ff6b6b]">
                Cheapest Quote • High Risk
              </span>
              <p className="font-display text-2xl font-bold uppercase">Vanguard Global Logistics</p>
              <p className="text-2xl font-bold tabular-nums">₹36,87,500</p>
              <p className="text-xs text-white/75">
                ₹2,36,000 freight &amp; customs • Warranty omitted • 50% advance
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Kinetic Marquee Ticker */}
      <div className="overflow-hidden border-y border-[#0e0e0e]/15 bg-[#0e0e0e] py-3 text-[#afff4e]">
        <div className="animate-marquee font-display text-lg font-semibold uppercase tracking-widest">
          <span className="mx-6">CHOOSE THE RIGHT SUPPLIER</span>
          <span className="mx-6 text-[#f3f4ef]/40">•</span>
          <span className="mx-6">NOT JUST THE CHEAPEST ONE</span>
          <span className="mx-6 text-[#f3f4ef]/40">•</span>
          <span className="mx-6">UNCOVER HIDDEN FREIGHT &amp; GST</span>
          <span className="mx-6 text-[#f3f4ef]/40">•</span>
          <span className="mx-6">AUDIT PAYMENT &amp; WARRANTY RISKS</span>
          <span className="mx-6 text-[#f3f4ef]/40">•</span>
          <span className="mx-6">CHOOSE THE RIGHT SUPPLIER</span>
          <span className="mx-6 text-[#f3f4ef]/40">•</span>
          <span className="mx-6">NOT JUST THE CHEAPEST ONE</span>
          <span className="mx-6 text-[#f3f4ef]/40">•</span>
          <span className="mx-6">UNCOVER HIDDEN FREIGHT &amp; GST</span>
          <span className="mx-6 text-[#f3f4ef]/40">•</span>
          <span className="mx-6">AUDIT PAYMENT &amp; WARRANTY RISKS</span>
          <span className="mx-6 text-[#f3f4ef]/40">•</span>
        </div>
      </div>

      {/* Capabilities / Services Section */}
      <section id="capabilities" className="mx-auto max-w-7xl px-4 py-16 sm:px-8 sm:py-24">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0e0e0e]/15 pb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#696a65]">
                Capabilities
              </p>
              <h2 className="mt-1 font-display text-4xl font-bold uppercase sm:text-5xl">
                From Raw Quotes to Executive Award
              </h2>
            </div>
            <Link
              href={signedIn ? "/comparisons/new" : "/login?next=/comparisons/new"}
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0e0e0e] hover:text-[#d72424] transition-colors"
            >
              Start Comparison <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </Reveal>

        <div className="divide-y divide-[#0e0e0e]/15">
          {CAPABILITIES.map((cap, idx) => {
            const IconSvg = cap.Svg;
            return (
              <Reveal key={cap.index} delay={idx * 70}>
                <Link
                  href={signedIn ? cap.href.replace("/login?next=", "") : cap.href}
                  className="group grid grid-cols-1 gap-4 py-7 transition-all duration-300 hover:bg-white/80 px-3 -mx-3 rounded-xl md:grid-cols-12 md:items-center"
                >
                  <div className="md:col-span-1 font-mono text-xs font-semibold text-[#696a65]">
                    [{cap.index}]
                  </div>
                  <div className="md:col-span-1">
                    <IconSvg className="h-10 w-10 text-[#0e0e0e] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3" />
                  </div>
                  <div className="md:col-span-4">
                    <h3 className="font-display text-2xl font-bold uppercase tracking-tight text-[#0e0e0e] group-hover:text-[#d72424] transition-colors">
                      {cap.title}
                    </h3>
                  </div>
                  <div className="md:col-span-4 text-xs sm:text-sm text-[#696a65] leading-relaxed">
                    {cap.description}
                  </div>
                  <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-2">
                    <span className="rounded-full border border-[#0e0e0e]/20 px-2.5 py-0.5 text-[11px] font-medium">
                      {cap.tag}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-[#0e0e0e] transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Case Study Section */}
      <section id="case-study" className="border-t border-[#0e0e0e]/15 bg-white/70">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-8 sm:py-24">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12 md:items-center">
            <Reveal className="md:col-span-5 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#d72424]">
                Procurement Discipline
              </p>
              <h2 className="font-display text-4xl font-bold uppercase leading-tight sm:text-5xl">
                Cheap upfront often costs more later.
              </h2>
              <p className="text-sm text-[#696a65] leading-relaxed">
                Every supplier quotation is normalized for base price, 18% GST, freight,
                customs brokerage, warranty coverage, and payment terms—so your team never
                misses a hidden clause.
              </p>
            </Reveal>

            <div className="md:col-span-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Reveal delay={60} className="rounded-2xl border border-[#0e0e0e]/15 bg-[#f3f4ef] p-5">
                <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                <p className="mt-3 font-display text-3xl font-bold tabular-nums">100%</p>
                <p className="mt-1 text-xs text-[#696a65]">
                  Deterministic landed-cost arithmetic in INR (₹).
                </p>
              </Reveal>
              <Reveal delay={130} className="rounded-2xl border border-[#0e0e0e]/15 bg-[#f3f4ef] p-5">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                <p className="mt-3 font-display text-3xl font-bold tabular-nums">5</p>
                <p className="mt-1 text-xs text-[#696a65]">
                  Risk categories audited on every quote.
                </p>
              </Reveal>
              <Reveal delay={200} className="rounded-2xl border border-[#0e0e0e]/15 bg-[#f3f4ef] p-5">
                <ShieldAlert className="h-5 w-5 text-[#d72424]" />
                <p className="mt-3 font-display text-3xl font-bold tabular-nums">0</p>
                <p className="mt-1 text-xs text-[#696a65]">
                  Invented metrics—missing fields stay flagged.
                </p>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* Duo Studio-Aligned Footer */}
      <footer id="contact" className="bg-[#0e0e0e] text-[#f3f4ef]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-8 sm:py-20">
          <Reveal>
            <div className="flex flex-col gap-6 border-b border-white/15 pb-12">
              <h2 className="font-display text-5xl font-bold uppercase tracking-tight sm:text-7xl">
                Let&apos;s choose the right supplier.
              </h2>
              <p className="max-w-xl text-sm text-white/65">
                An AI procurement platform for transparent quotation comparison, risk analysis,
                and confident purchasing decisions.
              </p>
              <div>
                <Link
                  href={dashboardHref}
                  className="inline-flex items-center gap-2 rounded-full bg-[#afff4e] px-6 py-3 text-xs font-bold uppercase tracking-wider text-[#0e0e0e] hover:bg-white transition-colors duration-300"
                >
                  {signedIn ? "Open Procurement Workspace" : "Sign In to Start"}
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </Reveal>

          {/* Oversized Contact Email Strip (Duo Studio Signature) */}
          <div className="border-b border-white/15 py-10">
            <a
              href="mailto:hello@quotewise.io"
              className="group inline-flex items-center gap-4 font-display text-4xl font-bold tracking-tight text-[#f3f4ef] hover:text-[#afff4e] transition-colors sm:text-6xl"
            >
              <span>hello@quotewise.io</span>
              <ArrowUpRight className="h-8 w-8 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
            </a>
          </div>

          {/* Bottom Utility Row */}
          <div className="pt-8 flex flex-wrap items-center justify-between gap-4 text-xs text-white/55">
            <div className="flex flex-wrap items-center gap-6">
              <Link href={dashboardHref} className="hover:text-white transition-colors">
                Overview
              </Link>
              <Link
                href={signedIn ? "/comparisons" : "/login?next=/comparisons"}
                className="hover:text-white transition-colors"
              >
                Comparisons
              </Link>
              <Link
                href={signedIn ? "/risk-analysis" : "/login?next=/risk-analysis"}
                className="hover:text-white transition-colors"
              >
                Risk Analysis
              </Link>
              <Link
                href={signedIn ? "/reports" : "/login?next=/reports"}
                className="hover:text-white transition-colors"
              >
                Reports
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <span>©2026 QuoteWise</span>
              <Link href="/settings" className="hover:text-white transition-colors">
                Workspace Settings
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
