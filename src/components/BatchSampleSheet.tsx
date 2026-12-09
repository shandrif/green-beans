import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Check, Plus, Trash2, AlertTriangle } from "lucide-react";
import { STAGE_MAP, type Supplier } from "../../shared/workflow";
import { api, ApiError } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { today } from "../lib/format";
import { Button, Field, Input, Select, Sheet, cx } from "./ui";

/**
 * Register one supplier delivery with several samples at once (how the sample sheet is kept today).
 * Each row is created and its registration completed, which sends it to Roasting.
 */
interface Row {
  code: string;
  origin: string;
  region: string;
  lot: string;
  process: string;
  infusion: string;
  grade: string;
  state?: { kind: "sent"; id: number } | { kind: "draft"; id: number } | { kind: "error"; msg: string };
}
const blank = (): Row => ({ code: "", origin: "", region: "", lot: "", process: "natural", infusion: "", grade: "" });

export function BatchSampleSheet({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone?: () => void }) {
  const { t, l } = useI18n();
  const processes = STAGE_MAP.registration.fields.find((f) => f.key === "process")!.options!;
  const reg = (key: string) => l(STAGE_MAP.registration.fields.find((f) => f.key === key)!.label);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [sup, setSup] = useState("");
  const [received, setReceived] = useState(today());
  const [weight, setWeight] = useState("300");
  const [rows, setRows] = useState<Row[]>([blank(), blank(), blank()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setRows([blank(), blank(), blank()]);
    setReceived(today());
    setWeight("300");
    setError(null);
    api<{ suppliers: Supplier[] }>("/suppliers").then((r) => setSuppliers(r.suppliers));
  }, [open]);

  const set = (i: number, k: keyof Row, v: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v, state: undefined } : r)));
  const filled = rows.filter((r) => r.state?.kind !== "sent" && (r.code.trim() || r.origin.trim()));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!filled.length) return;
    if (filled.some((r) => !r.code.trim() || !r.origin.trim() || !r.process)) return setError(t("rowsNeedFields"));
    if (!(Number(weight) >= 300)) return setError(`${t("minimum")} 300 g`);
    setBusy(true);
    let ok = 0, bad = 0;
    const next = [...rows];
    for (let i = 0; i < next.length; i++) {
      const r = next[i];
      if (r.state?.kind === "sent" || !(r.code.trim() || r.origin.trim())) continue;
      const data = {
        origin: r.origin.trim(), region: r.region.trim(), lot_number: r.lot.trim(), process: r.process,
        infusion: r.infusion.trim(), grade: r.grade.trim(), received_date: received, sample_weight_g: Number(weight),
      };
      let id: number | null = r.state && "id" in r.state ? r.state.id : null;
      try {
        if (id === null) id = (await api<{ id: number }>("/samples", { method: "POST", json: { sample_code: r.code.trim(), supplier_id: Number(sup), data } })).id;
        await api(`/samples/${id}/stages/registration/complete`, { method: "POST", json: { data } });
        next[i] = { ...r, state: { kind: "sent", id } };
        ok++;
      } catch (err) {
        const code = (err as ApiError).code;
        next[i] = { ...r, state: id !== null ? { kind: "draft", id } : { kind: "error", msg: code === "duplicate_code" ? t("duplicateCode") : t("somethingWrong") } };
        bad++;
      }
      setRows([...next]);
    }
    setBusy(false);
    if (ok && !bad) {
      toast.success(t("batchDone", { n: ok }));
      onOpenChange(false);
      onDone?.();
    } else if (ok || bad) {
      toast(t("batchPartial", { ok, bad }));
      onDone?.();
    }
  };

  const cols = "md:grid-cols-[1.1fr_1fr_1.3fr_1fr_1.3fr_1fr_0.7fr_36px]";
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("registerDelivery")} description={t("registerDeliverySub")} wide>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t("supplier")} required htmlFor="b-sup">
            <Select id="b-sup" required value={sup} onChange={(e) => setSup(e.target.value)}>
              <option value="" disabled>{t("selectSupplier")}</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}{s.country ? ` — ${s.country}` : ""}</option>
              ))}
            </Select>
          </Field>
          <Field label={reg("received_date")} required htmlFor="b-date">
            <Input id="b-date" type="date" required value={received} onChange={(e) => setReceived(e.target.value)} />
          </Field>
          <Field label={t("weightEach")} required htmlFor="b-w" hint="≥ 300 g">
            <div className="relative">
              <Input id="b-w" type="number" min={300} required value={weight} onChange={(e) => setWeight(e.target.value)} className="pe-10 tabular" />
              <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-sm text-muted">g</span>
            </div>
          </Field>
        </div>

        <div>
          <div className={cx("hidden gap-2 px-1 pb-2 text-xs text-muted md:grid", cols)}>
            <span>{t("sampleId")} *</span><span>{reg("origin")} *</span><span>{reg("region")}</span><span>{reg("lot_number")}</span>
            <span>{reg("process")} *</span><span>{reg("infusion")}</span><span>{reg("grade")}</span><span />
          </div>
          <ul className="flex flex-col gap-3 md:gap-2">
            {rows.map((r, i) => {
              const done = r.state?.kind === "sent";
              return (
                <li key={i} className={cx("rounded-xl md:rounded-none", done && "opacity-60")}>
                  <div className={cx("grid grid-cols-2 gap-2 rounded-xl border border-line p-3 md:border-0 md:p-0", cols)}>
                    <Input aria-label={t("sampleId")} placeholder={t("sampleId")} value={r.code} disabled={done} onChange={(e) => set(i, "code", e.target.value)} dir="ltr" className="h-10 font-medium" />
                    <Input aria-label={reg("origin")} placeholder={reg("origin")} value={r.origin} disabled={done} onChange={(e) => set(i, "origin", e.target.value)} className="h-10" />
                    <Input aria-label={reg("region")} placeholder={reg("region")} value={r.region} disabled={done} onChange={(e) => set(i, "region", e.target.value)} className="h-10" />
                    <Input aria-label={reg("lot_number")} placeholder={reg("lot_number")} value={r.lot} disabled={done} onChange={(e) => set(i, "lot", e.target.value)} dir="ltr" className="h-10" />
                    <Select aria-label={reg("process")} value={r.process} disabled={done} onChange={(e) => set(i, "process", e.target.value)} className="h-10">
                      {processes.map((o) => <option key={o.value} value={o.value}>{l(o.label)}</option>)}
                    </Select>
                    <Input aria-label={reg("infusion")} placeholder={reg("infusion")} value={r.infusion} disabled={done} onChange={(e) => set(i, "infusion", e.target.value)} className="h-10" />
                    <Input aria-label={reg("grade")} placeholder={reg("grade")} value={r.grade} disabled={done} onChange={(e) => set(i, "grade", e.target.value)} dir="ltr" className="h-10" />
                    <button
                      type="button"
                      disabled={done || rows.length === 1}
                      onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                      className="grid h-10 place-items-center rounded-lg text-muted transition-colors hover:text-danger disabled:opacity-30"
                      aria-label={t("removeRow")}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  {r.state && (
                    <p className={cx("mt-1 flex items-center gap-1.5 px-1 text-xs", r.state.kind === "sent" ? "text-deep" : "text-danger")}>
                      {r.state.kind === "sent" ? <Check className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
                      {r.state.kind === "sent" && t("rowSent")}
                      {r.state.kind === "error" && r.state.msg}
                      {r.state.kind === "draft" && (
                        <Link to={`/samples/${r.state.id}`} className="underline">{t("rowDraft")}</Link>
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          <button type="button" onClick={() => setRows((rs) => [...rs, blank()])} className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-deep hover:underline">
            <Plus className="size-3.5" />
            {t("addRow")}
          </button>
        </div>

        {error && <p className="rounded-xl bg-danger-soft px-3 py-2.5 text-sm text-danger" role="alert">{error}</p>}

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
          <Button type="submit" loading={busy} disabled={!sup || !filled.length}>
            {t("registerAndSend", { n: filled.length })}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
