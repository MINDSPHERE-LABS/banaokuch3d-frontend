import React from 'react';
import { getImageUrl, isVideoUrl } from '../utils/image';

interface ProductMediaProps {
  src?: string | null;
  alt: string;
  className?: string;
  mode?: 'preview' | 'player' | 'thumb';
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
  onError?: React.ReactEventHandler<HTMLImageElement>;
}

export const ProductMedia: React.FC<ProductMediaProps> = ({
  src,
  alt,
  className = '',
  mode = 'preview',
  loading = 'lazy',
  decoding = 'async',
  fetchPriority = 'auto',
  onError
}) => {
  const resolved = getImageUrl(src);

  if (isVideoUrl(src)) {
    if (mode === 'thumb') {
      return (
        <div className="relative w-full h-full flex items-center justify-center bg-black">
          <video
            src={resolved}
            muted
            playsInline
            preload="metadata"
            className={className}
          />
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="w-5 h-5 rounded-full bg-black/65 text-white text-[9px] flex items-center justify-center shadow">
              ▶
            </span>
          </span>
        </div>
      );
    }

    return (
      <video
        src={resolved}
        autoPlay
        loop
        muted={mode !== 'player'}
        controls={mode === 'player'}
        playsInline
        className={className}
        onClick={mode === 'player' ? (e) => e.stopPropagation() : undefined}
      />
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      onError={onError}
      className={className}
    />
  );
};
