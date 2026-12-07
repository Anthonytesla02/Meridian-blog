import { useState } from 'react';

interface ResponsiveImageProps {
  src: string;
  webpSrc?: string;
  avifSrc?: string;
  alt: string;
  aspect?: '16/9' | '4/3' | '1/1';
  width?: number;
  height?: number;
  priority?: boolean;
  className?: string;
  sizes?: string;
}

const ASPECT_CLASSES: Record<'16/9' | '4/3' | '1/1', string> = {
  '16/9': 'aspect-video',
  '4/3': 'aspect-[4/3]',
  '1/1': 'aspect-square',
};

export function ResponsiveImage({
  src,
  webpSrc,
  avifSrc,
  alt,
  aspect = '4/3',
  width = 1200,
  height = 900,
  priority = false,
  className = '',
  sizes = '(max-width: 768px) 100vw, 50vw',
}: ResponsiveImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${ASPECT_CLASSES[aspect]} w-full bg-[#EBE6DF] border border-[#E5E0D8] flex flex-col items-center justify-center p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="font-serif text-lg text-[#57534E] italic">Meridian Review Archive</span>
        <span className="text-xs text-[#78716C] mt-1 line-clamp-2 max-w-xs">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`${ASPECT_CLASSES[aspect]} w-full overflow-hidden bg-[#EBE6DF] ${className}`}>
      <picture className="block w-full h-full">
        {avifSrc ? <source srcSet={avifSrc} type="image/avif" sizes={sizes} /> : null}
        {webpSrc ? <source srcSet={webpSrc} type="image/webp" sizes={sizes} /> : null}
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          sizes={sizes}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding={priority ? 'sync' : 'async'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      </picture>
    </div>
  );
}
