import { useState } from 'react';
import { OctagramMotif } from './BrandMark';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel = 'Arsitektur Madrasah Modern',
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#0D5C46] text-[#FAF8F3] islamic-lattice-dark p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <OctagramMotif className="w-20 h-20 text-[#C4A15A]/55 mb-3" />
        <p className="text-xs tracking-wide text-[#FAF8F3]/80 text-center">{fallbackLabel}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
