import { ServicePayments } from "./ServiceFinance";
import { Camera, Scale, ArrowLeft } from "lucide-react";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { ProfileName } from "./ProfileLinks";
import { url } from "./directory";
import { navigateTo, useVisitState } from "./officeHistory";
import { money, time } from "./shared";
import { searchKey } from "./propertySearch";
import "./services.css";
type R = Record<string, any>;
import { labels, stages } from "./serviceLabels";
export function Services({ s, params, task, act, busy }: any) {
  const router = useRouter(),
    admin = s.me.role === "admin",
    owner = s.me.role === "owner",
    rows: R[] = s.services || [];
  const kind = params.get("kind"),
    id = params.get("id"),
    r = rows.find((x) => x.id === id);
  const [unit, select] = useState<string>(params.get("unit") || "");
  const [status, filter] = useVisitState("serviceStatus", ""),
    [q, search] = useVisitState("serviceQuery", "");
  const user = (x: R) => s.people.find((p: R) => p.id === x.user);
  const submit =
    (action: string, extra: R = {}) =>
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const data: R = Object.fromEntries(f);
      if (action === "quoteService") data.amount = Number(data.amount);
      task(async () => {
        if (
          (await act(action, { ...data, id, ...extra }, "تم تحديث الطلب")) &&
          action === "requestService"
        )
          navigateTo(router.history, "/page/services");
      });
    };
  const button = (title: string) => (
    <button disabled={busy} className="primary">
      {busy ? "لحظات…" : title}
    </button>
  );
  const lead = (
    <p className="serviceHint">
      السعر بيتحدد حسب تفاصيل كل طلب، ومنفصل عن عمولة البيع. التنفيذ يبدأ بعد
      موافقتك على العرض.
    </p>
  );
  if (id) {
    if (!r) return <p>طلب الخدمة غير متاح لهذا الحساب.</p>;
    const client = user(r);
    return (
      <section className="serviceDetail paper stack">
        <a className="backlink" href="/page/services">
          كل طلبات الخدمات <ArrowLeft />
        </a>
        <small>
          طلب رقم {r.no} · {time(r.at)}
        </small>
        <h2>
          {labels[r.kind]} · {r.title}
        </h2>
        {admin && client && (
          <div>
            صاحب الطلب　
            <ProfileName id={client.id} name={client.name} />
          </div>
        )}
        {admin && r.unit && (
          <a className="ownerLink" href={url("queue", { id: r.unit })}>
            فتح ملف العقار
          </a>
        )}
        <p>{r.brief}</p>
        <strong className="servicePhase">{stages[r.status]}</strong>
        {r.amount != null && (
          <div className="serviceOffer">
            <small>عرض نور هاوس</small>
            <h3>{money(r.amount)}</h3>
            <p>{r.scope}</p>
            <small>تكلفة مستقلة عن عمولة البيع</small>
          </div>
        )}
        <ServicePayments
          key={r.id + ":" + (r.payments?.length || 0)}
          {...{ r, s, task, act, busy }}
        />
        {r.reason && <p>{r.reason}</p>}
        {r.result && <p>تفاصيل إتمام الخدمة · {r.result}</p>}
        {admin && r.status === "pending" && (
          <>
            <form className="stack" onSubmit={submit("quoteService")}>
              <label>
                السعر الإجمالي بالجنيه المصري
                <input
                  name="amount"
                  required
                  type="number"
                  min=".01"
                  max="100000000000"
                  step=".01"
                />
              </label>
              <label>
                نطاق الخدمة والموعد المتوقع
                <textarea
                  required
                  name="scope"
                  minLength={3}
                  maxLength={800}
                  placeholder={
                    r.kind === "photo"
                      ? "مدة جلسة التصوير وعدد الصور وموعد التسليم"
                      : "المستندات المطلوب مراجعتها وموعد الرد"
                  }
                />
              </label>
              {button("إرسال عرض السعر")}
            </form>
            <details>
              <summary>تعذّر تقديم الخدمة</summary>
              <form className="stack" onSubmit={submit("rejectService")}>
                <label>
                  السبب
                  <input name="reason" required minLength={3} maxLength={800} />
                </label>
                {button("إرسال الاعتذار")}
              </form>
            </details>
          </>
        )}
        {!admin && r.status === "quoted" && (
          <form
            className="stack"
            onSubmit={submit("acceptService", {
              accept: true,
              amount: r.amount,
            })}
          >
            <label className="terms">
              <input type="checkbox" required />
              أوافق على نطاق الخدمة وتكلفتها البالغة {money(r.amount)}
            </label>
            {button("قبول عرض السعر")}
          </form>
        )}
        {!admin && ["pending", "quoted"].includes(r.status) && (
          <form onSubmit={submit("declineService")}>
            <button disabled={busy}>
              {r.status === "pending" ? "إلغاء الطلب" : "رفض العرض"}
            </button>
          </form>
        )}
        {admin && r.status === "accepted" && (
          <form onSubmit={submit("startService")}>{button("بدء التنفيذ")}</form>
        )}
        {admin && r.status === "started" && (
          <form className="stack" onSubmit={submit("completeService")}>
            <label>
              تفاصيل التسليم أو نتيجة الخدمة
              <textarea name="result" required minLength={3} maxLength={800} />
            </label>
            {button("تأكيد إتمام الخدمة")}
          </form>
        )}
        <details>
          <summary>سجل الطلب</summary>
          {r.history.map((h: R) => (
            <p key={h.status}>
              {stages[h.status]} · {time(h.at)}
            </p>
          ))}
        </details>
      </section>
    );
  }
  if (!admin && (kind === "legal" || (owner && kind === "photo"))) {
    const units = new Map<string, string>();
    if (!owner) for (const d of s.deals) units.set(d.unit, d.title);
    for (const x of owner ? s.mine : s.units)
      if (kind !== "photo" || x.status !== "مباعة") units.set(x.id, x.title);
    return (
      <form
        className="paper stack serviceDetail"
        onSubmit={submit("requestService", { kind, unit })}
      >
        <h2>طلب {labels[kind]}</h2>
        {lead}
        <label>
          العقار
          <select
            value={unit}
            required
            onChange={(e) => select(e.target.value)}
          >
            <option value="">اختر العقار</option>
            {owner && <option value="new">عقار لم يُعلن عنه بعد</option>}
            {[...units].map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
        </label>
        {unit === "new" && (
          <label>
            وصف مختصر للعقار والمنطقة
            <input name="title" minLength={2} maxLength={80} required />
          </label>
        )}
        <label>
          تفاصيل الطلب
          <textarea
            name="brief"
            minLength={3}
            maxLength={800}
            required
            placeholder={
              kind === "photo"
                ? "المساحة وعدد الغرف وأفضل وقت للتصوير"
                : "مثلاً مراجعة عقد البيع أو تسلسل الملكية"
            }
          />
        </label>
        <small>ما تكتبش أرقام بطاقات أو بيانات حساسة هنا.</small>
        {button("طلب عرض سعر")}
      </form>
    );
  }
  const filtered = rows.filter(
    (x) =>
      (!status || status === x.status) &&
      searchKey(
        [x.no, x.title, user(x)?.name, labels[x.kind]].join(" "),
      ).includes(searchKey(q)),
  );
  return (
    <section className="serviceHub">
      {!admin && (
        <>
          <div className="serviceChoices">
            {(owner ? ["photo", "legal"] : ["legal"]).map((k) => (
              <a key={k} href={url("services", { kind: k })}>
                {k === "photo" ? <Camera /> : <Scale />}
                <div>
                  <h3>{labels[k]}</h3>
                  <p>
                    {k === "photo"
                      ? "جلسة تصوير للعقار قبل أو بعد نشر الإعلان"
                      : "طلب مراجعة عقد البيع أو مستندات الملكية"}
                  </p>
                  <strong>
                    اطلب عرض سعر <ArrowLeft />
                  </strong>
                </div>
              </a>
            ))}
          </div>
          {lead}
        </>
      )}
      <div className="paper">
        <h3>{admin ? "طلبات الخدمات" : "طلباتي"}</h3>
        <div className="findrow">
          <input
            type="search"
            value={q}
            placeholder="رقم الطلب أو العقار أو الخدمة"
            aria-label="بحث في الخدمات"
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="حالة الخدمة"
            value={status}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">جميع الحالات</option>
            {Object.entries(stages).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        {!filtered.length && (
          <p className="serviceHint">
            {rows.length
              ? "لا توجد طلبات مطابقة"
              : "لا توجد طلبات خدمات حتى الآن."}
          </p>
        )}
        {filtered.map((x) => (
          <a
            className="serviceRow"
            key={x.id}
            href={url("services", { id: x.id })}
          >
            <div>
              <small>
                #{x.no} · {labels[x.kind]}
              </small>
              <strong>{x.title}</strong>
              <small>{time(x.at)}</small>
            </div>
            <div>
              {x.amount != null && <b>{money(x.amount)}</b>}
              <span>{stages[x.status]}</span>
            </div>
            <ArrowLeft />
          </a>
        ))}
      </div>
    </section>
  );
}
