import React, { useRef, useState } from 'react';
import { ArrowRight, Brain, Compass, Menu, MessageSquareHeart, ShieldCheck, X } from 'lucide-react';
import { BirdStageBackground } from './BirdStageBackground';
import { LANDING_PREVIEW_MODES, type SmritiTabId } from '../utils/landingConfig';

interface LandingScreenProps {
  onEnterApp: (initialTab?: SmritiTabId) => void;
}

export const LandingScreen: React.FC<LandingScreenProps> = ({ onEnterApp }) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavigate = (tab: SmritiTabId) => {
    setMobileMenuOpen(false);
    onEnterApp(tab);
  };

  const dockIcons = [Brain, MessageSquareHeart, Compass] as const;

  return (
    <section
      ref={sectionRef}
      data-testid="smriti-landing-screen"
      className="relative min-h-[100dvh] lg:h-[100dvh] w-full overflow-x-hidden lg:overflow-hidden flex flex-col justify-between bg-[#002045] text-white select-none"
    >
      {/* Animated Binary Matrix Sky + Articulated Soaring Bird */}
      <BirdStageBackground containerRef={sectionRef} />

      {/* Left & Mobile Headline Scrim: crisp contrast behind left copy while keeping the binary bird & golden dot halo luminous */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          background:
            'linear-gradient(100deg, rgba(4, 22, 46, 0.72) 0%, rgba(4, 22, 46, 0.28) 34%, rgba(4, 22, 46, 0.02) 60%, rgba(4, 22, 46, 0.08) 100%), linear-gradient(180deg, rgba(4, 22, 46, 0.34) 0%, rgba(4, 22, 46, 0.0) 32%, rgba(4, 22, 46, 0.56) 100%)',
        }}
      />

      {/* Top 3-Zone Navigation Bar */}
      <header className="relative z-20 w-full max-w-6xl mx-auto px-4 sm:px-10 pt-5 sm:pt-7 flex items-center justify-between gap-4 sm:gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleNavigate('dashboard');
          }}
          className="inline-flex items-center gap-2.5 text-white font-extrabold text-xl tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF6321] focus-visible:outline-offset-4 rounded"
        >
          <span className="w-7 h-7 rounded-lg bg-[#FF6321] text-white inline-flex items-center justify-center text-sm font-extrabold">
            स
          </span>
          <span>SmritiSaathi</span>
        </a>

        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-8 text-sm font-bold text-slate-200"
        >
          <button
            type="button"
            onClick={() => handleNavigate('games')}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF6321] rounded"
          >
            Mind Games
          </button>
          <button
            type="button"
            onClick={() => handleNavigate('saathi-chat')}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF6321] rounded"
          >
            Saathi AI
          </button>
          <button
            type="button"
            onClick={() => handleNavigate('carecompass')}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF6321] rounded"
          >
            CareCompass
          </button>
          <button
            type="button"
            onClick={() => handleNavigate('caregiver')}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF6321] rounded"
          >
            Caregiver Portal
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF6321] hover:bg-[#EA580C] text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-md focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
          >
            <span>Open App</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-white/25 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-x-4 top-20 z-30 rounded-2xl bg-[#04142B]/95 border border-white/20 p-4 shadow-2xl">
          <nav aria-label="Mobile Navigation" className="grid gap-2">
            {[
              { tab: 'dashboard' as SmritiTabId, label: 'Care Dashboard' },
              { tab: 'games' as SmritiTabId, label: 'Mind Games' },
              { tab: 'saathi-chat' as SmritiTabId, label: 'Saathi AI Companion' },
              { tab: 'carecompass' as SmritiTabId, label: 'CareCompass Radar' },
              { tab: 'caregiver' as SmritiTabId, label: 'Caregiver Portal' },
            ].map((item) => (
              <button
                key={item.tab}
                type="button"
                onClick={() => handleNavigate(item.tab)}
                className="w-full text-left px-4 py-3 rounded-xl bg-white/5 hover:bg-white/15 text-sm font-bold text-white flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>{item.label}</span>
                <ArrowRight className="w-4 h-4 text-[#FF8A4C]" aria-hidden="true" />
              </button>
            ))}
          </nav>
        </div>
      )}

      {/* Main Hero & Open Right-Center Bird Stage */}
      <main className="relative z-20 w-full max-w-6xl mx-auto px-4 sm:px-10 pt-20 pb-4 sm:py-4 flex-1 flex flex-col justify-between">
        {/* Top Hero Copy Left-Aligned so Right Sky Remains Open for the Flying Bird */}
        <div className="my-auto max-w-xl">
          <p className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-300 tracking-wide mb-3">
            <ShieldCheck className="w-4 h-4 text-[#FF7E3E] shrink-0" aria-hidden="true" />
            <span>Home Sanctuary · Cognitive Care &amp; Safe-Zone Radar</span>
          </p>

          <h1
            className="text-[clamp(2.35rem,4.6vw,3.85rem)] font-extrabold leading-[1.03] tracking-tight text-white"
            style={{ textWrap: 'balance' }}
          >
            Memories that{' '}
            <span className="text-[#FF7E3E] italic font-extrabold">stay with you.</span>
          </h1>

          <p className="mt-4 text-base sm:text-[17px] leading-relaxed text-slate-200 max-w-lg font-normal">
            Warm daily memory exercises, multilingual Saathi AI companionship, and live CareCompass GPS protection — built for elders and their families.
          </p>

          {/* Focused CTA Row */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleNavigate('dashboard')}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#FF6321] hover:bg-[#EA580C] text-white font-bold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
            >
              <span>Enter Care Dashboard</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('saathi-chat')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-white/25 bg-[#082247]/85 hover:bg-[#0E2F60] text-white font-bold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF6321] focus-visible:outline-offset-2"
            >
              <span>Talk to Saathi AI</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('patient-mode')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-white/20 bg-[#051836]/80 hover:bg-[#0B2852] text-slate-100 font-bold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF6321] focus-visible:outline-offset-2"
            >
              <span>Elder Mode</span>
            </button>
          </div>
        </div>

        {/* Bottom Interactive 3-Module Card Dock (matches reference frame without obstructing the sky) */}
        <div
          aria-label="SmritiSaathi Core Modules"
          className="mt-6 lg:mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 w-full"
        >
          {LANDING_PREVIEW_MODES.map((mode, idx) => {
            const Icon = dockIcons[idx] || Compass;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleNavigate(mode.targetTab)}
                className="group text-left rounded-2xl bg-[#051631]/90 hover:bg-[#092147] border border-white/15 hover:border-[#FF7E3E]/60 px-4 py-3.5 sm:px-5 sm:py-4 transition-colors cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-2 focus-visible:outline-[#FF6321]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-white/10 group-hover:bg-[#FF6321]/20 text-[#FF8A4C] inline-flex items-center justify-center shrink-0 transition-colors">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm sm:text-[15px] font-extrabold text-white truncate group-hover:text-[#FF8A4C] transition-colors">
                      {mode.tabLabel}
                    </div>
                    <div className="text-xs text-slate-300 truncate mt-0.5">
                      {mode.metrics[0]?.value} · {mode.metrics[1]?.value}
                    </div>
                  </div>
                </div>
                <ArrowRight
                  className="w-4 h-4 text-slate-400 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </main>

      {/* Quiet Single-Line Bottom Strip */}
      <footer className="relative z-20 w-full max-w-6xl mx-auto px-4 sm:px-10 pb-5 pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
        <span>SmritiSaathi Cognitive Health Labs · Elder Helpline 14567 · Emergency 112</span>
        <button
          type="button"
          onClick={() => handleNavigate('caregiver')}
          className="font-bold text-white hover:text-[#FF8A4C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Caregiver Portal &rarr;
        </button>
      </footer>
    </section>
  );
};
