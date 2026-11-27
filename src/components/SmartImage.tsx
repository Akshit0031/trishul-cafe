import React, { useState } from 'react';
import { Leaf } from 'lucide-react';
import type { ImageKey } from '../shared/types';
import { ASSET_MAP } from '../utils/assets';

interface SmartImageProps {
  imageKey: ImageKey;
  altOverride?: string;
  className?: string;
  priority?: boolean;
}

export function SmartImage({
  imageKey,
  altOverride,
  className = 'w-full h-full object-cover',
  priority = false,
}: SmartImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const spec = ASSET_MAP[imageKey] ?? ASSET_MAP.coffee_kulhad;

  if (errored) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#E9DFC9] to-[#D9CCB0] flex flex-col items-center justify-center p-4 text-center text-[#243D30]">
        <Leaf className="w-7 h-7 text-[#765C48] mb-2" aria-hidden="true" />
        <span className="font-display text-base font-semibold">
          {altOverride ?? spec.alt}
        </span>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#E9DFC9]">
      {!loaded && (
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#E9DFC9] via-[#F0E9D8] to-[#E2D6BC] animate-pulse"
          aria-hidden="true"
        />
      )}
      <img
        src={spec.src}
        alt={altOverride ?? spec.alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setErrored(true)}
        style={{ objectPosition: spec.objectPosition ?? 'center center' }}
        className={`${className} transition-opacity duration-500 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
