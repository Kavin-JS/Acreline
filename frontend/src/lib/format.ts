export const inr = (n?: number | null) => n == null ? "—" : "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 0 });
const parse = (s: string) => new Date(s.endsWith("Z") || s.includes("+") ? s : s + "Z");
export const dt = (s?: string | null) => s ? parse(s).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";
export const day = (s?: string | null) => s ? parse(s).toLocaleDateString("en-IN", { dateStyle: "medium" }) : "—";
export const STATUS_LABEL: Record<string, string> = {
  SUBMITTED: "Submitted", UNDER_REVIEW: "Under review", MORE_INFORMATION_REQUIRED: "More information required",
  QUALIFIED: "Qualified", CONTACTED: "Contacted", NEGOTIATION: "Negotiation", DUE_DILIGENCE: "Due diligence",
  APPROVED_FOR_NEXT_STAGE: "Approved for next stage", REFERRED: "Referred", COMPLETED: "Completed",
  REJECTED: "Not proceeding", WITHDRAWN: "Withdrawn", CLOSED: "Closed",
};
export const STATUSES = Object.keys(STATUS_LABEL);
export const TYPE_LABEL: Record<string, string> = { LAND_SELL: "Land sale", LAND_LOAN: "Loan against land" };
export const UNIT_LABEL: Record<string, string> = { ACRE: "acres", HECTARE: "hectares", CENT: "cents", GROUND: "grounds", SQFT: "sq ft", SQM: "sq m", SQYD: "sq yd" };
export const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry"];

export const STATUS_HELP: Record<string, string> = {
  SUBMITTED: "We have your inquiry and will review it soon.",
  UNDER_REVIEW: "We are reading your details and checking whether the plot suits us.",
  MORE_INFORMATION_REQUIRED: "We need a little more from you. Open this application for our latest message, or contact us with your reference number.",
  QUALIFIED: "Your plot passed our first checks. We will contact you shortly.",
  CONTACTED: "We have contacted you. If you missed us, call or write with your reference number.",
  NEGOTIATION: "We are discussing terms with you.",
  DUE_DILIGENCE: "We are verifying ownership, documents and the property. This can take some time.",
  APPROVED_FOR_NEXT_STAGE: "We want to continue. This is not yet a loan approval or a binding offer to buy.",
  REFERRED: "With your consent, we have introduced your inquiry to an external buyer or lender.",
  COMPLETED: "This inquiry is complete.",
  REJECTED: "We are not able to take this forward. Thank you for telling us about your land.",
  WITHDRAWN: "You withdrew this inquiry.",
  CLOSED: "This inquiry is closed.",
};

const SQFT_PER: Record<string, number> = { ACRE: 43560, HECTARE: 107639.104, CENT: 435.6, GROUND: 2400, SQFT: 1, SQM: 10.7639104, SQYD: 9 };
const trim = (v: number) => String(+v.toFixed(2));
/** "4800000" -> "₹48,00,000 · 48 lakh". Helps people catch a wrong number of zeros. */
export const inrWords = (raw: string) => {
  const n = Number(raw); if (!raw || !isFinite(n) || n <= 0) return "";
  const g = "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 0 });
  return n >= 1e7 ? `${g} · ${trim(n / 1e7)} crore` : n >= 1e5 ? `${g} · ${trim(n / 1e5)} lakh` : g;
};
/** "2.5" + ACRE -> "≈ 1,08,900 sq ft" */
export const areaHint = (raw: string, unit: string) => {
  const n = Number(raw); if (!raw || !isFinite(n) || n <= 0 || !SQFT_PER[unit]) return "";
  const sq = n * SQFT_PER[unit];
  return `≈ ${Math.round(sq).toLocaleString("en-IN")} sq ft${unit !== "ACRE" ? ` (${+(sq / 43560).toFixed(3)} acres)` : ""}`;
};
