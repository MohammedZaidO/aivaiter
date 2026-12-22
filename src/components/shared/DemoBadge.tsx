import { AlertTriangle } from "lucide-react";

interface DemoBadgeProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

export default function DemoBadge({ className = "", size = "md" }: DemoBadgeProps) {
  const sizes = {
    sm: "text-[10px] px-2 py-0.5 gap-1",
    md: "text-xs px-3 py-1 gap-1.5",
    lg: "text-sm px-4 py-1.5 gap-2"
  };

  return (
    <div
      className={`inline-flex items-center bg-amber-100/80 border border-amber-400/50 text-amber-800 rounded-full font-medium ${sizes[size]} ${className}`}
      title="This uses fictional sample data for demonstration purposes"
    >
      <AlertTriangle className={`w-3 h-3 ${size === "lg" ? "w-4 h-4" : ""}`} />
      <span>DEMO DATA</span>
    </div>
  );
}
