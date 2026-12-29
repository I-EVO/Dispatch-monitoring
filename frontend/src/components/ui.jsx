export function Chip({ children, cls = "blue" }) {
  return <span className={`chip ${cls}`}>{children}</span>;
}

export function Banner({ children, cls = "" }) {
  return <div className={`banner ${cls}`}>{children}</div>;
}

export function fmt(ms) {
  if (!ms) return "-";
  return new Date(ms).toLocaleString("en-IN", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

export function fmtFull(ms) {
  if (!ms) return "-";
  return new Date(ms).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

export function dur(ms) {
  const neg = ms < 0;
  ms = Math.abs(ms);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return (neg ? "-" : "") + h + "h " + String(m).padStart(2, "0") + "m";
}

export function money(n) {
  if (n == null) return "-";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}

const STAGE_LABEL = {
  D1: "With Dispatch team",
  D2: "Logistics: book trucks",
  D3: "Coordinator: driver details",
  D4: "Quality: water test",
  D5: "Dispatch: final loading",
  DR: "Rejected by Dispatch: PMC to re-raise",
  INFO: "More info needed from PMC",
  I0: "Flagged: waiting for Ojas",
  IR: "Rejected: PMC to re-raise",
  I1: "Dinesh: container booking",
  I2: "Dinesh: water test",
  I3: "Container exit tracking (24h TAT)",
  DONE: "Completed",
};

export function stageLabel(stage) {
  return STAGE_LABEL[stage] || stage;
}

const STAGE_ACTOR = {
  D1: "dispatch", D2: "logistics", D3: "coordinator", D4: "quality", D5: "dispatch",
  DR: "pmc", INFO: "pmc",
  I0: "approver", I1: "export", I2: "export", I3: "export",
  IR: "pmc",
  DONE: null,
};

export function stageActor(stage) {
  return STAGE_ACTOR[stage] ?? null;
}

export function stageChipClass(stage, flagColor) {
  if (stage === "DONE") return "ok";
  if (flagColor === "red" || ["I0", "IR", "DR", "INFO"].includes(stage)) return "warn";
  return "blue";
}
