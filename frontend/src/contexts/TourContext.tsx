// Tour context — manages 8-step demo walkthrough state
import React, { createContext, useContext, useState, useCallback } from "react";
import {
  LayoutDashboard, Users, GitBranch, Home,
  Bot, CheckSquare, Globe, Shield,
} from "lucide-react";

const COMPLETED_KEY = "propnex_tour_completed";

// ── Step definitions ──────────────────────────────────────────────────────────
export interface TourStep {
  step: number;           // 1-indexed
  path: string;
  targetTestId: string | null;
  title: string;
  icon: React.ElementType;
  description: string;
  callout: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    step: 1,
    path: "/dashboard",
    targetTestId: "stat-total-leads",
    title: "Executive Dashboard",
    icon: LayoutDashboard,
    description:
      "Your real-time command center — KPI cards, pipeline value, weekly lead trend, and recent activity. Role-scoped for Admin, Manager, and Agent.",
    callout:
      "Brokerages lose 20–40% of revenue to missed follow-ups. This dashboard surfaces the metrics that matter most, instantly.",
  },
  {
    step: 2,
    path: "/leads",
    targetTestId: "leads-search",
    title: "Lead Database",
    icon: Users,
    description:
      "Your full prospect database with AI scoring (A–D grade), stage tracking, source filters, CSV import, and bulk round-robin assignment — all in one view.",
    callout:
      "The average agent juggles 50+ leads. AI scoring cuts through the noise so you focus on A-grade prospects first.",
  },
  {
    step: 3,
    path: "/pipeline",
    targetTestId: "kanban-board",
    title: "Visual Deal Pipeline",
    icon: GitBranch,
    description:
      "Drag deals across 7 stages — Inquiry → Viewing → Offer → Negotiation → Contract → Closed Won / Lost. Pipeline value updates in real time as you move cards.",
    callout:
      "Deals die in spreadsheets. A visual pipeline keeps your entire team aligned on where every deal stands.",
  },
  {
    step: 4,
    path: "/properties",
    targetTestId: "properties-grid",
    title: "Property Inventory",
    icon: Home,
    description:
      "Full property database with image cards, type/status filters, and bidirectional lead linking. Each property shows which leads are interested via pipeline deals.",
    callout:
      "Agents waste 30% of their time manually matching leads to listings. AI matching does it in seconds.",
  },
  {
    step: 5,
    path: "/settings",
    targetTestId: "tab-ai",
    title: "AI-Powered Intelligence",
    icon: Bot,
    description:
      "Choose from 6 AI models (GPT-5.2, GPT-4o, Claude Sonnet 4.5, Claude Sonnet 4, Gemini 3 Flash, Gemini 2.5 Flash). Scores leads A–D, writes property descriptions, and matches listings to buyer profiles.",
    callout:
      "Teams using AI lead scoring close 28% more deals by focusing effort on the right leads at the right time.",
  },
  {
    step: 6,
    path: "/tasks",
    targetTestId: "tasks-list",
    title: "Follow-up Engine",
    icon: CheckSquare,
    description:
      "Overdue alerts flagged in red, pending/completed tabs, task categories, and one-click mark done. Agents see only their tasks; managers see the full team.",
    callout:
      "44% of leads are never followed up on. This engine turns follow-up from an afterthought into a competitive edge.",
  },
  {
    step: 7,
    path: "/capture",
    targetTestId: "capture-form",
    title: "Public Lead Capture",
    icon: Globe,
    description:
      "Share /capture or embed it on any website — no login required. Leads flow directly into the CRM with optional round-robin auto-assignment to your agents.",
    callout:
      "Your website visitors are your hottest leads. This form captures them before they ever call a competitor.",
  },
  {
    step: 8,
    path: "/settings",
    targetTestId: "tab-team",
    title: "Role-Based Access Control",
    icon: Shield,
    description:
      "Admin, Manager, and Agent roles with granular permissions. Manage your team, see lead and won counts per member, and control role changes in one click.",
    callout:
      "Growing real estate teams need structure. RBAC gives each person exactly the access they need — nothing more, nothing less.",
  },
];

// ── Context ───────────────────────────────────────────────────────────────────
interface TourCtx {
  active: boolean;
  currentStep: number;          // 0-indexed
  hasCompleted: boolean;
  startTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
  restartTour: () => void;
}

const Ctx = createContext<TourCtx | null>(null);

export function TourProvider({ children }: { children: React.ReactNode }) {
  const [active, setActive] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [hasCompleted, setHasCompleted] = useState(
    () => localStorage.getItem(COMPLETED_KEY) === "true"
  );

  const startTour = useCallback(() => {
    setCurrentStep(0);
    setActive(true);
  }, []);

  const nextStep = useCallback(() => {
    setCurrentStep(prev => {
      if (prev >= TOUR_STEPS.length - 1) {
        setActive(false);
        setHasCompleted(true);
        localStorage.setItem(COMPLETED_KEY, "true");
        return prev;
      }
      return prev + 1;
    });
  }, []);

  const prevStep = useCallback(() => {
    setCurrentStep(prev => Math.max(0, prev - 1));
  }, []);

  const skipTour = useCallback(() => {
    setActive(false);
    setHasCompleted(true);
    localStorage.setItem(COMPLETED_KEY, "true");
  }, []);

  const restartTour = useCallback(() => {
    localStorage.removeItem(COMPLETED_KEY);
    setHasCompleted(false);
    setCurrentStep(0);
    setActive(true);
  }, []);

  return (
    <Ctx.Provider value={{ active, currentStep, hasCompleted, startTour, nextStep, prevStep, skipTour, restartTour }}>
      {children}
    </Ctx.Provider>
  );
}

export function useTour(): TourCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useTour must be inside TourProvider");
  return ctx;
}
