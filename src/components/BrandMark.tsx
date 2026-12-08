import React, { useState } from 'react';

interface BrandMarkProps {
  brandId: string;
  logoUrl?: string | null;
  brandName?: string;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  brandId,
  logoUrl,
  brandName = 'Brand mark',
  className = 'w-10 h-10',
}) => {
  const [imgError, setImgError] = useState(false);

  if (logoUrl && !imgError) {
    return (
      <div
        className={`${className} border border-[#E5E2DC] bg-[#F3F0EA] overflow-hidden flex items-center justify-center shrink-0`}
      >
        <img
          src={logoUrl}
          alt={`${brandName} logo`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  switch (brandId) {
    case 'kora-loom':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="0.5" y="0.5" width="39" height="39" stroke="#1A1A1A" strokeWidth="1" />
          <path d="M12 10V30M20 10V30M28 10V30" stroke="#1A1A1A" strokeWidth="1.2" />
          <path d="M9 16H31M9 24H31" stroke="#1A1A1A" strokeWidth="1.2" />
        </svg>
      );
    case 'neelambar':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="19.5" stroke="#1A1A1A" strokeWidth="1" />
          <circle cx="20" cy="20" r="9" stroke="#1E3A5F" strokeWidth="1.4" />
          <path d="M20 6V34M6 20H34" stroke="#1A1A1A" strokeWidth="0.9" />
        </svg>
      );
    case 'zari-reed':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="0.5" y="0.5" width="39" height="39" stroke="#1A1A1A" strokeWidth="1" />
          <path d="M10 28L20 11L30 28H10Z" stroke="#1A1A1A" strokeWidth="1.2" />
          <path d="M15 24H25" stroke="#8C6239" strokeWidth="1.4" />
        </svg>
      );
    case 'mitti-studio':
    default:
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="0.5" y="0.5" width="39" height="39" stroke="#1A1A1A" strokeWidth="1" />
          <rect x="11" y="11" width="18" height="18" stroke="#1A1A1A" strokeWidth="1.2" />
          <path d="M11 29L29 11" stroke="#1A1A1A" strokeWidth="1.2" />
        </svg>
      );
  }
};
