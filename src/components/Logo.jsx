export default function Logo({ light = false, size = 'md' }) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-10 w-10' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        className={`${iconSize} shrink-0`}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="10" fill={light ? '#1D63DC' : '#1557CC'} />
        <path
          d="M11 13C11 10.7909 12.7909 9 15 9H25C27.2091 9 29 10.7909 29 13V23C29 25.2091 27.2091 27 25 27H15C12.7909 27 11 25.2091 11 23V13Z"
          fill="#0B2B6B"
        />
        <rect x="14" y="12.5" width="12" height="6.5" rx="1.8" fill="#FFFFFF" />
        <circle cx="15.5" cy="23" r="1.6" fill="#FFFFFF" />
        <circle cx="24.5" cy="23" r="1.6" fill="#FFFFFF" />
        <path
          d="M14.5 27L11.5 31.5M25.5 27L28.5 31.5M13 30.2H27"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span
          className={`font-display ${textSize} font-extrabold tracking-tight ${
            light ? 'text-white' : 'text-slate-900'
          }`}
        >
          Rail<span className={light ? 'text-[#93C5FD]' : 'text-[#1557CC]'}>Book</span>
        </span>
        {size !== 'sm' && (
          <span
            className={`mt-0.5 text-[11px] font-medium ${
              light ? 'text-blue-200' : 'text-slate-500'
            }`}
          >
            Your Journey Starts Here
          </span>
        )}
      </span>
    </span>
  );
}
