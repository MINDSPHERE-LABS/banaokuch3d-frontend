import React from 'react';
import logoPng from '../assets/logo.png';

interface BrandLogoProps {
  className?: string;
  alt?: string;
}

/**
 * Renders the Banaokuch3D navbar wordmark with a masked left-to-right flash sweep.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = 'h-5 sm:h-6 md:h-7 w-auto max-w-[148px] sm:max-w-[185px] md:max-w-[210px] object-contain',
  alt = 'Banaokuch3D'
}) => {
  return (
    <div className="relative inline-flex items-center overflow-hidden select-none">
      <img src={logoPng} alt={alt} className={className} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          WebkitMaskImage: `url(${logoPng})`,
          maskImage: `url(${logoPng})`,
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskSize: 'contain',
          maskSize: 'contain',
          WebkitMaskPosition: 'center',
          maskPosition: 'center',
        }}
      >
        <span className="logo-flash-ltr-beam absolute inset-y-0 left-0 w-[48%]" />
      </span>
    </div>
  );
};
