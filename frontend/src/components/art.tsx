/** One-off illustrations, each used on a single page. */

const Palm = ({ x, y, s = 1, lean = 0 }: { x: number; y: number; s?: number; lean?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d={`M0 0 C ${6 + lean} -40 ${10 + lean} -80 ${4 + lean * 1.5} -120`} stroke="#5b4a32" strokeWidth="6" fill="none" strokeLinecap="round" />
    <g transform={`translate(${4 + lean * 1.5} -120)`} fill="#0F3252">
      {[-170, -138, -106, -74, -42, -10].map((a) => <path key={a} d="M0 0 C 20 -26 52 -26 78 2 C 52 -12 22 -8 0 0z" transform={`rotate(${a})`} />)}
    </g>
  </g>
);

/** Sell-land page: sunrise over terraced fields with a survey boundary stone. */
export function FieldsScene({ className = "" }: { className?: string }) {
  const bands = [
    { d: "M0 285 C120 268 260 296 380 278 C460 266 520 276 560 272 L560 400 L0 400z", f: "#3F94A8", y: 285 },
    { d: "M0 318 C140 300 250 330 400 308 C470 298 520 306 560 303 L560 400 L0 400z", f: "#2F7F94", y: 318 },
    { d: "M0 352 C130 336 270 366 420 344 C490 334 530 340 560 338 L560 400 L0 400z", f: "#206B80", y: 352 },
  ];
  return (
    <svg viewBox="0 0 560 400" className={className} role="img" aria-label="Illustration of terraced fields at sunrise with a survey boundary stone">
      <rect width="560" height="400" rx="10" fill="#FBEBCB" />
      <circle cx="410" cy="140" r="96" fill="#F2A93B" opacity=".12" /><circle cx="410" cy="140" r="68" fill="#F2A93B" opacity=".2" /><circle cx="410" cy="140" r="42" fill="#F2A93B" />
      <g fill="none" stroke="#0A1F33" strokeWidth="1.8" strokeLinecap="round"><path d="M150 96 q8 -8 16 0 q8 -8 16 0" /><path d="M214 66 q6 -6 12 0 q6 -6 12 0" /><path d="M100 140 q5 -5 10 0 q5 -5 10 0" /></g>
      <path d="M0 220 C80 190 160 205 240 195 C330 183 430 215 560 190 L560 400 L0 400z" fill="#B7D0DC" />
      <path d="M0 250 C100 225 200 245 300 232 C400 220 480 245 560 232 L560 400 L0 400z" fill="#7FB0C2" />
      {bands.map((b, i) => (<g key={i}><path d={b.d} fill={b.f} />{[10, 20].map((o) => <path key={o} d={b.d.split(" L")[0]} transform={`translate(0 ${o})`} fill="none" stroke="#F6F8FB" strokeOpacity=".16" strokeWidth="1.4" />)}</g>))}
      <path d="M0 382 C150 370 300 392 560 374 L560 400 L0 400z" fill="#0F3252" />
      <Palm x={88} y={300} /><Palm x={134} y={312} s={0.72} lean={7} /><Palm x={524} y={282} s={0.82} lean={-4} />
      <g transform="translate(398 322)"><rect y="6" width="64" height="48" rx="6" fill="#061625" opacity=".25" /><rect width="64" height="48" rx="6" fill="#F6F8FB" /><path d="M0 8a8 8 0 0 1 8-8h48a8 8 0 0 1 8 8v6H0z" fill="#F2A93B" /><text x="32" y="36" textAnchor="middle" fontSize="14" fontWeight="700" fill="#0A1F33" fontFamily="Public Sans, sans-serif">142/3A</text></g>
    </svg>
  );
}

/** Loan page: a land record with a seal and a key. */
export function DeedScene({ className = "" }: { className?: string }) {
  const rows = [["Owner", "Selvam R."], ["Survey no.", "142/3A"], ["Extent", "2.50 acres"], ["Class", "Dry land"], ["Encumbrance", "To be checked"]];
  return (
    <svg viewBox="0 0 560 400" className={className} role="img" aria-label="Illustration of a land record document with a seal and a key">
      <g transform="rotate(-6 280 200)"><rect x="118" y="34" width="300" height="334" rx="8" fill="#206B80" opacity=".55" /></g>
      <g transform="rotate(3 280 200)">
        <rect x="136" y="38" width="300" height="334" rx="8" fill="#FBF8EE" />
        <text x="162" y="82" fontSize="22" fontWeight="700" fill="#0A1F33" fontFamily="Playfair Display, Georgia, serif">Land record</text>
        <text x="162" y="104" fontSize="12" fill="#566474" fontFamily="Public Sans, sans-serif">Extract for survey number 142/3A</text>
        <line x1="162" y1="120" x2="410" y2="120" stroke="#F2A93B" strokeWidth="2" />
        {rows.map(([k, v], i) => (<g key={k}><text x="162" y={152 + i * 38} fontSize="12" fill="#566474" fontFamily="Public Sans, sans-serif">{k}</text><text x="262" y={152 + i * 38} fontSize="15" fontWeight="600" fill="#1E2A38" fontFamily="Public Sans, sans-serif">{v}</text><line x1="162" y1={162 + i * 38} x2="410" y2={162 + i * 38} stroke="#1E2A38" strokeOpacity=".12" /></g>))}
        <rect x="162" y="338" width="120" height="8" rx="4" fill="#1E2A38" opacity=".1" /><rect x="162" y="352" width="84" height="8" rx="4" fill="#1E2A38" opacity=".1" />
      </g>
      <g transform="translate(432 346) scale(.86)">
        <circle r="56" fill="#F2A93B" /><circle r="46" fill="none" stroke="#B7790F" strokeWidth="2" strokeDasharray="3 5" /><circle r="30" fill="#0A1F33" />
        <path d="M-12 8 L12 -2 M0 -14 L-2 14" stroke="#F6F8FB" strokeWidth="2" /><polygon points="-12,8 -1,4 -2,14 -12,14" fill="#F2A93B" />
      </g>
      <g transform="translate(36 352) rotate(-22) scale(.8)">
        <circle cx="0" cy="0" r="22" fill="none" stroke="#F2A93B" strokeWidth="9" /><rect x="22" y="-5" width="120" height="10" rx="3" fill="#F2A93B" /><rect x="104" y="5" width="9" height="20" rx="2" fill="#F2A93B" /><rect x="124" y="5" width="9" height="14" rx="2" fill="#F2A93B" />
      </g>
    </svg>
  );
}

/** About page: a round seal with the working principles around the rim. */
export function SealMark({ name, className = "" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 240 240" className={className} role="img" aria-label={`${name} seal`}>
      <circle cx="120" cy="120" r="112" fill="#F6F8FB" stroke="#0A1F33" strokeWidth="3" /><circle cx="120" cy="120" r="72" fill="#D9E8EE" stroke="#0A1F33" strokeWidth="1.5" />
      <path id="seal-ring" d="M120,120 m-92,0 a92,92 0 1,1 184,0 a92,92 0 1,1 -184,0" fill="none" />
      <text fontSize="12.5" fontWeight="600" letterSpacing="3.2" fill="#0A1F33" fontFamily="Public Sans, sans-serif"><textPath href="#seal-ring">READ EVERY INQUIRY · VERIFY BEFORE WE DEAL ·</textPath></text>
      <g transform="translate(120 104)"><rect x="-26" y="-26" width="52" height="52" rx="6" fill="#0A1F33" /><path d="M-26 12 L26 -6" stroke="#F6F8FB" strokeWidth="2.5" /><path d="M2 -26 L-2 26" stroke="#F6F8FB" strokeWidth="2.5" /><polygon points="-26,12 -0.6,3 -2,26 -26,26" fill="#F2A93B" /></g>
      <text x="120" y="164" textAnchor="middle" fontSize="17" fontWeight="700" fill="#0A1F33" fontFamily="Playfair Display, Georgia, serif">{name}</text>
    </svg>
  );
}

/** Dashboard empty state: a plot waiting to be marked out. */
export function EmptyPlot({ className = "" }: { className?: string }) {
  const c: [number, number][] = [[40, 50], [180, 40], [196, 118], [30, 124]];
  return (
    <svg viewBox="0 0 230 160" className={className} role="img" aria-label="An empty plot marked with four stakes">
      <polygon points={c.map((p) => p.join(",")).join(" ")} fill="#E4ECF2" stroke="#F2A93B" strokeWidth="2.4" strokeDasharray="7 5" />
      {c.map(([x, y]) => (<g key={x}><line x1={x} y1={y} x2={x} y2={y - 16} stroke="#5b4a32" strokeWidth="3" strokeLinecap="round" /><circle cx={x} cy={y - 18} r="5" fill="#F2A93B" stroke="#B7790F" strokeWidth="1.6" /></g>))}
      <text x="112" y="88" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0A1F33" fontFamily="Public Sans, sans-serif">Your plot goes here</text>
    </svg>
  );
}

/** How-it-works page: a winding road with six waypoints, the last one a gold flag. */
export function RoadScene({ className = "" }: { className?: string }) {
  const pts: [number, number][] = [[60, 330], [170, 250], [120, 170], [260, 120], [370, 170], [470, 70]];
  return (
    <svg viewBox="0 0 560 380" className={className} role="img" aria-label="A winding road with six waypoints from your first form to our decision">
      <rect width="560" height="380" rx="10" fill="#EEF4F7" />
      <g fill="none" stroke="#0A1F33" strokeOpacity=".1" strokeWidth="1.4"><path d="M0 90 C120 50 260 130 560 60" /><path d="M0 230 C150 200 300 270 560 220" /><path d="M0 330 C160 300 330 360 560 320" /></g>
      <path d="M60 330 C 140 330 230 300 170 250 C 110 205 70 200 120 170 C 170 140 200 150 260 120 C 320 90 330 170 370 170 C 420 170 420 90 470 70" fill="none" stroke="#1E2A38" strokeWidth="18" strokeLinecap="round" />
      <path d="M60 330 C 140 330 230 300 170 250 C 110 205 70 200 120 170 C 170 140 200 150 260 120 C 320 90 330 170 370 170 C 420 170 420 90 470 70" fill="none" stroke="#F6F8FB" strokeWidth="2" strokeDasharray="10 9" strokeLinecap="round" />
      {pts.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <circle r="17" fill={i === 5 ? "#F2A93B" : "#0A1F33"} stroke="#F6F8FB" strokeWidth="3" />
          <text y="5.5" textAnchor="middle" fontSize="16" fontWeight="700" fill={i === 5 ? "#0A1F33" : "#F6F8FB"} fontFamily="Public Sans, sans-serif">{i + 1}</text>
        </g>
      ))}
      <g transform="translate(470 70)"><line x1="0" y1="-17" x2="0" y2="-58" stroke="#5b4a32" strokeWidth="3" strokeLinecap="round" /><path d="M0 -58 L34 -48 L0 -38z" fill="#F2A93B" /></g>
    </svg>
  );
}

/* Topographic rings: a quiet background texture that says "land" without a picture. */
const ring = (r: number, k: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 96; i++) {
    const t = (i / 96) * Math.PI * 2, rr = r * (1 + 0.12 * Math.sin(3 * t + k) + 0.07 * Math.sin(5 * t + 2 * k) + 0.04 * Math.sin(2 * t - k));
    pts.push(`${(Math.cos(t) * rr * 1.35).toFixed(1)},${(Math.sin(t) * rr).toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
};
const RINGS = Array.from({ length: 12 }, (_, i) => ring(26 + i * 30, i * 0.45));

export function Contours({ stroke = "#0A1F33", opacity = 0.08, dx = 140, dy = 0, className = "" }: { stroke?: string; opacity?: number; dx?: number; dy?: number; className?: string }) {
  return (
    <svg className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} viewBox="-300 -200 600 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g transform={`translate(${dx} ${dy})`} fill="none" stroke={stroke} strokeOpacity={opacity} strokeWidth="1.1">{RINGS.map((d, i) => <path key={i} d={d} />)}</g>
    </svg>
  );
}

/* Four small plan-view drawings for the kinds of land people send us. */
const Plan = ({ bg, children, label }: { bg: string; children: React.ReactNode; label: string }) => (
  <svg viewBox="0 0 160 110" className="block h-auto w-full" role="img" aria-label={label}><rect width="160" height="110" rx="6" fill={bg} />{children}</svg>
);

export const PlanAgri = () => (
  <Plan bg="#D9E8EE" label="Plan view of a farm plot with crop rows, a well and a tree">
    {[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M10 ${22 + i * 11} C 50 ${16 + i * 11} 100 ${30 + i * 11} 150 ${22 + i * 11}`} fill="none" stroke={i % 2 ? "#3F94A8" : "#206B80"} strokeWidth="5" strokeLinecap="round" />)}
    <circle cx="132" cy="86" r="8" fill="#F6F8FB" stroke="#0A1F33" strokeWidth="2" /><circle cx="132" cy="86" r="3.5" fill="#6FA3B6" />
    <circle cx="24" cy="92" r="9" fill="#0F3252" /><circle cx="24" cy="92" r="3" fill="#5b4a32" />
  </Plan>
);
export const PlanHome = () => (
  <Plan bg="#F0E2C4" label="Plan view of house plots along a lane">
    {[0, 1, 2].map((i) => (<g key={i}><rect x={12 + i * 48} y="14" width="42" height="34" fill="#F6F8FB" stroke="#B7790F" strokeDasharray="4 3" /><rect x={20 + i * 48} y="22" width="22" height="18" fill="#F2A93B" /><path d={`M${20 + i * 48} 22 L${31 + i * 48} 14 L${42 + i * 48} 22z`} fill="#B7790F" /></g>))}
    <rect x="0" y="56" width="160" height="12" fill="#1E2A38" /><path d="M0 62 H160" stroke="#F6F8FB" strokeDasharray="8 6" />
    {[0, 1, 2].map((i) => <rect key={i} x={12 + i * 48} y="76" width="42" height="26" fill="#F6F8FB" stroke="#B7790F" strokeDasharray="4 3" />)}
    <rect x="62" y="82" width="20" height="14" fill="#F2A93B" /><path d="M62 82 L72 76 L82 82z" fill="#B7790F" />
  </Plan>
);
export const PlanCommercial = () => (
  <Plan bg="#E1E6EA" label="Plan view of shop buildings facing a main road">
    <rect x="0" y="48" width="160" height="16" fill="#1E2A38" /><path d="M0 56 H160" stroke="#F6F8FB" strokeDasharray="8 6" />
    {[[10, 12, 34, 28], [50, 8, 26, 32], [82, 14, 30, 26], [118, 10, 32, 30]].map(([x, y, w, h], i) => (<g key={i}><rect x={x} y={y} width={w} height={h} fill="#F6F8FB" stroke="#0A1F33" strokeWidth="1.6" /><rect x={x + 4} y={y + 4} width={w - 8} height={h - 8} fill="#C3DAE3" /></g>))}
    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={14 + i * 17} y="78" width="11" height="18" rx="2" fill={i % 3 ? "#9fb0bc" : "#F2A93B"} />)}
  </Plan>
);
export const PlanIndustrial = () => (
  <Plan bg="#E7E2DA" label="Plan view of a factory shed with a chimney and a loading road">
    <rect x="14" y="16" width="92" height="56" fill="#F6F8FB" stroke="#0A1F33" strokeWidth="1.6" />
    {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${14 + i * 15.3} 72 L${14 + i * 15.3} 16`} stroke="#9fb0bc" strokeWidth="1.4" />)}
    <circle cx="128" cy="30" r="9" fill="#1E2A38" /><circle cx="128" cy="30" r="4" fill="#9fb0bc" /><path d="M136 22 C 146 14 140 8 152 6" fill="none" stroke="#9fb0bc" strokeWidth="2" strokeLinecap="round" />
    <rect x="0" y="84" width="160" height="14" fill="#1E2A38" /><path d="M0 91 H160" stroke="#F6F8FB" strokeDasharray="8 6" /><rect x="60" y="76" width="28" height="9" rx="2" fill="#F2A93B" /><rect x="90" y="78" width="12" height="7" rx="1" fill="#B7790F" />
  </Plan>
);

/** 404 page: a boundary stone that has toppled over. */
export function LostStone({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 200" className={className} role="img" aria-label="A boundary stone lying on its side in a field">
      <rect width="320" height="200" rx="10" fill="#EEF4F7" />
      <path d="M0 140 C80 120 160 150 320 126 L320 200 L0 200z" fill="#7FB0C2" /><path d="M0 168 C100 152 200 178 320 160 L320 200 L0 200z" fill="#3F94A8" />
      <ellipse cx="170" cy="150" rx="80" ry="10" fill="#061625" opacity=".18" />
      <g transform="translate(116 104) rotate(78 50 30)"><rect width="56" height="86" rx="8" fill="#F6F8FB" stroke="#b9c0c4" strokeWidth="2" /><path d="M0 14 a8 8 0 0 1 8-8 h40 a8 8 0 0 1 8 8 v8 H0z" fill="#F2A93B" /><text x="28" y="58" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0A1F33" fontFamily="Public Sans, sans-serif">404</text></g>
      <g stroke="#5b4a32" strokeWidth="3" strokeLinecap="round"><line x1="44" y1="150" x2="44" y2="116" /><line x1="262" y1="152" x2="262" y2="122" /></g><circle cx="44" cy="112" r="6" fill="#F2A93B" /><circle cx="262" cy="118" r="6" fill="#F2A93B" />
    </svg>
  );
}
