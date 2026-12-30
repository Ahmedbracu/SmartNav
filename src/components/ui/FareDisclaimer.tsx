import { Info } from "lucide-react";

interface FareDisclaimerProps {
  className?: string;
  /** Pass true to show a more compact inline version */
  compact?: boolean;
}

/**
 * FareDisclaimer
 *
 * Must be shown alongside every fare figure displayed in SmartNav.
 * Per project rules: estimates must never be labelled as live or official fares.
 */
export default function FareDisclaimer({ className = "", compact = false }: FareDisclaimerProps) {
  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1 text-[10px] text-[#5F6368] italic ${className}`}
        role="note"
        aria-label="Fare estimate disclaimer"
      >
        <Info className="w-3 h-3 shrink-0" aria-hidden="true" />
        Estimated fare — not a live or official price
      </span>
    );
  }

  return (
    <div
      className={`flex items-start gap-2 p-3 rounded-lg bg-[#F4B400]/8 border border-[#F4B400]/20 text-[#5F6368] text-xs ${className}`}
      role="note"
      aria-label="Fare estimate disclaimer"
    >
      <Info className="w-4 h-4 shrink-0 text-[#F4B400] mt-0.5" aria-hidden="true" />
      <span>
        <strong className="font-semibold text-[#202124]">Estimated fare only.</strong>{" "}
        Actual cost may vary based on traffic, negotiation, and provider rates.
        These figures are not official or live prices — always confirm before travel.
      </span>
    </div>
  );
}
