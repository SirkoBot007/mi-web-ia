// TourOverlay — animated 8-step product tour with spotlight, keyboard nav, and callouts
import React, { useEffect, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ChevronLeft, ChevronRight, X, Zap } from "lucide-react";
import { useTour, TOUR_STEPS } from "@/contexts/TourContext";

// ── Spotlight helpers ────────────────────────────────────────────────────────
let _lastHighlighted: HTMLElement | null = null;

function clearSpotlight() {
  if (_lastHighlighted) {
    _lastHighlighted.style.outline = "";
    _lastHighlighted.style.outlineOffset = "";
    _lastHighlighted.style.boxShadow = "";
    _lastHighlighted.style.borderRadius = "";
    _lastHighlighted.style.position = "";
    _lastHighlighted.style.zIndex = "";
    _lastHighlighted = null;
  }
}

function applySpotlight(testId: string | null) {
  clearSpotlight();
  if (!testId) return;
  const el = document.querySelector(`[data-testid="${testId}"]`) as HTMLElement | null;
  if (!el) return;
  el.style.outline = "2px solid #2563EB";
  el.style.outlineOffset = "6px";
  el.style.boxShadow = "0 0 0 4px rgba(37,99,235,0.15), 0 0 28px rgba(37,99,235,0.25)";
  el.style.borderRadius = "10px";
  el.style.position = "relative";
  el.style.zIndex = "45";
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  _lastHighlighted = el;
}

// ── Progress Dots ─────────────────────────────────────────────────────────────
function Dots({ total, current }: { total: number; current: number }) {
  return (
    <div className="flex items-center gap-1.5" aria-label={`Step ${current + 1} of ${total}`}>
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={`rounded-full transition-all duration-300 ${
            i === current
              ? "w-5 h-2 bg-accent"
              : i < current
              ? "w-2 h-2 bg-accent/40"
              : "w-2 h-2 bg-white/20"
          }`}
        />
      ))}
    </div>
  );
}

// ── Main Overlay ──────────────────────────────────────────────────────────────
export default function TourOverlay() {
  const { active, currentStep, nextStep, prevStep, skipTour } = useTour();
  const navigate = useNavigate();
  const location = useLocation();
  const spotlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const step = TOUR_STEPS[currentStep];
  const isFirst = currentStep === 0;
  const isLast = currentStep === TOUR_STEPS.length - 1;
  const Icon = step?.icon;

  // Navigate + spotlight on step change
  useEffect(() => {
    if (!active || !step) return;
    if (location.pathname !== step.path) {
      navigate(step.path);
    }
    // Spotlight after page settles
    if (spotlightTimer.current) clearTimeout(spotlightTimer.current);
    spotlightTimer.current = setTimeout(() => applySpotlight(step.targetTestId), 700);
    return () => {
      if (spotlightTimer.current) clearTimeout(spotlightTimer.current);
    };
  }, [active, currentStep]); // eslint-disable-line

  // Clear spotlight when tour ends
  useEffect(() => {
    if (!active) clearSpotlight();
  }, [active]);

  // Keyboard navigation
  const handleKey = useCallback(
    (e: KeyboardEvent) => {
      if (!active) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); nextStep(); }
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); prevStep(); }
      if (e.key === "Escape") { e.preventDefault(); skipTour(); }
    },
    [active, nextStep, prevStep, skipTour]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [handleKey]);

  if (!active || !step) return null;

  return (
    <>
      {/* Backdrop — pointer-events-none so page is still visible/interactive */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px] z-40 pointer-events-none"
        aria-hidden="true"
      />

      {/* Tour Card */}
      <div
        role="dialog"
        aria-label={`Tour step ${currentStep + 1} of ${TOUR_STEPS.length}: ${step.title}`}
        className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-[600px] px-3 sm:px-4"
        data-testid="tour-card"
      >
        <div className="bg-[hsl(222,47%,11%)] border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
          {/* Accent top bar */}
          <div className="h-1 bg-gradient-to-r from-blue-500 via-blue-400 to-cyan-400" />

          <div className="p-6">
            {/* Header row */}
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                {Icon && (
                  <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                    <Icon className="w-5 h-5 text-blue-400" />
                  </div>
                )}
                <div>
                  <p className="text-white/50 text-xs font-medium tracking-wide uppercase mb-0.5">
                    Step {currentStep + 1} of {TOUR_STEPS.length}
                  </p>
                  <h2 className="text-white font-bold text-lg leading-tight font-heading">
                    {step.title}
                  </h2>
                </div>
              </div>
              <button
                onClick={skipTour}
                className="text-white/40 hover:text-white transition-colors ml-3 flex-shrink-0 mt-1"
                data-testid="tour-skip-btn"
                aria-label="Skip tour"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Description */}
            <p className="text-white/75 text-sm leading-relaxed mb-4">
              {step.description}
            </p>

            {/* "Why it matters" callout */}
            <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-3.5 mb-5">
              <div className="flex items-start gap-2.5">
                <Zap className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-amber-300 text-xs font-bold uppercase tracking-wide mb-1">
                    Why it matters in real estate
                  </p>
                  <p className="text-amber-200/80 text-xs leading-relaxed">{step.callout}</p>
                </div>
              </div>
            </div>

            {/* Footer: dots + nav */}
            <div className="flex items-center justify-between">
              <Dots total={TOUR_STEPS.length} current={currentStep} />

              <div className="flex items-center gap-2">
                <p className="text-white/30 text-xs mr-1 hidden sm:block">
                  ← → keys
                </p>
                <button
                  onClick={prevStep}
                  disabled={isFirst}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  data-testid="tour-prev-btn"
                  aria-label="Previous step"
                >
                  <ChevronLeft className="w-4 h-4" /> Back
                </button>
                <button
                  onClick={nextStep}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold bg-blue-500 hover:bg-blue-400 text-white transition-all active:scale-95"
                  data-testid="tour-next-btn"
                  aria-label={isLast ? "Finish tour" : "Next step"}
                >
                  {isLast ? "Finish" : "Next"} {!isLast && <ChevronRight className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
