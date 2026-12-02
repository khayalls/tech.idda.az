/**
 * Residency path finder (Figma "Rezidentlik axını", 1094:99): a short branching questionnaire that
 * ends on one of the residency paths. Only structure lives here; every visible string comes from
 * the dictionaries (`flow`), keyed by the ids below.
 *
 *  voen ─ yes ─ status ─ company ─ companyType ─ local ─────────────── itStaff ─ yes → has.A
 *       │             │                       └ foreign ─ asanImza ─ yes ┘      └ no  → has.B
 *       │             │                                              └ no  → has.DX
 *       │             └ individual ─ citizen (shared tail, below)
 *       └ no ── status ─ company ─ founder ─ local → none.C · foreignCompany / foreignPerson → none.D
 *                     └ individual ─ citizen
 *
 *  citizen ─ yes ─ hire ─ yes → E · no → F
 *          └ no ── permit ─ yes ─ hire
 *                           └ no ── options (the user picks) ─ nomad → G · freelancer → F · foreign → D
 *
 * The VÖEN answer only changes which result variant is shown (has.* / none.*): durations differ
 * and the last step is "apply on mygov biznes" with a VÖEN, a call-back form without one.
 */

export const QUESTIONS = ["voen", "status", "companyType", "asanImza", "itStaff", "founder", "citizen", "permit", "hire", "options"] as const;
export type QuestionId = (typeof QUESTIONS)[number];

export const RESULTS = ["has.A", "has.B", "has.DX", "has.D", "has.E", "has.F", "has.G", "none.C", "none.D", "none.E", "none.F", "none.G"] as const;
export type ResultId = (typeof RESULTS)[number];
/** Path letter without the VÖEN prefix: A–G, DX. */
export type PathLetter = "A" | "B" | "C" | "D" | "DX" | "E" | "F" | "G";

export type Answers = Partial<Record<QuestionId, string>>;
type Target = QuestionId | { result: PathLetter };
type Choice = { id: string; next: Target | ((a: Answers) => Target) };

export const FLOW: Record<QuestionId, readonly Choice[]> = {
  voen: [
    { id: "yes", next: "status" },
    { id: "no", next: "status" },
  ],
  status: [
    { id: "company", next: (a) => (a.voen === "yes" ? "companyType" : "founder") },
    { id: "individual", next: "citizen" },
  ],
  companyType: [
    { id: "local", next: "itStaff" },
    { id: "foreign", next: "asanImza" },
  ],
  asanImza: [
    { id: "yes", next: "itStaff" },
    { id: "no", next: { result: "DX" } },
  ],
  itStaff: [
    { id: "yes", next: { result: "A" } },
    { id: "no", next: { result: "B" } },
  ],
  founder: [
    { id: "local", next: { result: "C" } },
    { id: "foreignCompany", next: { result: "D" } },
    { id: "foreignPerson", next: { result: "D" } },
  ],
  citizen: [
    { id: "yes", next: "hire" },
    { id: "no", next: "permit" },
  ],
  permit: [
    { id: "yes", next: "hire" },
    { id: "no", next: "options" },
  ],
  hire: [
    { id: "yes", next: { result: "E" } },
    { id: "no", next: { result: "F" } },
  ],
  options: [
    { id: "nomad", next: { result: "G" } },
    { id: "freelancer", next: { result: "F" } },
    { id: "foreign", next: { result: "D" } },
  ],
};

export type Next = { question: QuestionId } | { result: ResultId };

/** Where an answer leads, given the answers so far (including this one). */
export function nextAfter(q: QuestionId, choice: string, answers: Answers): Next {
  const c = FLOW[q].find((o) => o.id === choice);
  if (!c) throw new Error(`Unknown choice ${q}.${choice}`);
  const t = typeof c.next === "function" ? c.next(answers) : c.next;
  if (typeof t === "string") return { question: t };
  return { result: `${answers.voen === "yes" ? "has" : "none"}.${t.result}` as ResultId };
}

/** Longest number of questions still ahead of `q` (inclusive) — drives the progress bar. */
export function remainingDepth(q: QuestionId, answers: Answers): number {
  let best = 1;
  for (const c of FLOW[q]) {
    const t = typeof c.next === "function" ? c.next(answers) : c.next;
    if (typeof t === "string") best = Math.max(best, 1 + remainingDepth(t, answers));
  }
  return best;
}

/* ─── Results ──────────────────────────────────────────────────────────────────────────────── */

/** Step ids; titles, meta lines and details are in the dictionary under `flow.steps`. */
export type StepId =
  | "asanImza"
  | "llcOnline"
  | "companyReg"
  | "bank"
  | "itStaff"
  | "residency"
  | "soleTrader"
  | "taxReg"
  | "nomadTaxReg"
  | "localDirectorSign"
  | "foreignDirectorOptional"
  | "capital"
  | "foreignDirectorPermit"
  | "foreignDirectorSign"
  | "arrival"
  | "placeReg"
  | "nomadVisa"
  | "tempPermit";

/** Who directs the company: some company paths split here (a toggle on the result screen). */
export type Director = "local" | "foreign";

export type PathSpec = {
  /** Dictionary key for the duration figure (`flow.durations`). */
  duration: string;
  /** Dictionary key for the line under the duration (`flow.durationNotes`). */
  durationNote: string;
  /** Optional callout above the steps (`flow.notes`). */
  note?: "foreignersPermit" | "nomadRequirements";
  steps: readonly StepId[];
  /** Company paths with two director variants: steps between `head` and the residency tail. */
  byDirector?: Record<Director, { duration: string; steps: readonly StepId[] }>;
};

const COMPANY_TAIL: readonly StepId[] = ["itStaff", "residency"];

/** Steps for each path, as in the Figma result pages (C has the only authored step details). */
export const PATHS: Record<ResultId, PathSpec> = {
  "has.A": { duration: "d7", durationNote: "total", steps: ["residency"] },
  "has.B": { duration: "d7", durationNote: "hiringExcluded", steps: ["itStaff", "residency"] },
  "has.DX": {
    duration: "d8_23_28",
    durationNote: "byDirector",
    steps: [],
    byDirector: {
      local: { duration: "d8", steps: ["localDirectorSign", "foreignDirectorOptional", ...COMPANY_TAIL] },
      foreign: { duration: "d23_28", steps: ["capital", "foreignDirectorPermit", "foreignDirectorSign", ...COMPANY_TAIL] },
    },
  },
  "has.D": {
    duration: "d9_10_24_30",
    durationNote: "byDirector",
    steps: ["companyReg", "bank"],
    byDirector: {
      local: { duration: "d9_10", steps: ["localDirectorSign", "foreignDirectorOptional", ...COMPANY_TAIL] },
      foreign: { duration: "d24_30", steps: ["capital", "foreignDirectorPermit", "foreignDirectorSign", ...COMPANY_TAIL] },
    },
  },
  "has.E": { duration: "d8", durationNote: "withAsanImza7", note: "foreignersPermit", steps: ["asanImza", "itStaff", "residency"] },
  "has.F": { duration: "d8", durationNote: "withAsanImza7", note: "foreignersPermit", steps: ["asanImza", "residency"] },
  "has.G": {
    duration: "d23_31",
    durationNote: "visaExcluded",
    note: "nomadRequirements",
    steps: ["arrival", "placeReg", "nomadVisa", "asanImza", "residency", "tempPermit"],
  },
  "none.C": { duration: "d9_10", durationNote: "total", steps: ["asanImza", "llcOnline", "bank", "itStaff", "residency"] },
  "none.D": {
    duration: "d9_10_24_30",
    durationNote: "byDirector",
    steps: ["companyReg", "bank"],
    byDirector: {
      local: { duration: "d9_10", steps: ["localDirectorSign", "foreignDirectorOptional", ...COMPANY_TAIL] },
      foreign: { duration: "d24_30", steps: ["capital", "foreignDirectorPermit", "foreignDirectorSign", ...COMPANY_TAIL] },
    },
  },
  "none.E": { duration: "d9_10", durationNote: "total", note: "foreignersPermit", steps: ["asanImza", "soleTrader", "itStaff", "residency"] },
  "none.F": { duration: "d9_10", durationNote: "total", note: "foreignersPermit", steps: ["asanImza", "taxReg", "residency"] },
  "none.G": {
    duration: "d24_33",
    durationNote: "visaExcluded",
    note: "nomadRequirements",
    steps: ["arrival", "placeReg", "nomadVisa", "nomadTaxReg", "asanImza", "residency", "tempPermit"],
  },
};

/** Steps actually shown for a path (and director choice). Optional steps are not numbered. */
export function pathSteps(id: ResultId, director: Director): StepId[] {
  const p = PATHS[id];
  return p.byDirector ? [...p.steps, ...p.byDirector[director].steps] : [...p.steps];
}

export const OPTIONAL_STEPS: ReadonlySet<StepId> = new Set(["foreignDirectorOptional"]);

/** "Options" screen: duration chip per choice depends on the VÖEN branch (Figma 1102:2122 / 3684). */
export const OPTION_DURATION: Record<"has" | "none", Record<string, string>> = {
  has: { nomad: "d23_31", freelancer: "d8", foreign: "d9_10_24_30" },
  none: { nomad: "d24_33", freelancer: "d9_10", foreign: "d9_10_24_30" },
};

/** The application on mygov biznes (paths with a VÖEN). */
export const MYGOV_BIZNES_URL = "https://biznes.mygov.az";

/** Applicant type sent along for the existing intake (kept for continuity with the old form). */
export function applicantTypeFor(id: ResultId) {
  const letter = id.split(".")[1] as PathLetter;
  if (letter === "E") return "individualEntrepreneur";
  if (letter === "F") return "freelancer";
  if (letter === "G") return "digitalNomad";
  return "legalEntity";
}

export function isResultId(v: unknown): v is ResultId {
  return typeof v === "string" && (RESULTS as readonly string[]).includes(v);
}

/** Keeps only known question/answer pairs (server side). */
export function cleanAnswers(raw: unknown): Answers {
  const out: Answers = {};
  if (!raw || typeof raw !== "object") return out;
  for (const q of QUESTIONS) {
    const v = (raw as Record<string, unknown>)[q];
    if (typeof v === "string" && FLOW[q].some((c) => c.id === v)) out[q] = v;
  }
  return out;
}
