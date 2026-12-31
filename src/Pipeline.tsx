import { useVisitState } from "./officeHistory";
import { LinkedRow, ProfileName } from "./ProfileLinks";
import { useState } from "react";
import {
  ArrowUpLeft,
  CalendarDays,
  UserRoundPlus,
  Check,
  Search,
  MessageCircle,
  ChevronLeft,
  FolderOpen,
  Columns3,
  ChartNoAxesCombined,
  Table2,
  MapPin,
  ArrowDownWideNarrow,
  SlidersHorizontal,
} from "lucide-react";
import { money } from "./shared";
import { searchKey } from "./propertySearch";
import { url } from "./directory";

type Row = Record<string, any>;
const lanes = ["طلبات جديدة", "قيد المتابعة", "المعاينات", "التفاوض والحجز"];
function stage(d: Row) {
  if (!d.agent) return 0;
  if (["تفاوض", "محجوزة"].includes(d.phase)) return 3;
  return ["موعد مقترح", "معاينة مؤكدة"].includes(d.phase) ? 2 : 1;
}
const date = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "numeric",
  month: "short",
  timeZone: "Africa/Cairo",
});
const appointment = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Africa/Cairo",
});
export function WorkspaceTabs({ params }: { params: URLSearchParams }) {
  const value = params.has("view")
    ? "table"
    : params.get("mode") === "reports"
      ? "reports"
      : "board";
  return (
    <div className="workTabs" role="navigation" aria-label="طريقة المتابعة">
      <a
        href="/page/home"
        aria-current={value === "board" ? "page" : undefined}
      >
        <Columns3 />
        مسار الطلبات
      </a>
      <a
        href="/page/home?view=review"
        aria-current={value === "table" ? "page" : undefined}
      >
        <Table2 />
        السجلات
      </a>
      <a
        href="/page/home?mode=reports"
        aria-current={value === "reports" ? "page" : undefined}
      >
        <ChartNoAxesCombined />
        التقارير
      </a>
    </div>
  );
}
function Ticket({ d, unit, buyer, seller, agent, agents, assign, busy }: any) {
  const [target, set] = useState("");
  const details = url("deals", { id: d.id }),
    visit = stage(d) === 2;
  return (
    <div className="ticket">
      <LinkedRow
        className="ticketTop"
        href={details}
        label={"فتح الطلب " + d.no}
      >
        {unit?.images?.length > 0 && (
          <div className="ticketPhoto">
            <img src={unit.images[0]} alt="" loading="lazy" />
            <b>{money(unit.price)}</b>
          </div>
        )}
        <div className="ticketBody">
          <div className="ticketMeta">
            <span dir="ltr">#{d.no}</span>
            <time dateTime={d.at}>{date.format(new Date(d.at))}</time>
          </div>
          <h3>
            {d.title}
            <ArrowUpLeft />
          </h3>
          {unit && (
            <small>
              <MapPin />
              {unit.region}، {unit.gov}
            </small>
          )}
          <div className="buyer">
            <i>{buyer?.name?.trim().slice(0, 1) || "؟"}</i>
            <ProfileName id={buyer?.id} name={buyer?.name || "مشتري"} />
            <span>{d.phase}</span>
          </div>
          {seller && (
            <div className="sellerLine">
              البائع · <ProfileName id={seller.id} name={seller.name} />
            </div>
          )}
          {visit && d.date && (
            <time className="visitTime" dateTime={d.date}>
              <CalendarDays />
              {appointment.format(new Date(d.date))}
            </time>
          )}
        </div>
      </LinkedRow>
      {d.agent ? (
        <div className="agentBar">
          {agent ? (
            <ProfileName id={agent.id} name={agent.name} />
          ) : (
            <a href={details}>تغيير المسؤول</a>
          )}
          <a href={d.ready ? url("chat", { id: d.id }) : details}>
            {d.ready ? (
              <>
                <MessageCircle />
                المحادثة
              </>
            ) : (
              <>
                التفاصيل
                <ChevronLeft />
              </>
            )}
          </a>
        </div>
      ) : (
        <form
          className="agentBar"
          onSubmit={(e) => {
            e.preventDefault();
            assign(d.id, target);
          }}
        >
          <UserRoundPlus />
          <select
            required
            value={target}
            aria-label={"تعيين مسؤول للطلب " + d.no}
            onChange={(e) => set(e.target.value)}
          >
            <option value="">اختر المسؤول</option>
            {agents.map((a: Row) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!target || busy}
            aria-label={"تأكيد التعيين للطلب " + d.no}
          >
            <Check />
          </button>
        </form>
      )}
    </div>
  );
}
export function Pipeline({ s, task, act, busy }: any) {
  const [expanded, expand] = useVisitState("expanded", false);
  const [q, search] = useVisitState("pipelineSearch", ""),
    [agent, choose] = useVisitState("agent", ""),
    [reverse, sort] = useVisitState("reverse", false),
    [selected, focus] = useVisitState("lane", 0),
    [photos, show] = useVisitState("photos", true);
  const people = new Map<string, Row>(s.people.map((x: Row) => [x.id, x]));
  const units = new Map<string, Row>(s.queue.map((x: Row) => [x.id, x]));
  const query = searchKey(q);
  const active: Row[] = s.deals.filter((d: Row) => !d.closed);
  const filtered = active
    .filter(
      (d) =>
        (!agent || (d.agent || "none") === agent) &&
        (!query ||
          searchKey(
            [
              d.title,
              d.no,
              people.get(d.buyer)?.name,
              units.get(d.unit)?.region,
              units.get(d.unit)?.gov,
            ].join(" "),
          ).includes(query)),
    )
    .sort((a, b) => (reverse ? -1 : 1) * (Date.parse(b.at) - Date.parse(a.at)));
  const lists = lanes.map((_, i) => filtered.filter((d) => stage(d) === i));
  const current =
    (query || agent) && filtered.length > 0 && !lists[selected].length
      ? lists.findIndex((list) => list.length)
      : selected;
  const assign = (id: string, target: string) =>
    task(() => act("assign", { id, target }, "تم إسناد الطلب للموظف"));
  return (
    <section className="pipeline" data-photos={photos}>
      <div className="pipeControls" data-expanded={expanded}>
        <label>
          <Search />
          <input
            type="search"
            aria-label="بحث في الطلبات"
            placeholder="العقار، المشتري أو رقم الطلب"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <button
          className="pipeToggle"
          aria-label="خيارات عرض الطلبات"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          <SlidersHorizontal />
          {agent && <b>١</b>}
        </button>
        <select
          aria-label="تصفية حسب المسؤول"
          value={agent}
          onChange={(e) => {
            choose(e.target.value);
            if (e.target.value === "none") focus(0);
            else if (e.target.value) focus(1);
          }}
        >
          <option value="">كل المسؤولين</option>
          <option value="none">بدون مسؤول</option>
          {s.agents.map((a: Row) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <button aria-pressed={reverse} onClick={() => sort(!reverse)}>
          <ArrowDownWideNarrow />
          {reverse ? "الأقدم أولًا" : "الأحدث أولًا"}
        </button>
        <button aria-pressed={!photos} onClick={() => show(!photos)}>
          <SlidersHorizontal />
          {photos ? "عرض مختصر" : "عرض الصور"}
        </button>
        <span aria-live="polite">
          {filtered.length} من {active.length} طلب
        </span>
      </div>
      <div className="lanePick">
        {lanes.map((label, i) => (
          <button
            key={label}
            disabled={!!(query || agent) && !lists[i].length}
            aria-pressed={i === current}
            onClick={() => focus(i)}
          >
            {label} ({lists[i].length})
          </button>
        ))}
      </div>
      {!filtered.length ? (
        <div className="emptyPipeline">
          <FolderOpen />
          {active.length ? (
            <>
              <p>مفيش طلبات مطابقة للبحث.</p>
              <button
                onClick={() => {
                  search("");
                  choose("");
                  focus(0);
                }}
              >
                مسح الفلاتر
              </button>
            </>
          ) : (
            <p>لا توجد طلبات مفتوحة. ستظهر الطلبات الجديدة هنا فور إرسالها.</p>
          )}
        </div>
      ) : (
        <div className="lanes">
          {lists.map((list, i) => (
            <section key={i} className="lane" data-selected={i === current}>
              <h2>
                <i />
                {lanes[i]}
                <b>{list.length}</b>
              </h2>
              {list.map((d) => (
                <Ticket
                  key={d.id}
                  {...{
                    d,
                    unit: units.get(d.unit),
                    buyer: people.get(d.buyer),
                    seller: people.get(d.owner),
                    agent: people.get(d.agent),
                    agents: s.agents,
                    assign,
                    busy,
                  }}
                />
              ))}
              {!list.length && <p>لا توجد طلبات في هذه المرحلة</p>}
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
