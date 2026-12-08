import React from 'react';

interface PageFrameDecorationsProps {
  showBorder: boolean;
  showDecorations: boolean;
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
}

/**
 * Renders the optional peach border frame and organic corner/edge playful vectors
 * matching the reference TK Raport PDF template.
 */
export const PageFrameDecorations: React.FC<PageFrameDecorationsProps> = ({
  showBorder,
  showDecorations,
  marginTopMm,
  marginRightMm,
  marginBottomMm,
  marginLeftMm,
}) => {
  return (
    <>
      {showBorder && (
        <div
          className="pointer-events-none absolute z-10"
          style={{
            top: `${marginTopMm}mm`,
            right: `${marginRightMm}mm`,
            bottom: `${marginBottomMm}mm`,
            left: `${marginLeftMm}mm`,
            border: '1.5px solid #E5A978',
          }}
        />
      )}

      {showDecorations && (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          {/* 1. Top-Left Blue Organic Leaf Splash */}
          <svg
            viewBox="0 0 180 150"
            className="absolute -top-2 -left-2"
            style={{ width: '44mm', height: '37mm' }}
            aria-hidden="true"
          >
            <path
              d="M0,0 L122,0 C118,22 92,38 78,42 C96,35 128,32 136,48 C144,64 110,82 88,78 C110,88 122,112 104,122 C84,132 58,95 45,86 C42,108 26,136 6,134 C-4,133 0,90 0,0 Z"
              fill="#4E73A8"
            />
          </svg>

          {/* 2. Top-Right Lime Green Wave */}
          <svg
            viewBox="0 0 210 120"
            className="absolute top-0 right-0"
            style={{ width: '54mm', height: '31mm' }}
            aria-hidden="true"
          >
            <path
              d="M28,0 L210,0 L210,86 C188,92 172,72 155,66 C132,58 104,68 78,52 C52,36 44,18 28,0 Z"
              fill="#8DB944"
            />
          </svg>

          {/* 3. Left Upper-Middle Green 8-Point Asterisk */}
          <svg
            viewBox="0 0 100 100"
            className="absolute"
            style={{ top: '98mm', left: '4mm', width: '21mm', height: '21mm' }}
            aria-hidden="true"
          >
            <g transform="translate(50,50)" fill="#8DB944">
              <rect x="-7" y="-42" width="14" height="84" rx="5" />
              <rect x="-7" y="-42" width="14" height="84" rx="5" transform="rotate(45)" />
              <rect x="-7" y="-42" width="14" height="84" rx="5" transform="rotate(90)" />
              <rect x="-7" y="-42" width="14" height="84" rx="5" transform="rotate(135)" />
            </g>
          </svg>

          {/* 4. Right Upper-Middle Yellow Masking-Tape Brush Stroke */}
          <svg
            viewBox="0 0 130 50"
            className="absolute"
            style={{ top: '72mm', right: '4mm', width: '30mm', height: '11.5mm' }}
            aria-hidden="true"
          >
            <path
              d="M8,12 L116,4 L124,11 L119,19 L126,27 L118,37 L12,45 L4,36 L10,27 L3,19 Z"
              fill="#F0C42D"
            />
          </svg>

          {/* 5. Lower-Left Blue Wavy Squiggle (subtle, sits cleanly inside margin area) */}
          <svg
            viewBox="0 0 120 40"
            className="absolute"
            style={{ bottom: '98mm', left: '24mm', width: '24mm', height: '8mm', opacity: 0.92 }}
            aria-hidden="true"
          >
            <path
              d="M6,12 C12,28 28,28 36,12 C44,28 60,28 68,12 C76,28 92,28 102,12"
              fill="none"
              stroke="#4E73A8"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          {/* 6. Bottom-Left Golden Yellow Blob + Black Seed Ovals */}
          <svg
            viewBox="0 0 190 220"
            className="absolute bottom-0 left-0"
            style={{ width: '48mm', height: '56mm' }}
            aria-hidden="true"
          >
            <path
              d="M0,26 C22,22 36,42 42,68 C48,96 42,128 64,148 C86,168 122,158 148,176 C174,194 182,210 182,220 L0,220 Z"
              fill="#F0C42D"
            />
            <ellipse cx="42" cy="144" rx="7" ry="4" transform="rotate(-12 42 144)" fill="#1E1E1E" />
            <ellipse cx="64" cy="134" rx="7" ry="4" transform="rotate(8 64 134)" fill="#1E1E1E" />
            <ellipse cx="104" cy="136" rx="7" ry="4" transform="rotate(-15 104 136)" fill="#1E1E1E" />
            <ellipse cx="82" cy="154" rx="7" ry="4" transform="rotate(-8 82 154)" fill="#1E1E1E" />
            <ellipse cx="114" cy="158" rx="7" ry="4" transform="rotate(10 114 158)" fill="#1E1E1E" />
            <ellipse cx="64" cy="176" rx="8" ry="4.5" transform="rotate(14 64 176)" fill="#1E1E1E" />
            <ellipse cx="110" cy="180" rx="8" ry="4.5" transform="rotate(-10 110 180)" fill="#1E1E1E" />
          </svg>

          {/* 7. Right Lower-Middle Black Droplets */}
          <svg
            viewBox="0 0 40 70"
            className="absolute"
            style={{ bottom: '92mm', right: '0mm', width: '9mm', height: '16mm' }}
            aria-hidden="true"
          >
            <path d="M12,18 C8,28 14,34 18,26 C20,20 15,12 12,18 Z" fill="#1E1E1E" />
            <path d="M29,6 C25,18 32,26 36,16 C38,9 32,0 29,6 Z" fill="#1E1E1E" />
            <path d="M26,42 C22,55 30,63 34,53 C36,46 29,36 26,42 Z" fill="#1E1E1E" />
          </svg>

          {/* 8. Bottom-Right Coral Red Splash */}
          <svg
            viewBox="0 0 150 180"
            className="absolute bottom-0 right-0"
            style={{ width: '38mm', height: '46mm' }}
            aria-hidden="true"
          >
            <path
              d="M150,42 C130,36 118,54 124,78 C110,64 90,54 80,68 C70,82 94,104 102,116 C82,110 56,108 52,124 C48,140 80,148 92,152 C74,162 46,164 42,180 L150,180 Z"
              fill="#E63939"
            />
          </svg>
        </div>
      )}
    </>
  );
};

export const DefaultSchoolEmblem: React.FC<{ schoolName?: string }> = ({ schoolName }) => {
  return (
    <svg viewBox="0 0 120 120" className="w-full h-full" aria-label={schoolName || 'Logo Sekolah'}>
      <defs>
        <linearGradient id="emblemGreen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#166534" />
          <stop offset="100%" stopColor="#15803D" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill="url(#emblemGreen)" stroke="#E5E7EB" strokeWidth="3" />
      <circle cx="60" cy="60" r="46" fill="none" stroke="#FDE047" strokeWidth="1.5" strokeDasharray="3 2" />
      <circle cx="60" cy="60" r="36" fill="#FFFFFF" />
      {/* Open book & sprout motif */}
      <path d="M36,68 Q48,60 60,68 Q72,60 84,68 L84,78 Q72,70 60,78 Q48,70 36,78 Z" fill="#15803D" />
      <path d="M60,65 L60,42" stroke="#166534" strokeWidth="3" strokeLinecap="round" />
      <path d="M60,52 C48,48 44,36 52,32 C58,34 60,44 60,52 Z" fill="#84CC16" />
      <path d="M60,48 C72,44 76,32 68,28 C62,30 60,40 60,48 Z" fill="#22C55E" />
      <circle cx="60" cy="24" r="4" fill="#FACC15" />
    </svg>
  );
};
