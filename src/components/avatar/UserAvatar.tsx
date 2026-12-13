'use client';

import { useState } from 'react';
import { getFallbackAvatarUrl } from '@/lib/avatars';
import type { AvatarPreference } from '@/lib/types';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  preference?: AvatarPreference;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-7 h-7',
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-14 h-14',
  xl: 'w-24 h-24',
};

export function UserAvatar({
  src,
  name,
  preference = 'neutral',
  size = 'md',
  className = '',
}: UserAvatarProps) {
  const fallback = getFallbackAvatarUrl(preference);
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  const primarySrc = src || fallback;
  const displaySrc = erroredSrc === primarySrc ? fallback : primarySrc;
  const isLoaded = loadedSrc === displaySrc;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden border border-[#E8EDF5] bg-[#EEF4FF] ${SIZE_MAP[size]} ${className}`}
    >
      {!isLoaded && (
        <span
          className="absolute inset-0 animate-pulse bg-[#EEF4FF]"
          aria-hidden="true"
        />
      )}
      <img
        src={displaySrc}
        alt={name ? `${name} profile avatar` : 'User avatar'}
        onLoad={() => setLoadedSrc(displaySrc)}
        onError={() => {
          setLoadedSrc(displaySrc);
          if (displaySrc !== fallback) {
            setErroredSrc(primarySrc);
          }
        }}
        className={`h-full w-full object-cover transition-opacity duration-200 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
