import { SARAS_ARTWORK, SARAS_TITLE } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface SarasLogoProps {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
  /** Both legacy modes use the same approved SVG. */
  mode?: "image" | "vector";
  variant?: keyof typeof SARAS_ARTWORK;
  className?: string;
  /** The theme describes the lettering. File suffixes describe the background. */
  theme?: "dark" | "light";
  alt?: string;
}

export default function SarasLogo({
  size = 40,
  showWordmark = false,
  subtitle = SARAS_TITLE,
  variant = "mark",
  className,
  theme = "dark",
  alt = "SARAS",
}: SarasLogoProps) {
  const layout = showWordmark && variant === "mark" ? "wordmark" : variant;
  const artwork = SARAS_ARTWORK[layout];
  const background = theme === "light" ? "dark" : "light";
  const hasTitle = layout === "full" || layout === "stacked";
  const caption = showWordmark && subtitle && !(hasTitle && subtitle === SARAS_TITLE);

  return (
    <span className={cn("inline-flex max-w-full flex-col items-start align-middle", className)}>
      <img
        src={artwork[background]}
        alt={alt}
        width={Math.round(size * artwork.width / artwork.height)}
        height={size}
        className="block h-auto max-w-full"
      />
      {caption && (
        <span className={cn(
          "mt-0.5 text-[11px] font-bold uppercase tracking-tight",
          theme === "light" ? "text-white/70" : "text-[#64748B]"
        )}>
          {subtitle}
        </span>
      )}
    </span>
  );
}
