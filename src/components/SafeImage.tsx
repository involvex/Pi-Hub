import { useState } from "react";
import { Film } from "lucide-react";

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function SafeImage({
  src,
  alt,
  className = "",
  fallbackTitle,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#191d26] via-[#12151b] to-[#0a0b0e] text-[var(--fg-muted)] ${className}`}
        aria-label={alt}
      >
        <Film className="h-7 w-7 opacity-40" />
        {fallbackTitle && (
          <span className="mt-2 max-w-[80%] truncate px-2 text-xs font-medium opacity-60">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
