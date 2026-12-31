import { useVisitState } from "./officeHistory";
import { LinkedRow, ProfileName } from "./ProfileLinks";
import { useState } from "react";
import {
  ShieldCheck,
  Check,
  ChevronLeft,
  Search,
  ArrowRight,
} from "lucide-react";
import { choices, effective, rights } from "./permissions";
import { names } from "./shared";
import { searchKey } from "./propertySearch";
import { url } from "./directory";
import { useBlocker } from "@tanstack/react-router";
type R = Record<string, any>;
const labels: Record<string, string[]> = rights;
function Editor({ person, act, task, busy, params, demo }: any) {
  const [revision, version] = useState<number>(person.permissionRevision || 0);
  const [selected, set] = useState<string[]>(() => [...effective(person)]);
  const [saved, done] = useState(false);
  const current: string[] = effective(person);
  const stale = revision !== (person.permissionRevision || 0);
  const dirty =
    selected.length !== current.length ||
    selected.some((k) => !current.includes(k));
  const [confirmed, confirm] = useState(false);
  useBlocker({
    shouldBlockFn: () =>
      dirty &&
      !busy &&
      !window.confirm(
        "عندك تغييرات في الصلاحيات لسه ما اتحفظتش. تغادر الصفحة؟",
      ),
    enableBeforeUnload: dirty && !busy,
  });
  function change(next: string[]) {
    set(next);
    done(false);
    confirm(false);
  }
  return (
    <form
      className="grantSheet"
      onSubmit={(e) => {
        e.preventDefault();
        if (!dirty || busy || stale || !confirmed) return;
        task(async () => {
          if (
            await act(
              "permissions",
              { target: person.id, permissions: selected, revision },
              "تم تحديث الصلاحيات",
            )
          ) {
            version(revision + 1);
            done(true);
            confirm(false);
          }
        });
      }}
    >
      <a
        data-office-back
        href={
          params.get("from") === "profile"
            ? url("people", { id: person.id })
            : url("permissions", { q: params.get("q") || "" })
        }
      >
        <ArrowRight />
        العودة إلى {params.get("from") === "profile" ? "الحساب" : "المستخدمين"}
      </a>
      <div className="grantHeader">
        <span className="grantAvatar">{person.name[0]}</span>
        <div>
          <h2>
            <ProfileName id={person.id} name={person.name} />
          </h2>
          <small>
            {names[person.role]} · <bdi>{person.email}</bdi>
          </small>
        </div>
        <button
          type="button"
          disabled={busy || !selected.length}
          onClick={() => change([])}
        >
          إلغاء كل الصلاحيات
        </button>
      </div>
      <p>
        الصلاحيات دي بتضاف لمهام {names[person.role]} الأساسية. إدارة صلاحيات
        الآخرين وإيقاف الحسابات متاحين للمدير فقط.
      </p>
      {!demo && (
        <p>
          لازم المستخدم يفعّل التحقق بخطوتين قبل منح الصلاحيات. بعد الحفظ هيحتاج
          يسجّل الدخول من جديد.
        </p>
      )}
      <div className="grantGrid">
        {choices(person).map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              name={k}
              disabled={
                busy || stale || (person.suspended && !selected.includes(k))
              }
              checked={selected.includes(k)}
              onChange={(e) =>
                change(
                  e.target.checked
                    ? [...selected, k]
                    : selected.filter((v) => v !== k),
                )
              }
            />
            <span>
              <b>{labels[k][0]}</b>
              <small>{labels[k][1]}</small>
            </span>
          </label>
        ))}
      </div>
      {stale && !busy && (
        <p role="alert">
          اتعدلت الصلاحيات من مكان تاني.{" "}
          <button
            type="button"
            onClick={() => {
              version(person.permissionRevision || 0);
              change([...current]);
            }}
          >
            عرض أحدث صلاحيات
          </button>
        </p>
      )}
      {dirty && !stale && (
        <label className="grantConfirm">
          <input
            required
            type="checkbox"
            checked={confirmed}
            onChange={(e) => confirm(e.target.checked)}
          />{" "}
          أؤكد تعديل صلاحيات {person.name} حسب الاختيارات أعلاه
        </label>
      )}
      <div className="grantSave">
        <span role="status">
          {saved && !dirty ? "تم الحفظ · " : ""}
          {selected.length} من {choices(person).length} صلاحيات
        </span>
        <button
          type="button"
          disabled={!dirty || busy}
          onClick={() => change([...current])}
        >
          تراجع
        </button>
        <button
          className="primary"
          disabled={!dirty || busy || !confirmed || stale}
        >
          <Check />
          {busy ? "جاري الحفظ…" : "حفظ الصلاحيات"}
        </button>
      </div>
    </form>
  );
}
export function Permissions({ s, params, act, task, busy }: any) {
  const [q, search] = useVisitState("grantSearch", params.get("q") || "");
  const [role, filter] = useVisitState("grantRole", "");
  const users: R[] = s.people.filter(
    (p: R) => p.role !== "admin" && p.id !== s.me.id,
  );
  const id = params.get("id");
  if (id) {
    const person = users.find((x) => x.id === id);
    return person ? (
      <Editor key={id} {...{ person, params, act, task, busy, demo: s.demo }} />
    ) : (
      <p>الحساب غير متاح لتعديل الصلاحيات.</p>
    );
  }
  const result = users.filter(
    (p) =>
      (!role || role === p.role) &&
      searchKey([p.name, p.phone, p.email].join(" ")).includes(searchKey(q)),
  );
  return (
    <div className="paper grantList">
      <div className="findrow">
        <label>
          <Search />
          <input
            type="search"
            value={q}
            aria-label="البحث عن مستخدم"
            placeholder="اسم المستخدم أو الهاتف أو البريد"
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          value={role}
          aria-label="نوع الحساب"
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">كل الحسابات</option>
          {["staff", "owner", "buyer"].map((k) => (
            <option key={k} value={k}>
              {names[k]}
            </option>
          ))}
        </select>
      </div>
      <p aria-live="polite">
        اضغط على الاسم لفتح الملف، أو على باقي الصف لتعديل الصلاحيات ·{" "}
        {result.length} نتيجة
      </p>
      {result.map((p) => (
        <LinkedRow
          label={"تعديل صلاحيات " + p.name}
          className="grantRow"
          key={p.id}
          href={url("permissions", { id: p.id, q })}
        >
          <span className="grantAvatar">{p.name[0]}</span>
          <div>
            <b>
              <ProfileName id={p.id} name={p.name} />
            </b>
            <small>
              <bdi>{p.email}</bdi>
            </small>
          </div>
          <span>
            {names[p.role]}
            {p.suspended ? " · موقوف" : ""}
          </span>
          <span>
            <ShieldCheck />
            {effective(p).length} صلاحيات
          </span>
          <ChevronLeft />
        </LinkedRow>
      ))}
      {!result.length && <p>لا توجد حسابات مطابقة.</p>}
    </div>
  );
}
