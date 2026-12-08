import React from 'react';

interface AtelierPlateProps {
  variant: string;
  colorHex?: string;
  sku?: string;
  title: string;
}

export const AtelierPlate: React.FC<AtelierPlateProps> = ({
  variant,
  colorHex = '#1A1A1A',
  sku,
  title,
}) => {
  const renderGarmentSilhouette = () => {
    switch (variant) {
      case 'camp-shirt':
        return (
          <g stroke="#1A1A1A" strokeWidth="1.25" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M74 44 L88 38 L100 48 L112 38 L126 44 L152 62 L142 86 L128 78 L128 164 L72 164 L72 78 L58 86 L48 62 Z" fill={colorHex} fillOpacity="0.14" />
            <path d="M88 38 L94 60 L100 54 L106 60 L112 38" />
            <line x1="100" y1="54" x2="100" y2="164" strokeDasharray="2 3" />
            <rect x="108" y="82" width="13" height="15" />
          </g>
        );
      case 'column-skirt':
        return (
          <g stroke="#1A1A1A" strokeWidth="1.25" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M78 44 H122 L126 168 H74 Z" fill={colorHex} fillOpacity="0.14" />
            <line x1="78" y1="52" x2="122" y2="52" />
            <line x1="75" y1="156" x2="125" y2="156" stroke="#8C6239" strokeWidth="1.6" />
            <line x1="75" y1="160" x2="125" y2="160" stroke="#8C6239" strokeWidth="1" />
            <line x1="100" y1="52" x2="100" y2="112" strokeDasharray="2 4" />
          </g>
        );
      case 'carpenter-pant':
        return (
          <g stroke="#1A1A1A" strokeWidth="1.25" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M72 42 H128 L132 168 H106 L100 94 L94 168 H68 Z" fill={colorHex} fillOpacity="0.14" />
            <line x1="72" y1="50" x2="128" y2="50" />
            <rect x="73" y="76" width="16" height="34" />
            <rect x="111" y="76" width="16" height="34" />
            <line x1="100" y1="50" x2="100" y2="74" />
          </g>
        );
      case 'stole':
        return (
          <g stroke="#1A1A1A" strokeWidth="1.25" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <rect x="74" y="40" width="52" height="122" fill={colorHex} fillOpacity="0.14" />
            <line x1="74" y1="54" x2="126" y2="54" strokeDasharray="3 3" />
            <line x1="74" y1="148" x2="126" y2="148" strokeDasharray="3 3" />
            <path d="M84 90 L100 74 L116 90 L100 106 Z" stroke="#1E3A5F" strokeWidth="1" />
            <path d="M84 114 L100 98 L116 114 L100 130 Z" stroke="#1E3A5F" strokeWidth="1" />
            <path d="M78 162 V170 M86 162 V170 M94 162 V170 M102 162 V170 M110 162 V170 M118 162 V170 M124 162 V170" />
          </g>
        );
      case 'tunic':
        return (
          <g stroke="#1A1A1A" strokeWidth="1.25" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M76 42 L90 38 C95 44 105 44 110 38 L124 42 L148 74 L134 86 L124 72 L126 164 L74 150 L76 72 L66 86 L52 74 Z" fill={colorHex} fillOpacity="0.14" />
            <line x1="100" y1="43" x2="100" y2="96" />
          </g>
        );
      case 'bandhgala':
      default:
        return (
          <g stroke="#1A1A1A" strokeWidth="1.25" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M72 44 L88 38 H112 L128 44 L152 68 L142 128 L130 124 L128 76 L128 164 H72 V76 L70 124 L58 128 L48 68 Z" fill={colorHex} fillOpacity="0.14" />
            <rect x="88" y="33" width="24" height="8" />
            <circle cx="100" cy="58" r="2" fill="#8C6239" stroke="none" />
            <circle cx="100" cy="76" r="2" fill="#8C6239" stroke="none" />
            <circle cx="100" cy="94" r="2" fill="#8C6239" stroke="none" />
            <circle cx="100" cy="112" r="2" fill="#8C6239" stroke="none" />
            <rect x="78" y="118" width="16" height="18" />
            <rect x="106" y="118" width="16" height="18" />
          </g>
        );
    }
  };

  return (
    <div
      className="relative w-full h-full bg-[#F3F0EA] flex flex-col items-center justify-center p-6 select-none overflow-hidden"
      role="img"
      aria-label={`${title} architectural garment plate`}
    >
      <div
        className="absolute inset-0 opacity-25 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, #D8D2C7 1px, transparent 1px), linear-gradient(to bottom, #D8D2C7 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />
      <svg viewBox="0 0 200 210" className="w-full max-w-[190px] h-auto relative z-10">
        {renderGarmentSilhouette()}
      </svg>
      <div className="relative z-10 mt-2 flex items-center gap-2 text-[11px] tracking-[0.14em] uppercase text-[#5C5852]">
        <span>Atelier Plate</span>
        {sku && (
          <>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{sku}</span>
          </>
        )}
      </div>
    </div>
  );
};
