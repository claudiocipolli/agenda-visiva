/** Il marchio: due carte dell'agenda, quella davanti con un sole che sorride. Stesso disegno dell'icona. */
export function Marchio() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect x="26" y="14" width="62" height="62" rx="15" fill="#b99bf2" transform="rotate(12 57 45)" />
      <rect x="11" y="23" width="66" height="66" rx="16" fill="#fff" />
      <g stroke="#ffc53a" strokeWidth="6" strokeLinecap="round">
        <path d="M44 32v4M44 76v4M20 56h4M64 56h4M27 39l3 3M58 70l3 3M61 39l-3 3M30 70l-3 3" />
      </g>
      <circle cx="44" cy="56" r="15" fill="#ffc53a" />
      <path d="M37.500 58c2 6 11 6 13 0" fill="none" stroke="#3b2068" strokeWidth="3.200" strokeLinecap="round" />
      <circle cx="39" cy="52" r="2" fill="#3b2068" /><circle cx="49" cy="52" r="2" fill="#3b2068" />
    </svg>
  );
}

const tratto = {
  viewBox: "0 0 64 64", fill: "none", stroke: "#2a1650", strokeWidth: 3,
  strokeLinecap: "round", strokeLinejoin: "round",
} as const;

/** Una giornata in quattro carte: sveglia, scuola, gioco, nanna. Disegni originali dell'app. */
export function Striscia() {
  return (
    <div className="striscia" aria-hidden="true">
      <span>
        <svg {...tratto}>
          <path d="M32 7v6M32 51v6M7 32h6M51 32h6M14.300 14.300l4.300 4.300M45.400 45.400l4.300 4.300M49.700 14.300l-4.300 4.300M18.600 45.400l-4.300 4.300" />
          <circle cx="32" cy="32" r="13" fill="#ffc53a" />
          <path d="M26.500 34.500c2 4.500 9 4.500 11 0M28 29v.1M36 29v.1" />
        </svg>
      </span>
      <span>
        <svg {...tratto}>
          <path d="M24 15v-2a8 8 0 0 1 16 0v2" />
          <path d="M14 30a17 17 0 0 1 36 0v21a5 5 0 0 1-5 5H19a5 5 0 0 1-5-5Z" fill="#f4775e" />
          <path d="M22 40h20v16H22Z" fill="#ffd9cf" />
          <path d="M22 47h20M25 27h14" />
        </svg>
      </span>
      <span>
        <svg {...tratto}>
          <circle cx="32" cy="32" r="24" fill="#fff" />
          <path d="M32 8a24 24 0 0 1 20.800 12C42 21 35 26 32 32 30 24 29 16 32 8Z" fill="#4fb286" />
          <path d="M52.800 44A24 24 0 0 1 32 56c-5-9-5-17 0-24 6 6 13 11 20.800 12Z" fill="#ffc53a" />
          <path d="M11.200 20A24 24 0 0 0 11.200 44C16 36 23 32 32 32c-7-2-16-6-20.800-12Z" fill="#8d63d9" />
        </svg>
      </span>
      <span>
        <svg {...tratto}>
          <path d="M39 9a24 24 0 1 0 16 33A20 20 0 0 1 39 9Z" fill="#ffe08a" />
          <path d="M20 34c1.500 2 4.500 2 6 0M31 40c1 2.500 4 3 6 1.500" />
          <path d="M50 14v8M46 18h8" />
        </svg>
      </span>
    </div>
  );
}
