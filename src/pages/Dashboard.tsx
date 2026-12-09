import { Link } from "react-router";
import { ArrowRight, Inbox } from "lucide-react";
import { ROLE_LABELS, STAGES, STAGE_MAP, type DashboardData, type StageKey } from "../../shared/workflow";
import { useApi } from "../lib/api";
import { useUser } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { CountUp } from "../lib/useCountUp";
import { Button, Card, CardHeader, ErrorState, PageHeader, Skeleton, cx } from "../components/ui";
import { DeptBadge } from "../components/workflow";
import { EventLine } from "../components/EventLine";

/** Headline figure: label, number, one line of context. No icons. */
function Kpi({ label, value, decimals = 0, suffix, sub }: { label: string; value: number | null; decimals?: number; suffix?: string; sub: string }) {
  return (
    <Card className="p-5">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-2 text-[28px] font-medium leading-none tabular">
        {value === null ? "—" : value > 0 && value < 1 && decimals ? "< 1" : <CountUp value={value} decimals={decimals} />}
        {value !== null && suffix && <span className="ms-1.5 text-sm font-normal text-muted">{suffix}</span>}
      </p>
      <p className="mt-2 text-xs text-muted">{sub}</p>
    </Card>
  );
}

function Rate({ label, a, r }: { label: string; a: number; r: number }) {
  const { t } = useI18n();
  const total = a + r;
  const pct = total ? Math.round((a / total) * 100) : null;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-ink-2">{label}</p>
        <p className="text-xl font-medium tabular">{pct === null ? "—" : <><CountUp value={pct} />%</>}</p>
      </div>
      <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-sand-2">
        <div className="bg-deep" style={{ width: `${total ? (a / total) * 100 : 0}%` }} />
        <div className="bg-danger/70" style={{ width: `${total ? (r / total) * 100 : 0}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted tabular">{t("ofDecisions", { n: total })}</p>
    </div>
  );
}

/**
 * The dashboard's moment: the seven stages drawn as one route, ending at Oracle.
 * Each stop shows how many samples sit there now; overdue stops get a red ring.
 */
function Route({ data }: { data: DashboardData | null }) {
  const { t, l } = useI18n();
  const overdueBy = (k: StageKey) => data?.overdue.filter((s) => s.stage === k).length ?? 0;
  return (
    <Card>
      <CardHeader title={t("route")} sub={t("routeSub")} />
      <div className="relative px-5 pb-6 pt-6">
        {/* the route line: vertical on phones, horizontal from md */}
        <span className="absolute bottom-10 start-[46px] top-10 w-px bg-line md:hidden" aria-hidden />
        <span className="absolute inset-x-[6.25%] top-[50px] hidden h-px bg-line md:block" aria-hidden />
        <ol className="relative flex flex-col gap-4 md:grid md:grid-cols-8 md:gap-2">
          {STAGES.map((s) => {
            const n = data?.byStage[s.key] ?? 0;
            const od = overdueBy(s.key);
            return (
              <li key={s.key}>
                <Link
                  to={`/samples?status=active&stage=${s.key}`}
                  className="group flex items-center gap-4 rounded-xl p-1 md:flex-col md:gap-3 md:text-center"
                >
                  <span
                    className={cx(
                      "relative grid size-11 shrink-0 place-items-center rounded-full text-[15px] font-medium tabular transition-[transform,background-color] duration-150 ease-out group-hover:-translate-y-0.5",
                      n > 0 ? "bg-ink text-sand" : "border border-line bg-paper text-muted",
                      od > 0 && "ring-2 ring-danger ring-offset-2 ring-offset-paper",
                    )}
                  >
                    {data ? <CountUp value={n} /> : "·"}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink">
                      <span className="text-muted tabular">{s.step}</span> {l(s.short)}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 md:justify-center">
                      <DeptBadge dept={s.owner} label={s.ownerLabel} />
                      {od > 0 && <span className="text-xs font-medium text-danger tabular">{od} {t("overdue").toLowerCase()}</span>}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
          {/* end of the route */}
          <li>
            <Link to="/samples?status=completed" className="group flex items-center gap-4 rounded-xl p-1 md:flex-col md:gap-3 md:text-center">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-deep text-[15px] font-medium text-white tabular transition-transform duration-150 ease-out group-hover:-translate-y-0.5">
                {data ? <CountUp value={data.totals.completed} /> : "·"}
              </span>
              <span>
                <span className="block text-sm font-medium text-deep">Oracle</span>
                <span className="mt-1 block text-xs text-muted">{t("completedSamples")}</span>
              </span>
            </Link>
          </li>
        </ol>
      </div>
    </Card>
  );
}

export function DashboardPage() {
  const user = useUser();
  const { t, l, lang } = useI18n();
  const { data, error, reload } = useApi<DashboardData>("/dashboard");

  if (error) return <ErrorState onRetry={reload} />;

  const today = new Date().toLocaleDateString(lang === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="animate-fade-up">
      <PageHeader
        title={t("dashboard")}
        sub={`${today} · ${l(ROLE_LABELS[user.role])}`}
        actions={
          data && data.myQueue > 0 ? (
            <Link to="/queue">
              <Button icon={<Inbox className="size-4" />}>
                {t("waitingForYou", { n: data.myQueue })}
                <ArrowRight className="size-4 rtl:-scale-x-100" />
              </Button>
            </Link>
          ) : null
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {data ? (
          <>
            <Kpi label={t("activeSamples")} value={data.totals.active} sub={t("kpiActiveSub")} />
            <Kpi label={t("completedSamples")} value={data.totals.completed} sub={t("kpiDoneSub")} />
            <Kpi label={t("rejectedSamples")} value={data.totals.rejected} sub={t("kpiRejectedSub")} />
            <Kpi label={t("avgCycle")} value={data.avgCycleDays} decimals={1} suffix={t("days")} sub={t("kpiCycleSub")} />
          </>
        ) : (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[116px] rounded-2xl" />)
        )}
      </div>

      <div className="mt-4 lg:mt-6">
        <Route data={data} />
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-[1.5fr_1fr] lg:gap-6">
        <Card>
          <CardHeader title={t("overdueSamples")} sub={t("overdueSub")} action={data && data.overdue.length > 0 && <span className="text-sm font-medium text-danger tabular">{data.overdue.length}</span>} />
          {data && data.overdue.length === 0 ? (
            <p className="px-5 pb-5 pt-3 text-sm text-muted">{t("nothingOverdue")}</p>
          ) : (
            <ul className="p-2">
              {data?.overdue.slice(0, 6).map((s) => (
                <li key={s.id}>
                  <Link to={`/samples/${s.id}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-sand/70">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium" dir="ltr">{s.sample_code}</span>
                      <span className="block truncate text-xs text-muted">
                        {l(STAGE_MAP[s.stage].short)} · {s.supplier_name}
                      </span>
                    </span>
                    <span className="shrink-0 text-end">
                      <span className="block text-sm font-medium text-danger tabular">
                        {Math.floor(s.days)} {t("days")}
                      </span>
                      <span className="block text-xs text-muted tabular">{t("expected", { n: STAGE_MAP[s.stage].slaDays })}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <p className="mb-5 text-[15px] font-medium">{t("decisions")}</p>
          <div className="flex flex-col gap-6">
            <Rate label={t("roastingApproval")} a={data?.roastingApproval.approved ?? 0} r={data?.roastingApproval.rejected ?? 0} />
            <Rate label={t("npdApproval")} a={data?.npdApproval.approved ?? 0} r={data?.npdApproval.rejected ?? 0} />
          </div>
        </Card>
      </div>

      <Card className="mt-4 lg:mt-6">
        <CardHeader title={t("recentActivity")} />
        {data && data.recent.length === 0 ? (
          <p className="px-5 pb-5 pt-3 text-sm text-muted">{t("noActivity")}</p>
        ) : (
          <ul className="grid gap-4 p-5 sm:grid-cols-2">
            {data?.recent.map((e) => <EventLine key={e.id} e={e} showSample />)}
          </ul>
        )}
      </Card>
    </div>
  );
}
