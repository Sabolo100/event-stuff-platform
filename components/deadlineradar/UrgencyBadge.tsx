import { cn } from "@/lib/utils";

interface Props {
  score: number;
  className?: string;
}

export function UrgencyBadge({ score, className }: Props) {
  let label: string;
  let colors: string;

  if (score >= 85) {
    label = "Kritikus";
    colors = "bg-red-100 text-red-700 border-red-200";
  } else if (score >= 65) {
    label = "Sürgős";
    colors = "bg-orange-100 text-orange-700 border-orange-200";
  } else if (score >= 40) {
    label = "Közepes";
    colors = "bg-yellow-100 text-yellow-700 border-yellow-200";
  } else {
    label = "Normál";
    colors = "bg-green-100 text-green-700 border-green-200";
  }

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border",
        colors,
        className
      )}
    >
      {label}
    </span>
  );
}
