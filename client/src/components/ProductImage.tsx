import { useState } from "react";

interface ProductImageProps {
  imageKey?: string | null;
  name: string;
  className?: string;
  imgClassName?: string;
}

function getDrinkInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ""}${words[1]![0] ?? ""}`.toUpperCase();
}

export function ProductImage({
  imageKey,
  name,
  className = "",
  imgClassName = "",
}: ProductImageProps) {
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const showFallback = !imageKey || failedKey === imageKey;

  return (
    <div
      className={`relative overflow-hidden bg-[var(--stone-tint)] ${className}`}
    >
      {showFallback ? (
        <div
          role="img"
          aria-label={name}
          className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_25%,var(--cream),var(--stone-tint))] font-display text-sm font-bold tracking-wide text-[var(--ink)]/55"
        >
          {getDrinkInitials(name)}
        </div>
      ) : (
        <img
          src={imageKey}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setFailedKey(imageKey)}
          className={`h-full w-full object-cover ${imgClassName}`}
        />
      )}
    </div>
  );
}
