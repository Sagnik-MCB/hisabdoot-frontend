interface ShieldProps {
  size?: number;
  className?: string;
}

/**
 * HisabDoot shield SVG logo component.
 * Renders the brand shield with ledger lines and ₹ symbol.
 */
export default function Shield({ size = 44, className = '' }: ShieldProps) {
  // Maintain aspect ratio: original viewBox 100 × 116
  const width = Math.round((size * 100) / 116);

  return (
    <svg
      width={width}
      height={size}
      viewBox="0 0 100 116"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="HisabDoot shield"
      role="img"
    >
      {/* Outer shield */}
      <path
        d="M50 2L6 18V54C6 79.4 25.2 103 50 110C74.8 103 94 79.4 94 54V18L50 2Z"
        fill="#08765D"
      />
      {/* Middle shield layer */}
      <path
        d="M50 10L13 24V54C13 75.8 29.4 96.2 50 103C70.6 96.2 87 75.8 87 54V24L50 10Z"
        fill="#B9F0D8"
      />
      {/* Inner white shield */}
      <path
        d="M50 18L20 30V54C20 72.4 33.2 89.4 50 96C66.8 89.4 80 72.4 80 54V30L50 18Z"
        fill="#FBFBFB"
      />
      {/* Horizontal ledger lines */}
      <line x1="30" y1="45" x2="70" y2="45" stroke="#08765D" strokeWidth="3" strokeLinecap="round" />
      <line x1="30" y1="55" x2="70" y2="55" stroke="#08765D" strokeWidth="3" strokeLinecap="round" />
      <line x1="30" y1="65" x2="70" y2="65" stroke="#08765D" strokeWidth="3" strokeLinecap="round" />
      {/* ₹ curve — stylized top arc */}
      <path
        d="M36 38 Q36 32 50 32 Q64 32 64 38 Q64 44 50 44"
        stroke="#08765D"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      {/* Diagonal slash through the ₹ stem */}
      <path
        d="M38 72L58 36"
        stroke="#08765D"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
