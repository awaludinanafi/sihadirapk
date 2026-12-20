interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'dark' | 'light';
  showWordmark?: boolean;
  className?: string;
}

/**
 * Logo geometris SIHADIR berbasis bintang delapan sudut Islami (Rub el Hizb)
 * yang minimalis, seimbang, dan profesional.
 */
export function BrandMark({
  size = 'md',
  tone = 'dark',
  showWordmark = true,
  className = '',
}: BrandMarkProps) {
  const iconDims =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const wordmarkSize =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';
  const strokePrimary = tone === 'light' ? '#FAF8F3' : '#0D5C46';
  const strokeGold = tone === 'light' ? '#D6B875' : '#C4A15A';
  const textColor = tone === 'light' ? 'text-[#FAF8F3]' : 'text-[#0D5C46]';

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDims} shrink-0`}
        aria-hidden="true"
      >
        <rect
          x="8"
          y="8"
          width="24"
          height="24"
          rx="2.5"
          stroke={strokePrimary}
          strokeWidth="2"
        />
        <rect
          x="8"
          y="8"
          width="24"
          height="24"
          rx="2.5"
          transform="rotate(45 20 20)"
          stroke={strokeGold}
          strokeWidth="1.6"
        />
        <circle cx="20" cy="20" r="4.5" stroke={strokePrimary} strokeWidth="2" />
        <path
          d="M18.2 20.1L19.6 21.5L22.2 18.7"
          stroke={strokePrimary}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span
          className={`font-display font-bold tracking-[-0.02em] leading-none whitespace-nowrap ${wordmarkSize} ${textColor}`}
        >
          SIHADIR
        </span>
      )}
    </span>
  );
}

export function GeometricDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`} aria-hidden="true">
      <div className="h-px flex-1 bg-[#E4DFD3]" />
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        className="text-[#C4A15A] shrink-0"
      >
        <rect x="6" y="6" width="12" height="12" stroke="currentColor" strokeWidth="1.4" />
        <rect
          x="6"
          y="6"
          width="12"
          height="12"
          transform="rotate(45 12 12)"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      </svg>
      <div className="h-px flex-1 bg-[#E4DFD3]" />
    </div>
  );
}

export function OctagramMotif({
  className = 'w-24 h-24 text-[#C4A15A]/25',
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <rect x="24" y="24" width="72" height="72" stroke="currentColor" strokeWidth="1.2" />
      <rect
        x="24"
        y="24"
        width="72"
        height="72"
        transform="rotate(45 60 60)"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <circle cx="60" cy="60" r="22" stroke="currentColor" strokeWidth="1" />
      <circle cx="60" cy="60" r="6" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}
