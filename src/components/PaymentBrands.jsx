// Recognizable brand marks for Indian UPI apps, card networks, and major Indian banks

export function UpiAppLogo({ app }) {
  if (app === 'gpay') {
    return (
      <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="#FFFFFF" stroke="#E2E8F0" />
        <path
          d="M25.6 18.2c0-.6-.1-1.1-.2-1.6H18v3.1h4.3c-.2 1-.8 1.9-1.7 2.5v2h2.7c1.6-1.5 2.3-3.6 2.3-6z"
          fill="#4285F4"
        />
        <path
          d="M18 26c2.2 0 4.1-.7 5.4-2l-2.7-2c-.7.5-1.7.8-2.7.8-2.1 0-3.9-1.4-4.5-3.3h-2.8v2.1C12 24.2 14.8 26 18 26z"
          fill="#34A853"
        />
        <path
          d="M13.5 19.5c-.2-.5-.3-1-.3-1.5s.1-1 .3-1.5v-2.1h-2.8C10.2 15.5 9.9 16.7 9.9 18s.3 2.5.8 3.6l2.8-2.1z"
          fill="#FBBC05"
        />
        <path
          d="M18 13.2c1.2 0 2.3.4 3.1 1.2l2.3-2.3C22 10.8 20.1 10 18 10c-3.2 0-6 1.8-7.3 4.4l2.8 2.1c.6-1.9 2.4-3.3 4.5-3.3z"
          fill="#EA4335"
        />
      </svg>
    );
  }

  if (app === 'phonepe') {
    return (
      <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="#5F259F" />
        <text
          x="18"
          y="23"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="15"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          पे
        </text>
      </svg>
    );
  }

  if (app === 'paytm') {
    return (
      <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="#FFFFFF" stroke="#E2E8F0" />
        <rect x="4" y="11" width="28" height="14" rx="4" fill="#002970" />
        <text
          x="18"
          y="21"
          textAnchor="middle"
          fill="#00BAF2"
          fontSize="8.5"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          Paytm
        </text>
      </svg>
    );
  }

  if (app === 'bhim') {
    return (
      <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="#FFFFFF" stroke="#E2E8F0" />
        <polygon points="15,8 23,18 15,28 13,25 19,18 13,11" fill="#F47920" />
        <polygon points="19,8 27,18 19,28 17,25 23,18 17,11" fill="#00893D" />
      </svg>
    );
  }

  // Amazon Pay
  return (
    <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" aria-hidden="true">
      <rect width="36" height="36" rx="10" fill="#232F3E" />
      <text
        x="18"
        y="20"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="11"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, Inter, sans-serif"
      >
        pay
      </text>
      <path
        d="M11 24.5C15 27 21 27 25 24.5"
        stroke="#FF9900"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function CardNetworkLogo({ network }) {
  if (network === 'visa') {
    return (
      <svg viewBox="0 0 56 32" className="h-8 w-14 shrink-0" aria-label="Visa">
        <rect width="56" height="32" rx="6" fill="#FFFFFF" stroke="#DCE5F0" />
        <text
          x="28"
          y="21"
          textAnchor="middle"
          fill="#1A1F71"
          fontSize="13"
          fontWeight="900"
          fontStyle="italic"
          fontFamily="Inter, sans-serif"
        >
          VISA
        </text>
      </svg>
    );
  }

  if (network === 'mastercard') {
    return (
      <svg viewBox="0 0 56 32" className="h-8 w-14 shrink-0" aria-label="Mastercard">
        <rect width="56" height="32" rx="6" fill="#FFFFFF" stroke="#DCE5F0" />
        <circle cx="22" cy="16" r="8" fill="#EB001B" />
        <circle cx="34" cy="16" r="8" fill="#F79E1B" fillOpacity="0.88" />
      </svg>
    );
  }

  // RuPay
  return (
    <svg viewBox="0 0 56 32" className="h-8 w-14 shrink-0" aria-label="RuPay">
      <rect width="56" height="32" rx="6" fill="#FFFFFF" stroke="#DCE5F0" />
      <text
        x="26"
        y="20"
        textAnchor="middle"
        fill="#094C93"
        fontSize="10.5"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, Inter, sans-serif"
      >
        RuPay
      </text>
      <polygon points="44,10 49,16 44,22 44,18 46,16 44,14" fill="#F37021" />
    </svg>
  );
}

export const POPULAR_INDIAN_BANKS = [
  { code: 'SBI', name: 'State Bank of India', color: '#1D4ED8', short: 'SBI' },
  { code: 'HDFC', name: 'HDFC Bank', color: '#004C8F', short: 'HDFC' },
  { code: 'ICICI', name: 'ICICI Bank', color: '#D95D14', short: 'ICICI' },
  { code: 'AXIS', name: 'Axis Bank', color: '#97144D', short: 'AXIS' },
  { code: 'KOTAK', name: 'Kotak Mahindra Bank', color: '#DC2626', short: 'KOTAK' },
  { code: 'PNB', name: 'Punjab National Bank', color: '#9A1D41', short: 'PNB' },
];

export const ALL_INDIAN_BANKS = [
  'State Bank of India (SBI)',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Punjab National Bank (PNB)',
  'Bank of Baroda',
  'Canara Bank',
  'Union Bank of India',
  'Indian Bank',
  'Bank of India',
  'Central Bank of India',
  'Indian Overseas Bank',
  'UCO Bank',
  'Bank of Maharashtra',
  'Punjab & Sind Bank',
  'IndusInd Bank',
  'YES Bank',
  'IDFC FIRST Bank',
  'Federal Bank',
  'Bandhan Bank',
  'IDBI Bank',
  'RBL Bank',
  'South Indian Bank',
  'Karnataka Bank',
  'Karur Vysya Bank',
  'City Union Bank',
  'Tamilnad Mercantile Bank',
  'CSB Bank',
  'Jammu & Kashmir Bank',
  'AU Small Finance Bank',
  'Equitas Small Finance Bank',
  'Ujjivan Small Finance Bank',
  'DBS Bank India',
  'HSBC India',
  'Standard Chartered Bank India',
];
