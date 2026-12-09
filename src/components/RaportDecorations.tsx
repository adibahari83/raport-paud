import React from 'react';
import { DEFAULT_PAGE_DECORATION_URL, DEFAULT_SCHOOL_LOGO_URL } from '../types/raport';

interface PageFrameDecorationsProps {
  showBorder: boolean;
  showDecorations: boolean;
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
}

/**
 * Renders the uploaded full-page ornament background strictly behind tables/text (z-0)
 * and the optional peach border frame (z-[5]), while content stays above at z-10.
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
      {showDecorations && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <img
            src={DEFAULT_PAGE_DECORATION_URL}
            alt=""
            aria-hidden="true"
            loading="eager"
            decoding="sync"
            className="w-full h-full object-fill select-none"
          />
        </div>
      )}

      {showBorder && (
        <div
          className="pointer-events-none absolute z-[5]"
          style={{
            top: `${marginTopMm}mm`,
            right: `${marginRightMm}mm`,
            bottom: `${marginBottomMm}mm`,
            left: `${marginLeftMm}mm`,
            border: '1.5px solid #E5A978',
          }}
        />
      )}
    </>
  );
};

export const DefaultSchoolEmblem: React.FC<{ schoolName?: string }> = ({ schoolName }) => {
  return (
    <img
      src={DEFAULT_SCHOOL_LOGO_URL}
      alt={schoolName ? `Logo ${schoolName}` : 'Logo Sekolah'}
      className="w-full h-full object-contain rounded-full"
      referrerPolicy="no-referrer"
    />
  );
};
