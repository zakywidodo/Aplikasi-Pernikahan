export function WeddingHeroIllustration() {
  return (
    <svg viewBox="0 0 280 145" className="w-60 h-auto mx-auto" fill="none">
      <ellipse cx="140" cy="82" rx="108" ry="58" fill="#F2ECE0" opacity="0.8" />
      {/* Botanical leaves left */}
      <path d="M58 118C44 98 40 74 44 52" stroke="#537563" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="38" cy="78" rx="9" ry="4.5" transform="rotate(-30 38 78)" fill="#789986" />
      <ellipse cx="48" cy="64" rx="8" ry="4" transform="rotate(20 48 64)" fill="#789986" />
      <ellipse cx="46" cy="95" rx="9" ry="4.5" transform="rotate(-25 46 95)" fill="#96B2A2" />
      {/* Calendar */}
      <rect x="64" y="34" width="70" height="72" rx="10" fill="#FFFFFF" stroke="#B6C0B9" strokeWidth="2" />
      <path d="M64 52h70" stroke="#D8D2C5" strokeWidth="1.5" />
      <circle cx="80" cy="34" r="3.5" fill="#7D8F84" />
      <circle cx="96" cy="34" r="3.5" fill="#7D8F84" />
      <circle cx="112" cy="34" r="3.5" fill="#7D8F84" />
      <path
        d="M99 70c-3.5-4.5-10-1.5-10 3.5 0 4.5 10 10.5 10 10.5s10-6 10-10.5c0-5-6.5-8-10-3.5z"
        stroke="#C8A25F"
        strokeWidth="2.2"
        fill="#FAF2E4"
      />
      {/* Budget pad */}
      <rect x="148" y="24" width="68" height="84" rx="10" transform="rotate(8 148 24)" fill="#FFFFFF" stroke="#B6C0B9" strokeWidth="2" />
      <text x="158" y="45" fill="#537563" fontSize="11" fontWeight="700" transform="rotate(8 158 45)">
        Budget
      </text>
      <path d="M156 58h34M154 71h34M152 84h34" stroke="#D8D2C5" strokeWidth="2" strokeLinecap="round" />
      <path d="M194 59l3 3 5-6M192 72l3 3 5-6M190 85l3 3 5-6" stroke="#355847" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Pen */}
      <path d="M236 36l-18 76-5 11 10-7 18-76-5-4z" fill="#537563" stroke="#355847" strokeWidth="1.5" />
      {/* Intertwined Gold Rings */}
      <circle cx="123" cy="108" r="19" stroke="#C8A25F" strokeWidth="6" fill="none" />
      <circle cx="123" cy="108" r="19" stroke="#EED6A3" strokeWidth="2" fill="none" />
      <circle cx="148" cy="108" r="19" stroke="#C8A25F" strokeWidth="6" fill="none" />
      <circle cx="148" cy="108" r="19" stroke="#EED6A3" strokeWidth="2" fill="none" />
      {/* Blossom */}
      <circle cx="176" cy="117" r="7" fill="#F9EFE0" stroke="#D6C29F" strokeWidth="1.5" />
      <circle cx="176" cy="117" r="2.5" fill="#C8A25F" />
    </svg>
  );
}

export function WeddingRingsBadge({ className = 'w-24 h-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 90" className={className} fill="none">
      <path d="M22 62C14 48 14 30 22 18" stroke="#6E8E7B" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="14" cy="40" rx="6" ry="3.5" transform="rotate(-30 14 40)" fill="#89A896" />
      <ellipse cx="22" cy="26" rx="5.5" ry="3" transform="rotate(20 22 26)" fill="#89A896" />
      <path d="M98 62C106 48 106 30 98 18" stroke="#6E8E7B" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="106" cy="40" rx="6" ry="3.5" transform="rotate(30 106 40)" fill="#89A896" />
      <ellipse cx="98" cy="26" rx="5.5" ry="3" transform="rotate(-20 98 26)" fill="#89A896" />
      <circle cx="48" cy="48" r="20" stroke="#C8A25F" strokeWidth="6" />
      <circle cx="48" cy="48" r="20" stroke="#F1DCAC" strokeWidth="2" />
      <circle cx="72" cy="48" r="20" stroke="#C8A25F" strokeWidth="6" />
      <circle cx="72" cy="48" r="20" stroke="#F1DCAC" strokeWidth="2" />
      <circle cx="88" cy="64" r="6" fill="#FAF0DE" stroke="#D5BC8C" strokeWidth="1.5" />
      <circle cx="88" cy="64" r="2" fill="#C8A25F" />
    </svg>
  );
}
