import { useRef } from "react";
import { ProfileName } from "./ProfileLinks";
import { url } from "./directory";
import { billable, serviceTotals } from "./finance";
import { labels } from "./serviceLabels";
import { money, time } from "./shared";
import { useVisitState } from "./officeHistory";
type Row = Record<string, any>;
export function ServicePayments({ r, s, task, act, busy }: any) {
  const key = useRef("");
  if (!billable(r)) return null;
  const admin = s.me.role === "admin",
    payments: Row[] = r.payments || [];
  const { paid, balance } = serviceTotals([r]);
  return (
    <section className="servicePayments">
      <h3>حساب الخدمة</h3>
      <div className="paymentSummary">
        <span>
          {admin ? "المحصّل" : "المدفوع"} <b>{money(paid)}</b>
        </span>
        <span>
          المتبقي <b>{money(balance)}</b>
        </span>
      </div>
      {payments.map((p, i) => {
        const collector = admin && s.people.find((x: Row) => x.id === p.by);
        return (
          <div key={i} className="serviceReceipt">
            <b>
              دفعة {i + 1} · {money(p.amount)}
            </b>
            <time>{time(p.at)}</time>
            {collector && (
              <span>
                سجّلها <ProfileName id={p.by} name={collector.name} />
              </span>
            )}
          </div>
        );
      })}
      {!balance ? (
        <strong className="servicePhase">تم السداد بالكامل</strong>
      ) : (
        admin && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const amount = Number(
                new FormData(e.currentTarget).get("amount"),
              );
              const receipt = (key.current ||= crypto.randomUUID());
              task(() =>
                act(
                  "collectService",
                  { id: r.id, amount, receipt, version: payments.length },
                  "تم تسجيل دفعة الخدمة",
                ),
              );
            }}
          >
            <label>
              المبلغ المستلم بالجنيه
              <input
                name="amount"
                type="number"
                required
                min="0.01"
                step="0.01"
                max={balance}
                placeholder={"حتى " + money(balance)}
                disabled={busy}
              />
            </label>
            <label className="terms">
              <input required type="checkbox" />
              أؤكد استلام المبلغ فعليًا مقابل هذه الخدمة
            </label>
            <button disabled={busy} className="primary">
              تسجيل تحصيل الخدمة
            </button>
          </form>
        )
      )}
    </section>
  );
}
export function ServiceReport({
  rows,
  compact = false,
}: {
  rows: Row[];
  compact?: boolean;
}) {
  const [kind, change] = useVisitState("reportKind", "");
  const [scope, select] = useVisitState("reportBalance", "");
  const active = rows.filter(billable);
  const shown = active.filter(
    (x) =>
      (!kind || x.kind === kind) &&
      (!scope ||
        (scope === "due"
          ? serviceTotals([x]).balance > 0
          : serviceTotals([x]).balance === 0)),
  );
  return (
    <section className="paper serviceReport">
      <h3>تحصيلات خدمات نور هاوس</h3>
      <p>إجمالي الطلبات المقبولة، منفصل عن عمولات بيع العقارات.</p>
      <table>
        <thead>
          <tr>
            <th scope="col">الخدمة</th>
            <th scope="col">المستحق</th>
            <th scope="col">المحصّل</th>
            <th scope="col">المتبقي</th>
          </tr>
        </thead>
        <tbody>
          {["legal", "photo", ""].map((k) => {
            const t = serviceTotals(
              k ? active.filter((r) => r.kind === k) : active,
            );
            return (
              <tr key={k} data-kind={k || "all"}>
                <th scope="row">
                  {labels[k] || "الإجمالي"} <small>({t.count})</small>
                </th>
                <td data-label="المستحق">{money(t.due)}</td>
                <td data-label="المحصّل">{money(t.paid)}</td>
                <td data-label="المتبقي">{money(t.balance)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {compact ? (
        <a className="ownerLink" href="/page/finance">
          تفاصيل التحصيلات
        </a>
      ) : (
        <>
          <div className="paymentFilters">
            <select
              aria-label="نوع الخدمة"
              value={kind}
              onChange={(e) => change(e.target.value)}
            >
              <option value="">كل الخدمات</option>
              <option value="legal">{labels.legal}</option>
              <option value="photo">{labels.photo}</option>
            </select>
            <select
              aria-label="حالة السداد"
              value={scope}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">كل حالات السداد</option>
              <option value="due">عليها متبقي</option>
              <option value="paid">مسددة بالكامل</option>
            </select>
          </div>
          {!shown.length && <p>لا توجد طلبات مطابقة.</p>}
          {shown.map((r) => {
            const t = serviceTotals([r]);
            return (
              <a
                className="serviceRow"
                key={r.id}
                href={url("services", { id: r.id })}
              >
                <div>
                  <small>
                    طلب {r.no} · {labels[r.kind]}
                  </small>
                  <strong>{r.title}</strong>
                </div>
                <div>
                  <b>المحصّل {money(t.paid)}</b>
                  <span>
                    {t.balance
                      ? "المتبقي " + money(t.balance)
                      : "مسددة بالكامل"}
                  </span>
                </div>
              </a>
            );
          })}
        </>
      )}
    </section>
  );
}
