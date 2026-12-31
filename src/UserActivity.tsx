import {
  ArrowLeft,
  Building2,
  ClipboardList,
  MessagesSquare,
  Handshake,
  Wallet,
  BriefcaseBusiness,
  Receipt,
} from "lucide-react";
import { activityFor } from "./activity";
import { money, time, names } from "./shared";
import { url } from "./directory";
import { labels, stages } from "./serviceLabels";
import { serviceTotals, billable } from "./finance";
import { totals } from "./finance";
import "./activity.css";
type Row = Record<string, any>;
export function UserActivity({
  s,
  person,
  params,
}: {
  s: Row;
  person: Row;
  params: URLSearchParams;
}) {
  const data = activityFor(s, person.id);
  const sections = [
    ["listings", "الإعلانات", Building2, "لم ينشر هذا الحساب أي إعلان."],
    ["requests", "الطلبات", ClipboardList, "لا توجد طلبات مرتبطة بهذا الحساب."],
    ["chats", "المحادثات", MessagesSquare, "لا توجد محادثات متاحة حتى الآن."],
    [
      "services",
      "الخدمات",
      BriefcaseBusiness,
      "لا توجد طلبات خدمات لهذا الحساب.",
    ],
    ["sales", "الصفقات", Handshake, "لم تُسجّل صفقات بيع لهذا الحساب."],
    ["fees", "العمولات", Wallet, "لا توجد عمولات مسجّلة."],
    ["collected", "تحصيلات سجّلها", Receipt, "لم يسجّل هذا المستخدم تحصيلات."],
  ] as const;
  const tabs = sections.filter(
    ([k]) => k !== "collected" || data.collected.length,
  );
  const current =
    tabs.find(([k]) => k === params.get("activity")) ||
    tabs.find(([k]) => data[k].length) ||
    tabs[0];
  const key = current[0];
  const list: Row[] = data[key];
  const page = Math.max(
    1,
    Math.min(
      Number.parseInt(params.get("part") || "1", 10) || 1,
      Math.ceil(list.length / 6),
    ),
  );
  function self(activity: string, part = 1) {
    const next = new URLSearchParams(params);
    next.set("activity", activity);
    next.set("part", String(part));
    return "/page/people?" + next + "#activity";
  }
  const sum = totals(
    data.fees.map((d) => ({
      sale: d.sale,
      commission: d.amounts.fee,
      paid: d.amounts.paid,
    })),
  );
  return (
    <section className="personActivity" id="activity">
      <header>
        <h3>نشاط الحساب</h3>
        <a
          href="#user-details"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById("user-details")?.scrollIntoView();
          }}
        >
          بيانات الحساب <ArrowLeft />
        </a>
      </header>
      <nav aria-label="نشاط الحساب">
        {tabs.map(([k, label, Icon]) => (
          <a
            key={k}
            data-activity={k}
            aria-current={k === key ? "page" : undefined}
            href={self(k)}
          >
            <Icon />
            {label}
            <b>{data[k].length}</b>
          </a>
        ))}
      </nav>
      {key === "fees" && !!list.length && (
        <div className="feeTotals">
          <strong>
            {person.role === "staff"
              ? "عمولات الصفقات المسندة للموظف"
              : "حصة " + person.name}
          </strong>
          <span>المستحق {money(sum.fee)}</span>
          <span>المحصّل {money(sum.paid)}</span>
          <span>المتبقي {money(sum.balance)}</span>
        </div>
      )}
      {!list.length && <p>{current[3]}</p>}
      {list.slice((page - 1) * 6, page * 6).map((r, i) => {
        if (key === "services") {
          const { balance, paid } = serviceTotals([r]);
          return (
            <a
              key={r.id}
              className="activityRecord"
              href={url("services", {
                id: r.id,
                profile: person.id,
                activity: key,
                part: String(page),
              })}
            >
              <div>
                <strong>
                  {labels[r.kind]} · {r.title}
                </strong>
                <small>
                  طلب {r.no} · {time(r.at)}
                  {billable(r)
                    ? " · المحصّل " +
                      money(paid) +
                      " · المتبقي " +
                      money(balance)
                    : r.amount != null
                      ? " · العرض " + money(r.amount)
                      : ""}
                </small>
              </div>
              <span>{stages[r.status]}</span>
              <ArrowLeft />
            </a>
          );
        }
        const unit = key === "listings",
          chat = key === "chats",
          fee = key === "fees",
          payment = key === "collected";
        const dest = unit
          ? "queue"
          : chat
            ? "chat"
            : key === "requests"
              ? "deals"
              : "finance";
        const prop = unit ? r.draft || r : null;
        const last = chat ? r.messages.at(-1) : null;
        const info = unit
          ? [r.id, prop.region, money(prop.price)]
          : [
              "طلب " + r.no,
              time(last?.at || r.payment?.at || r.closed || r.at),
              chat
                ? r.messages.length + " رسالة"
                : fee
                  ? "حصة " + r.side + " · " + money(r.amounts.fee)
                  : payment
                    ? r.payment.side === "buyer"
                      ? "من المشتري"
                      : "من البائع"
                    : r.owner === person.id
                      ? "بائع"
                      : r.buyer === person.id
                        ? "مشتري"
                        : r.agent === person.id
                          ? "الموظف المسؤول"
                          : "",
            ];
        const status = unit
          ? r.review === "deleted"
            ? "محذوف"
            : r.draft
              ? "تعديل معلّق"
              : r.review === "approved"
                ? r.status
                : names[r.review]
          : fee
            ? r.amounts.balance
              ? "متبقي " + money(r.amounts.balance)
              : "مسددة"
            : payment
              ? money(r.payment.amount)
              : key === "sales"
                ? money(r.sale)
                : r.phase;
        return (
          <a
            key={r.id + "-" + i}
            className="activityRecord"
            href={url(dest, {
              id: r.id,
              profile: person.id,
              activity: key,
              part: String(page),
              ...(payment ? { payment: r.payment.at } : {}),
            })}
          >
            {prop?.images?.[0] && <img alt="" src={prop.images[0]} />}
            <div>
              <strong>{prop?.title || r.title}</strong>
              <small>{info.filter(Boolean).join(" · ")}</small>
            </div>
            <span>{status}</span>
            <ArrowLeft />
          </a>
        );
      })}
      {list.length > 6 && (
        <footer>
          {page > 1 && <a href={self(key, page - 1)}>السابق</a>}
          <span>
            {page} من {Math.ceil(list.length / 6)}
          </span>
          {page * 6 < list.length && <a href={self(key, page + 1)}>التالي</a>}
        </footer>
      )}
    </section>
  );
}
