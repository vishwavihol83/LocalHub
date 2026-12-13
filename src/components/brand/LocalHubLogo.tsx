import Link from 'next/link';

interface LocalHubLogoProps {
  href?: string;
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  darkText?: boolean;
}

export function LocalHubLogo({
  href = '/',
  size = 'md',
  showTagline = false,
  darkText = true,
}: LocalHubLogoProps) {
  const iconDim = size === 'sm' ? 32 : size === 'lg' ? 44 : 36;
  const textSize =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 group focus:outline-none"
      aria-label="LocalHub Home"
    >
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-200 group-hover:scale-105"
      >
        <rect width="40" height="40" rx="11" fill="#2457D6" />
        {/* Location Pin + Discovery Spark/Deal Tag */}
        <path
          d="M20 7.5C14.753 7.5 10.5 11.753 10.5 17C10.5 23.625 18.2 31.1 19.35 32.16C19.72 32.5 20.28 32.5 20.65 32.16C21.8 31.1 29.5 23.625 29.5 17C29.5 11.753 25.247 7.5 20 7.5Z"
          fill="#FFFFFF"
        />
        {/* Discovery Compass / Deal Spark Inside Pin */}
        <path
          d="M20 12.4L21.35 15.65L24.6 17L21.35 18.35L20 21.6L18.65 18.35L15.4 17L18.65 15.65L20 12.4Z"
          fill="#2457D6"
        />
        <circle cx="20" cy="17" r="1.4" fill="#14264B" />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={`${textSize} font-bold tracking-tight ${
            darkText ? 'text-[#14264B]' : 'text-white'
          }`}
        >
          Local<span className="text-[#2457D6]">Hub</span>
        </span>
        {showTagline && (
          <span
            className={`text-[11px] font-medium mt-0.5 ${
              darkText ? 'text-[#68748A]' : 'text-blue-100'
            }`}
          >
            Discover More. Save More. Live Local.
          </span>
        )}
      </div>
    </Link>
  );
}
