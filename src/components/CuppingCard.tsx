import { STAGE_MAP, type StageData } from "../../shared/workflow";
import { useI18n, type DictKey } from "../lib/i18n";
import { fmtNumber } from "../lib/format";
import { CountUp } from "../lib/useCountUp";
import { Card, cx } from "./ui";

// Agtron (gourmet scale): low = dark roast, high = light roast.
const AGTRON_STOPS: [number, [number, number, number]][] = [
  [25, [42, 26, 18]],
  [45, [74, 44, 28]],
  [55, [107, 63, 36]],
  [65, [139, 90, 51]],
  [75, [168, 119, 71]],
  [85, [194, 154, 104]],
  [95, [216, 187, 140]],
];
const PROFILE_AGTRON: Record<string, number> = { light: 82, medium_light: 70, medium: 60, medium_dark: 50, dark: 40 };

function roastColour(agtron: number): string {
  const a = Math.min(95, Math.max(25, agtron));
  for (let i = 1; i < AGTRON_STOPS.length; i++) {
    const [x1, c1] = AGTRON_STOPS[i];
    const [x0, c0] = AGTRON_STOPS[i - 1];
    if (a <= x1) {
      const p = (a - x0) / (x1 - x0);
      const c = c0.map((v, k) => Math.round(v + (c1[k] - v) * p));
      return `rgb(${c[0]} ${c[1]} ${c[2]})`;
    }
  }
  return "rgb(216 187 140)";
}

// SCA quality classes
function scaClass(score: number): DictKey {
  if (score >= 90) return "scaOutstanding";
  if (score >= 85) return "scaExcellent";
  if (score >= 80) return "scaVeryGood";
  return "scaBelow";
}

const SCALE_MIN = 70;
const SCALE_MAX = 100;
const pos = (v: number) => `${((Math.min(SCALE_MAX, Math.max(SCALE_MIN, v)) - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100}%`;

/** Roasting's (and NPD's) evaluation, presented like a cupping form. */
export function CuppingCard({ roasting, npd }: { roasting?: StageData; npd?: StageData }) {
  const { t, l, lang } = useI18n();
  const score = typeof roasting?.cupping_score === "number" ? roasting.cupping_score : null;
  if (score === null) return null;

  const profile = typeof roasting?.roast_profile === "string" ? roasting.roast_profile : null;
  const agtron = typeof roasting?.agtron === "number" ? roasting.agtron : profile ? PROFILE_AGTRON[profile] : null;
  const profileLabel = profile ? l(STAGE_MAP.roasting.fields.find((f) => f.key === "roast_profile")?.options?.find((o) => o.value === profile)?.label) : null;
  const notes = typeof roasting?.flavor_notes === "string" ? roasting.flavor_notes.split(/[,،;]/).map((s) => s.trim()).filter(Boolean).slice(0, 6) : [];
  const npdScore = typeof npd?.cupping_score === "number" ? npd.cupping_score : null;
  const facts: [string, string][] = [];
  if (typeof roasting?.moisture_pct === "number") facts.push([l(STAGE_MAP.roasting.fields.find((f) => f.key === "moisture_pct")!.label), `${fmtNumber(roasting.moisture_pct, lang, 1)}%`]);
  if (typeof roasting?.density === "number") facts.push([l(STAGE_MAP.roasting.fields.find((f) => f.key === "density")!.label), `${fmtNumber(roasting.density, lang, 0)} g/L`]);
  if (typeof roasting?.primary_defects === "number" || typeof roasting?.secondary_defects === "number")
    facts.push([lang === "ar" ? "العيوب" : "Defects", `${roasting?.primary_defects ?? 0} / ${roasting?.secondary_defects ?? 0}`]);

  return (
    <Card className="mb-4 p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[15px] font-medium">{t("cuppingCard")}</p>
        <p className="text-xs font-medium text-deep">{t(scaClass(score))}</p>
      </div>

      <p className="mt-3 text-[40px] font-medium leading-none tabular" dir="ltr">
        <CountUp value={score} decimals={2} />
        <span className="ms-1 text-sm font-normal text-muted">/100</span>
      </p>

      {/* SCA scale 70–100 with the class boundaries */}
      <div className="mt-4" dir="ltr">
        <div className="relative h-1.5 rounded-full bg-sand-2">
          <div className="absolute inset-y-0 start-0 rounded-full bg-ink/80" style={{ width: pos(score) }} />
          <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-paper bg-deep" style={{ left: pos(score) }} />
        </div>
        <div className="relative mt-1.5 h-4 font-mono text-[11px] text-muted tabular">
          {[70, 80, 85, 90, 100].map((v) => (
            <span key={v} className={cx("absolute -translate-x-1/2", v === 70 && "translate-x-0", v === 100 && "-translate-x-full")} style={{ left: pos(v) }}>
              {v}
            </span>
          ))}
        </div>
      </div>

      {agtron !== null && (
        <div className="mt-5 flex items-center gap-3">
          <span
            className="h-5 w-8 shrink-0 rounded-[50%] shadow-[inset_0_-2px_3px_rgb(0_0_0/0.25),inset_0_1px_1px_rgb(255_255_255/0.2)]"
            style={{ backgroundColor: roastColour(agtron) }}
            aria-hidden
          />
          <span className="text-sm text-ink-2">
            {t("roastColour")}
            <span className="text-muted">
              {" · "}
              {[profileLabel, typeof roasting?.agtron === "number" ? `Agtron ${roasting.agtron}` : null].filter(Boolean).join(" · ")}
            </span>
          </span>
        </div>
      )}

      {notes.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {notes.map((n) => (
            <li key={n} className="rounded-md bg-tan-soft px-2 py-1 text-xs text-[#7a5a32]">
              {n}
            </li>
          ))}
        </ul>
      )}

      {(facts.length > 0 || npdScore !== null) && (
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="mt-0.5 text-sm font-medium tabular" dir="ltr">{v}</dd>
            </div>
          ))}
          {npdScore !== null && (
            <div>
              <dt className="text-xs text-muted">{t("npdCupping")}</dt>
              <dd className="mt-0.5 text-sm font-medium tabular">{fmtNumber(npdScore, lang, 2)}</dd>
            </div>
          )}
        </dl>
      )}
    </Card>
  );
}
