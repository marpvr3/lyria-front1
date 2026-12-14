import { ShieldCheck } from "lucide-react";

interface ValidatedBadgeProps {
  plan?: "basico" | "medio" | "premium";
  variant?: "light" | "solid";
}

export function ValidatedBadge({ plan, variant = "solid" }: ValidatedBadgeProps) {
  if (plan !== "medio" && plan !== "premium") return null;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[9px] font-extrabold ${
        variant === "light" ? "bg-white/95 text-sage shadow-sm" : "bg-sage text-white"
      }`}
    >
      <ShieldCheck size={11} strokeWidth={2.4} />
      Local validado
    </span>
  );
}
