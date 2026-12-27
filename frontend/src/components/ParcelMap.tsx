import { CORNERS, P } from "./parcels";

/** A village survey sketch: parcels with survey numbers and one highlighted plot. Decorative. */

const corners = CORNERS;

export default function ParcelMap({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <svg viewBox={compact ? "8 114 392 224" : "0 0 560 440"} className={className} role="img" aria-label="Sketch of land parcels with survey numbers. One plot is highlighted as your land.">
      <rect width="560" height="440" fill="#EEF4F7" />
      <g fill="none" stroke="#0A1F33" strokeOpacity=".12" strokeWidth="1.2">
        <path d="M0 60 C120 20 260 90 560 40" /><path d="M0 200 C150 170 300 230 560 190" /><path d="M0 395 C160 360 330 420 560 380" />
      </g>
      {P.map((p) => (<g key={p.n}><polygon points={p.d} fill={p.f} stroke="#0A1F33" strokeOpacity=".55" strokeWidth="1.4" />
        <text x={p.x} y={p.y} textAnchor="middle" fontSize="15" fontWeight="600" fill="#0A1F33">{p.n}</text>
        <text x={p.x} y={p.y + 17} textAnchor="middle" fontSize="12" fill="#1E2A38">{p.a}</text></g>))}
      <polygon points="30,140 190,150 175,290 40,280" fill="#F2A93B" fillOpacity=".4" stroke="#B7790F" strokeWidth="2.4" strokeDasharray="7 5" />
      <text x="108" y="205" textAnchor="middle" fontSize="17" fontWeight="700" fill="#0A1F33">142/3A</text>
      <text x="108" y="223" textAnchor="middle" fontSize="12" fill="#1E2A38">2.50 ac</text>
      <rect x="64" y="236" width="88" height="22" rx="3" fill="#0A1F33" />
      <text x="108" y="251" textAnchor="middle" fontSize="12" fontWeight="600" fill="#F6F8FB">Your land</text>
      {corners.map(([x, y]) => <circle key={x + "," + y} cx={x} cy={y} r="4.5" fill="#F6F8FB" stroke="#B7790F" strokeWidth="2" />)}
      <path d="M-5 322 C140 300 400 306 565 276" fill="none" stroke="#1E2A38" strokeWidth="15" />
      <path d="M-5 322 C140 300 400 306 565 276" fill="none" stroke="#F6F8FB" strokeWidth="1.6" strokeDasharray="12 10" />
      <g transform="translate(524 398) scale(.85)"><polygon points="0,-24 8,2 0,-4 -8,2" fill="#0A1F33" /><text y="16" textAnchor="middle" fontSize="12" fontWeight="600" fill="#0A1F33">N</text></g>
    </svg>
  );
}
