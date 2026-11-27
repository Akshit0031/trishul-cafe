import React from 'react';

export function TrishulLeafEmblem({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M20 35V9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M20 6C17.5 11.5 17.5 16.5 20 20C22.5 16.5 22.5 11.5 20 6Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M11 11C10.5 16.5 13.5 21 20 22.5C18.5 16.5 15 13 11 11Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M29 11C29.5 16.5 26.5 21 20 22.5C21.5 16.5 25 13 29 11Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M14 29C16 28 18 28 20 29C22 30 24 30 26 29"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function FloatingLeavesOverlay() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 80 80"
        className="animate-leaf-slow absolute top-24 left-[8%] w-12 h-12 text-[#A3B18A]/45"
        fill="currentColor"
      >
        <path d="M16 62C18 34 38 18 64 14C60 40 44 58 16 62ZM16 62L42 36" />
      </svg>
      <svg
        viewBox="0 0 80 80"
        className="animate-leaf-reverse absolute top-40 right-[10%] w-10 h-10 text-[#C4A46B]/40"
        fill="currentColor"
      >
        <path d="M62 18C38 20 20 38 16 62C42 58 58 42 62 18Z" />
      </svg>
      <svg
        viewBox="0 0 80 80"
        className="animate-leaf-slow absolute bottom-24 left-[18%] w-9 h-9 text-[#F8F5EC]/25"
        fill="currentColor"
      >
        <path d="M18 24C40 20 58 34 62 56C40 58 22 44 18 24Z" />
      </svg>
    </div>
  );
}

export function DietaryIndicator({ isVeg }: { isVeg: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#765C48] shrink-0"
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
    >
      <span
        className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border ${
          isVeg ? 'border-[#2D6A4F]' : 'border-[#8C3B2B]'
        }`}
        aria-hidden="true"
      >
        {isVeg ? (
          <span className="w-1.5 h-1.5 rounded-full bg-[#2D6A4F]" />
        ) : (
          <span className="w-0 h-0 border-l-[3.5px] border-r-[3.5px] border-b-[6px] border-l-transparent border-r-transparent border-b-[#8C3B2B]" />
        )}
      </span>
      <span>{isVeg ? 'Veg' : 'Non-Veg'}</span>
    </span>
  );
}

export function EmptyCartIllustration() {
  return (
    <svg
      viewBox="0 0 140 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-32 h-28 mx-auto text-[#243D30]"
      aria-hidden="true"
    >
      <ellipse cx="70" cy="96" rx="44" ry="8" fill="#E9DFC9" />
      <path
        d="M42 54H94V72C94 84 83 92 68 92C53 92 42 84 42 72V54Z"
        stroke="currentColor"
        strokeWidth="1.75"
        fill="#F8F5EC"
      />
      <path
        d="M94 59H101C106 59 109 62.5 109 67C109 71.5 106 75 101 75H94"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M64 42C61 36 63 29 68 24C71 31 69 37 64 42Z"
        stroke="#A3B18A"
        strokeWidth="1.6"
        fill="#A3B18A"
        fillOpacity="0.3"
      />
      <path
        d="M73 43C74 37 78 33 83 31C82 37 79 41 73 43Z"
        stroke="#C4A46B"
        strokeWidth="1.6"
        fill="#C4A46B"
        fillOpacity="0.25"
      />
    </svg>
  );
}
