/**
 * Lightweight (~3 KB) pure SVG + GPU-only CSS animation of a friendly person
 * washing clothes next to a spinning front-load washer. Zero external assets.
 */
export default function WashingScene({ compact = false, className = '' }) {
  if (compact) {
    return (
      <svg
        viewBox="0 0 88 88"
        className={`w-14 h-14 shrink-0 ${className}`}
        role="img"
        aria-label="Washing clothes animation"
      >
        <defs>
          <clipPath id="compactDrumClip">
            <circle cx="44" cy="48" r="21" />
          </clipPath>
        </defs>
        <rect x="12" y="10" width="64" height="70" rx="14" fill="#e0f2fe" stroke="#0891b2" strokeWidth="2.5" />
        <rect x="12" y="10" width="64" height="16" rx="10" fill="#0e7490" />
        <circle cx="25" cy="18" r="3" fill="#34d399" />
        <circle cx="35" cy="18" r="3" fill="#fbbf24" />
        <rect x="52" y="15" width="14" height="6" rx="3" fill="#bae6fd" />
        <circle cx="44" cy="48" r="24" fill="#0f172a" stroke="#06b6d4" strokeWidth="3" />
        <g clipPath="url(#compactDrumClip)">
          <rect x="20" y="25" width="48" height="48" fill="#083344" />
          <g className="anim-drum-fast">
            <path d="M22 50 Q33 42 44 50 T66 50 L66 74 L22 74 Z" fill="#06b6d4" opacity="0.85" />
            <rect x="33" y="34" width="16" height="11" rx="4" fill="#f8fafc" transform="rotate(-18 41 39)" />
            <rect x="44" y="47" width="14" height="10" rx="4" fill="#818cf8" transform="rotate(24 51 52)" />
            <circle cx="34" cy="54" r="5" fill="#fbbf24" opacity="0.9" />
          </g>
        </g>
        <circle cx="44" cy="48" r="21" fill="none" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="2" />
        <circle cx="28" cy="28" r="3.5" fill="#67e8f9" className="anim-bubble-1" />
        <circle cx="62" cy="26" r="2.8" fill="#a5f3fc" className="anim-bubble-2" />
      </svg>
    );
  }

  return (
    <div
      className={`rounded-3xl bg-white/10 glass-card border border-white/20 p-4 sm:p-5 shadow-2xl ${className}`}
    >
      <svg
        viewBox="0 0 380 235"
        className="w-full h-auto block"
        role="img"
        aria-label="Person happily washing clothes in Roadside Laundry machine"
      >
        <defs>
          <linearGradient id="wallGlow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0f2f4a" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#0b1f33" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="machineBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#dbeafe" />
          </linearGradient>
          <linearGradient id="shirtGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#06b6d4" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <clipPath id="heroDrumClip">
            <circle cx="242" cy="142" r="44" />
          </clipPath>
        </defs>

        {/* Backdrop card */}
        <rect x="0" y="0" width="380" height="235" rx="22" fill="url(#wallGlow)" />
        {/* Floor line */}
        <rect x="0" y="206" width="380" height="29" rx="0" fill="#061423" opacity="0.7" />
        <line x1="20" y1="206" x2="360" y2="206" stroke="#38bdf8" strokeOpacity="0.28" strokeWidth="1.5" />

        {/* Shelf with detergent bottles */}
        <rect x="292" y="54" width="66" height="6" rx="3" fill="#334155" />
        <rect x="302" y="30" width="16" height="24" rx="4" fill="#34d399" />
        <rect x="306" y="25" width="8" height="5" rx="1.5" fill="#ecfdf5" />
        <rect x="326" y="34" width="20" height="20" rx="5" fill="#818cf8" />
        <rect x="331" y="29" width="10" height="5" rx="1.5" fill="#eef2ff" />

        {/* Sparkles */}
        <path
          d="M174 44 L177 52 L185 55 L177 58 L174 66 L171 58 L163 55 L171 52 Z"
          fill="#67e8f9"
          className="anim-sparkle-1"
        />
        <path
          d="M342 86 L344 92 L350 94 L344 96 L342 102 L340 96 L334 94 L340 92 Z"
          fill="#fde047"
          className="anim-sparkle-2"
        />

        {/* Rising soap bubbles */}
        <circle cx="204" cy="96" r="6" fill="#a5f3fc" fillOpacity="0.65" className="anim-bubble-1" />
        <circle cx="222" cy="84" r="4.5" fill="#67e8f9" fillOpacity="0.7" className="anim-bubble-2" />
        <circle cx="268" cy="88" r="5.5" fill="#cffafe" fillOpacity="0.6" className="anim-bubble-3" />

        {/* Front-Load Washing Machine */}
        <g>
          {/* Machine feet */}
          <rect x="190" y="202" width="16" height="7" rx="3" fill="#475569" />
          <rect x="278" y="202" width="16" height="7" rx="3" fill="#475569" />
          {/* Body */}
          <rect x="180" y="64" width="124" height="140" rx="18" fill="url(#machineBody)" stroke="#94a3b8" strokeWidth="1.5" />
          {/* Control panel */}
          <rect x="180" y="64" width="124" height="30" rx="16" fill="#0e7490" />
          <rect x="180" y="80" width="124" height="14" fill="#0e7490" />
          <rect x="192" y="72" width="32" height="14" rx="4" fill="#e0f2fe" />
          <circle cx="242" cy="79" r="7" fill="#f8fafc" stroke="#38bdf8" strokeWidth="2" />
          <circle cx="266" cy="79" r="3.5" fill="#34d399" />
          <circle cx="279" cy="79" r="3.5" fill="#fbbf24" />
          <circle cx="292" cy="79" r="3.5" fill="#f472b6" />

          {/* Outer Door Ring */}
          <circle cx="242" cy="142" r="50" fill="#0f172a" stroke="#06b6d4" strokeWidth="4" />

          {/* Spinning Drum Interior */}
          <g clipPath="url(#heroDrumClip)">
            <rect x="196" y="96" width="92" height="92" fill="#083344" />
            {/* Sloshing water */}
            <g className="anim-water">
              <path
                d="M180 148 Q202 136 226 148 T272 148 T312 148 L312 198 L180 198 Z"
                fill="#06b6d4"
                opacity="0.72"
              />
            </g>
            {/* Tumbling clothes inside drum */}
            <g className="anim-drum">
              <rect x="218" y="114" width="28" height="18" rx="7" fill="#f8fafc" transform="rotate(-18 232 123)" />
              <rect x="242" y="142" width="26" height="18" rx="7" fill="#818cf8" transform="rotate(22 255 151)" />
              <rect x="212" y="150" width="22" height="15" rx="6" fill="#34d399" transform="rotate(34 223 158)" />
              <circle cx="256" cy="120" r="8" fill="#fbbf24" opacity="0.92" />
              <circle cx="236" cy="136" r="4" fill="#e0f2fe" opacity="0.85" />
              <circle cx="250" cy="162" r="3.5" fill="#cffafe" opacity="0.85" />
            </g>
          </g>
          {/* Glass reflection arc */}
          <path
            d="M214 114 A 40 40 0 0 1 258 106"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.4"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {/* Door handle */}
          <rect x="278" y="132" width="7" height="20" rx="3.5" fill="#94a3b8" />
        </g>

        {/* Laundry Basket */}
        <g>
          <path d="M22 170 L68 170 L61 206 L29 206 Z" fill="#f59e0b" />
          <path d="M18 166 L72 166 L70 174 L20 174 Z" fill="#fbbf24" rx="4" />
          <line x1="33" y1="176" x2="35" y2="201" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="45" y1="176" x2="45" y2="201" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="57" y1="176" x2="55" y2="201" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
          {/* Folded clothes peeking out */}
          <ellipse cx="42" cy="164" rx="16" ry="8" fill="#e0f2fe" />
          <ellipse cx="52" cy="162" rx="11" ry="7" fill="#c084fc" />
        </g>

        {/* Friendly Person Washing Clothes */}
        <g className="anim-bob">
          {/* Legs */}
          <rect x="97" y="168" width="14" height="34" rx="7" fill="#1e293b" />
          <rect x="116" y="168" width="14" height="34" rx="7" fill="#1e293b" />
          {/* Shoes */}
          <rect x="94" y="198" width="22" height="9" rx="4.5" fill="#06b6d4" />
          <rect x="115" y="198" width="22" height="9" rx="4.5" fill="#06b6d4" />
          {/* Torso */}
          <path d="M88 122 C88 112 96 106 108 106 L124 106 C136 106 142 114 142 126 L138 172 L90 172 Z" fill="url(#shirtGrad)" />
          {/* Apron */}
          <path d="M98 124 L132 124 L134 176 L96 176 Z" fill="#f8fafc" opacity="0.92" />
          <rect x="108" y="140" width="14" height="10" rx="2" fill="#e0f2fe" />
          {/* Left resting arm */}
          <path d="M92 120 Q72 138 66 156" fill="none" stroke="#f1c27d" strokeWidth="11" strokeLinecap="round" />
          {/* Animated washing arm holding a crisp shirt */}
          <g className="anim-arm">
            <path d="M134 118 Q156 124 176 116" fill="none" stroke="#f1c27d" strokeWidth="11" strokeLinecap="round" />
            {/* Fresh white towel / shirt being washed */}
            <rect x="168" y="106" width="22" height="16" rx="5" fill="#ffffff" stroke="#bae6fd" strokeWidth="1.5" />
            <circle cx="178" cy="114" r="2.5" fill="#38bdf8" />
          </g>
          {/* Neck */}
          <rect x="109" y="96" width="12" height="14" rx="5" fill="#f1c27d" />
          {/* Head */}
          <circle cx="115" cy="78" r="22" fill="#f1c27d" />
          {/* Hair */}
          <path d="M92 78 C92 54 138 52 138 78 C134 65 104 64 92 78 Z" fill="#0f172a" />
          {/* Happy eyes & smile */}
          <circle cx="108" cy="78" r="2.5" fill="#0f172a" />
          <circle cx="122" cy="78" r="2.5" fill="#0f172a" />
          <path d="M107 86 Q115 93 123 86" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
          {/* Rosy cheeks */}
          <circle cx="102" cy="84" r="3" fill="#fb7185" opacity="0.45" />
          <circle cx="128" cy="84" r="3" fill="#fb7185" opacity="0.45" />
        </g>

        {/* Bottom label pill */}
        <g>
          <rect x="18" y="16" width="142" height="26" rx="13" fill="#ffffff" fillOpacity="0.12" stroke="#67e8f9" strokeOpacity="0.35" />
          <circle cx="33" cy="29" r="4.5" fill="#34d399" />
          <text x="44" y="33" fill="#ecfeff" fontSize="11" fontWeight="700" fontFamily="Inter, system-ui, sans-serif">
            Fresh wash in progress
          </text>
        </g>
      </svg>
    </div>
  );
}
