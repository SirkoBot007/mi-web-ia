/**
 * StatusBadge — reusable pill badge for lead and property statuses.
 * Reads color config from the centralized constants.
 */
import React from "react";
import { LEAD_STATUS_STYLES, PROPERTY_STATUS_STYLES, toTitleCase } from "@/lib/constants";

interface StatusBadgeProps {
  status: string;
  type?: "lead" | "property";
  className?: string;
}

export function StatusBadge({ status, type = "lead", className = "" }: StatusBadgeProps) {
  const styles = type === "lead" ? LEAD_STATUS_STYLES : PROPERTY_STATUS_STYLES;
  const colorClass = (styles as Record<string, string>)[status] || "bg-gray-100 text-gray-700";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${colorClass} ${className}`}
      data-testid={`status-badge-${status}`}
    >
      {toTitleCase(status)}
    </span>
  );
}
