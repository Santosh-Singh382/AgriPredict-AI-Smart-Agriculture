export default function HeroIllustration() {
  return (
    <svg
      viewBox="0 0 600 500"
      className="h-auto w-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Smart agriculture illustration"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#dcfce7" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
        <linearGradient id="sun" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id="hill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#86efac" />
          <stop offset="100%" stopColor="#4ade80" />
        </linearGradient>
        <linearGradient id="hill2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
        <linearGradient id="soil" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#92400e" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
      </defs>

      <rect width="600" height="500" fill="url(#sky)" rx="32" />

      <circle cx="150" cy="90" r="42" fill="url(#sun)" />
      <circle cx="150" cy="90" r="60" stroke="#fbbf24" strokeWidth="2" opacity="0.4" />
      <circle cx="150" cy="90" r="80" stroke="#fbbf24" strokeWidth="2" opacity="0.2" />

      <path
        d="M-20 340 C 120 260, 240 300, 340 250 S 560 300, 640 240 L 640 500 L -20 500 Z"
        fill="url(#hill)"
      />
      <path
        d="M-20 400 C 140 330, 280 370, 400 320 S 580 360, 640 310 L 640 500 L -20 500 Z"
        fill="url(#hill2)"
        opacity="0.85"
      />

      <rect x="60" y="400" width="480" height="52" rx="14" fill="url(#soil)" />

      <g>
        <path d="M 90 400 v -26 c 0 -10 8 -18 18 -18 s 18 8 18 18 v 26" fill="#166534" />
        <path d="M 100 372 l -8 -16 M 108 372 l 0 -18 M 116 372 l 8 -16" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g>
        <path d="M 170 400 v -26 c 0 -10 8 -18 18 -18 s 18 8 18 18 v 26" fill="#15803d" />
        <path d="M 180 372 l -8 -16 M 188 372 l 0 -18 M 196 372 l 8 -16" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g>
        <path d="M 250 400 v -26 c 0 -10 8 -18 18 -18 s 18 8 18 18 v 26" fill="#166534" />
        <path d="M 260 372 l -8 -16 M 268 372 l 0 -18 M 276 372 l 8 -16" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g>
        <path d="M 330 400 v -26 c 0 -10 8 -18 18 -18 s 18 8 18 18 v 26" fill="#15803d" />
        <path d="M 340 372 l -8 -16 M 348 372 l 0 -18 M 356 372 l 8 -16" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g>
        <path d="M 410 400 v -26 c 0 -10 8 -18 18 -18 s 18 8 18 18 v 26" fill="#166534" />
        <path d="M 420 372 l -8 -16 M 428 372 l 0 -18 M 436 372 l 8 -16" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g>
        <path d="M 490 400 v -26 c 0 -10 8 -18 18 -18 s 18 8 18 18 v 26" fill="#15803d" />
        <path d="M 500 372 l -8 -16 M 508 372 l 0 -18 M 516 372 l 8 -16" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" />
      </g>

      <g>
        <rect x="380" y="120" width="160" height="64" rx="16" fill="white" opacity="0.95" />
        <rect x="392" y="132" width="10" height="10" rx="3" fill="#22c55e" />
        <text x="408" y="140" fontFamily="Poppins, sans-serif" fontSize="10" fontWeight="600" fill="#0f172a">
          Wheat Price
        </text>
        <text x="408" y="158" fontFamily="Poppins, sans-serif" fontSize="14" fontWeight="700" fill="#16a34a">
          ₹2,450 ↑ 4.2%
        </text>
        <path d="M 470 152 l 6 -5 l 4 3 l 6 -7" stroke="#16a34a" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      <g>
        <rect x="60" y="150" width="150" height="64" rx="16" fill="white" opacity="0.95" />
        <text x="80" y="176" fontFamily="Poppins, sans-serif" fontSize="10" fontWeight="600" fill="#0f172a">
          Best time to sell
        </text>
        <text x="80" y="196" fontFamily="Poppins, sans-serif" fontSize="13" fontWeight="700" fill="#047857">
          Next 12 days
        </text>
        <rect x="80" y="202" width="110" height="5" rx="3" fill="#e2e8f0" />
        <rect x="80" y="202" width="76" height="5" rx="3" fill="#10b981" />
      </g>

      <g>
        <rect x="240" y="96" width="120" height="52" rx="14" fill="#0f172a" opacity="0.92" />
        <text x="258" y="118" fontFamily="Poppins, sans-serif" fontSize="10" fontWeight="600" fill="#86efac">
          Accuracy
        </text>
        <text x="258" y="138" fontFamily="Poppins, sans-serif" fontSize="16" fontWeight="700" fill="white">
          94%
        </text>
      </g>

      <g>
        <path d="M 84 250 l 26 0" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
        <path d="M 92 262 l 30 0" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" opacity="0.35" />
        <path d="M 80 274 l 20 0" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" opacity="0.2" />
      </g>
    </svg>
  );
}
