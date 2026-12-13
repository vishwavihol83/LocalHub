import type { AvatarPreference, AvatarType } from './types';

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_AVATAR_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
] as const;

export const DEFAULT_AVATAR_OPTIONS: Array<{
  id: AvatarPreference;
  label: string;
  description: string;
  url: string;
  fallbackUrl: string;
}> = [
  {
    id: 'female',
    label: 'Female Avatar',
    description: 'Professional Indian female studio portrait',
    url: '/avatars/female.png',
    fallbackUrl: '/avatars/female-fallback.svg',
  },
  {
    id: 'male',
    label: 'Male Avatar',
    description: 'Professional Indian male studio portrait',
    url: '/avatars/male.png',
    fallbackUrl: '/avatars/male-fallback.svg',
  },
  {
    id: 'neutral',
    label: 'Neutral Avatar',
    description: 'Minimalist gender-neutral studio avatar',
    url: '/avatars/neutral.png',
    fallbackUrl: '/avatars/neutral-fallback.svg',
  },
];

export function getDefaultAvatarUrl(preference: AvatarPreference): string {
  const match = DEFAULT_AVATAR_OPTIONS.find((opt) => opt.id === preference);
  return match ? match.url : '/avatars/neutral.png';
}

export function getFallbackAvatarUrl(preference: AvatarPreference): string {
  const match = DEFAULT_AVATAR_OPTIONS.find((opt) => opt.id === preference);
  return match ? match.fallbackUrl : '/avatars/neutral-fallback.svg';
}

export function isValidAvatarPreference(value: string): value is AvatarPreference {
  return value === 'female' || value === 'male' || value === 'neutral';
}

export function isValidAvatarType(value: string): value is AvatarType {
  return (
    value === 'female' ||
    value === 'male' ||
    value === 'neutral' ||
    value === 'uploaded'
  );
}
