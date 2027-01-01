import {
  GoogleButton,
  GoogleLink,
  GoogleEnrollment,
  GooglePassword,
} from "./GoogleAccess";
import { cardImage } from "./catalog";
import {
  useVisitState,
  navigateTo,
  useOfficeOrigin,
  useVisitRestore,
} from "./officeHistory";
import { ProfileName, Participants } from "./ProfileLinks";
import { ServiceReport } from "./ServiceFinance";
import { Services } from "./Services";
import { Permissions } from "./UserGrants";
import { can } from "./permissions";
import { useRouter } from "@tanstack/react-router";
import { searchKey } from "./propertySearch";
import { totals } from "./finance";
import { PhotoEditor, type EditorHandle } from "./Gallery";
import { Office, Ledger, AuditLog } from "./Office";
import { UserActivity } from "./UserActivity";
import { Address, url } from "./directory";
import { useState, useEffect, useRef } from "react";
import { api, names, money, time, upload } from "./shared";
import { CompanyEditor } from "./Company";
import { Content } from "./Content";
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Copy,
  MessagesSquare,
  ImagePlus,
  CalendarDays,
  Send,
  CheckCheck,
  ChevronDown,
  Trash2,
} from "lucide-react";
type Row = Record<string, any>;
function fields(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return new FormData(e.currentTarget);
}
function ChatAttachment() {
  const [filename, setFilename] = useState("");
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="attachment">
      <label>
        <ImagePlus />
        <span>{filename || "إرفاق صورة"}</span>
        <input
          ref={input}
          type="file"
          name="attachment"
          aria-label="إرفاق صورة"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => setFilename(e.target.files?.[0]?.name || "")}
        />
      </label>
      {filename && (
        <button
          type="button"
          aria-label="إزالة المرفق"
          onClick={() => {
            if (input.current) input.current.value = "";
            setFilename("");
          }}
        >
          <Trash2 />
        </button>
      )}
    </div>
  );
}
function fileInput(
  key: string,
  text: string,
  required = false,
  multiple = false,
) {
  return (
    <label>
      {text}
      <input
        required={required}
        name={key}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple={multiple}
      />
    </label>
  );
}
function input(
  name: string,
  label: string,
  value: any = "",
  type = "text",
  required = true,
) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value}
        autoComplete={
          type === "email" ? "email" : name === "name" ? "name" : undefined
        }
        required={required}
        min={type === "number" ? 0 : undefined}
        minLength={name === "password" ? 10 : undefined}
      />
    </label>
  );
}
function fileUrl(id: string) {
  return import.meta.env.MODE === "showcase"
    ? "/showcase/docs/" + id + ".webp"
    : "/api/file/" + id;
}
function link(x: string, i: number) {
  return (
    <a
      className="link"
      key={x}
      href={fileUrl(x)}
      target="_blank"
      rel="noreferrer"
    >
      مستند {i + 1} ↗{" "}
    </a>
  );
}
export default function Account({
  params,
  record,
  panel,
  s,
  open,
  toast,
  task,
  act,
  busy,
  refetch,
  sel,
  detail,
}: any) {
  const router = useRouter();
  const origin = useOfficeOrigin();
  useVisitRestore(
    ["login", "register", "otp", "security", "privacy"].includes(panel),
  );
  const u = s?.me,
    root = u?.role === "admin",
    staff = root || u?.role === "staff",
    owner = u?.role === "owner";
  const selected = record,
    [uri, setURI] = useState(""),
    [backup, codes] = useState<string[]>([]);
  const p = s?.mine.find((x: Row) => x.id === selected),
    d = s?.deals.find((x: Row) => x.id === selected),
    m = p?.draft || p;
  const editor = useRef<EditorHandle>(null);
  const [attachmentKey, resetAttachment] = useState(0);
  const [confirmAccess, setConfirmAccess] = useState("");
  const [dealQuery, setDealQuery] = useVisitState("dealQuery", "");
  const [reveal, setReveal] = useState(false);
  const paymentKey = useRef("");
  const property = d && s.units.find((item: Row) => item.id === d.unit);
  const pinned = useRef(true);
  const [below, showBelow] = useState(false);
  const bottom = () => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
    pinned.current = true;
    showBelow(false);
  };
  const [draft, write] = useState("");
  const chat = useRef<HTMLDivElement>(null);
  const [byPhone, togglePhone] = useState(false);
  const [forgot, setForgot] = useState(false),
    [sent, setSent] = useState(false);
  const [token, setToken] = useState("");
  useEffect(() => {
    if (panel !== "login") return;
    function readLink() {
      const value =
        new URLSearchParams(window.location.hash.slice(1)).get("reset") || "";
      setToken(value);
      setSent(false);
      setForgot(false);
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, [panel]);
  const login = panel === "login",
    test = s?.demo;
  useEffect(() => {
    if (panel === "home" && params.get("google") === "ok" && u) {
      router.history.replace(
        sel && u.role === "buyer"
          ? "/property/" + encodeURIComponent(sel)
          : "/page/home",
      );
    }
  }, [panel, params.get("google"), u?.id, sel, router]);
  function nav(k: string, text: string, id = "") {
    return (
      <button
        className={"jump jump-" + k}
        onClick={() => {
          open(k, id);
        }}
      >
        {k === "chat" && <MessagesSquare />}
        {text}
        <ArrowLeft />
      </button>
    );
  }
  const submit = (title: string) => (
    <button className="primary" disabled={busy}>
      {busy ? "لحظات…" : title}
    </button>
  );
  const person = (id: string) =>
    s.people.find((x: Row) => x.id === id)?.name || "—";
  const accountName = (id: string) =>
    root && s.people.some((v: Row) => v.id === id) ? (
      <ProfileName id={id} name={person(id)} />
    ) : (
      person(id)
    );
  const deal = (action: string, extra: Row = {}, msg = "") =>
    task(() => act(action, { id: d.id, ...extra }, msg));
  const contextUser =
    root &&
    params.get("profile") &&
    s.people.find((v: Row) => v.id === params.get("profile"));
  const summary = totals(record ? (d ? [d] : []) : s?.deals || []);
  const confirmLogin = async (role?: string) => {
    await api("action", { action: "init", role });
    const fresh = await refetch();
    if (fresh.error) throw fresh.error;
    if (sel && fresh.data?.me?.role === "buyer") detail(sel);
    else open("home");
  };
  useEffect(() => {
    if (panel === "chat" && d && chat.current) {
      if (pinned.current || d.messages.at(-1)?.by === u.id) bottom();
      else showBelow(true);
      if (!d.ready || d.closed) return;
      if (d.messages.some((x: Row) => x.by !== u.id && !x.read.includes(u.id)))
        act("read", { id: d.id }).catch(() => {});
    }
  }, [panel, d?.messages.length]);
  useEffect(() => {
    const thread = chat.current;
    if (!thread || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (pinned.current) bottom();
    });
    observer.observe(thread);
    return () => observer.disconnect();
  }, [panel, d?.id, d?.ready]);
  function review(x: Row, profile = false) {
    const item = x.draft || x;
    return (
      <section className="block reviewSheet" key={x.id}>
        <h3>{profile ? x.name : item.title}</h3>
        {profile && root ? (
          <>
            <UserActivity s={s} person={x} params={params} />
            <dl className="userFacts" id="user-details">
              <div>
                <dt>رقم الموبايل</dt>
                <dd>
                  {x.phone ? (
                    <>
                      <bdi dir="ltr">{x.phone}</bdi>
                      {x.verifiedMobile && <small>رقم مؤكد</small>}
                      <button
                        type="button"
                        aria-label="نسخ رقم الموبايل"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(x.phone);
                            toast("تم نسخ الرقم");
                          } catch {
                            toast("حدّد الرقم وانسخه يدويًا");
                          }
                        }}
                      >
                        <Copy />
                      </button>
                    </>
                  ) : (
                    "غير مسجّل"
                  )}
                </dd>
              </div>
              <div>
                <dt>البريد الإلكتروني</dt>
                <dd>
                  <bdi dir="ltr">{x.email || "غير مسجّل"}</bdi>
                </dd>
              </div>
              <div>
                <dt>نوع الحساب</dt>
                <dd>{names[x.role]}</dd>
              </div>
              <div>
                <dt>الصفة المسجّلة</dt>
                <dd>{x.capacity || "غير مسجّلة"}</dd>
              </div>
              <div>
                <dt>حالة الحساب</dt>
                <dd>{x.suspended ? "موقوف" : "نشط"}</dd>
              </div>
              <div>
                <dt>التحقق من الهوية</dt>
                <dd>{names[x.review] || "غير متاح"}</dd>
              </div>
              <div>
                <dt>اكتمال الملف</dt>
                <dd>{x.completion}٪</dd>
              </div>
              <div>
                <dt>آخر تقديم للهوية</dt>
                <dd>{x.consent ? time(x.consent) : "لا يوجد تاريخ مسجّل"}</dd>
              </div>
              <div className="accountRef">
                <dt>معرّف المستخدم</dt>
                <dd>
                  <bdi dir="ltr">{x.id}</bdi>
                </dd>
              </div>
            </dl>
            {x.reason && <p>سبب قرار المراجعة · {x.reason}</p>}
          </>
        ) : (
          <>
            {" "}
            <p>
              {!profile && <>{accountName(x.owner)} · </>}
              {profile
                ? [names[x.role], x.capacity, x.phone, x.email].join(" · ")
                : [
                    item.region,
                    item.kind,
                    money(item.price),
                    item.size + " م²",
                    item.rooms + " غرف",
                  ].join(" · ")}
            </p>
            <p>
              {x.review === "deleted"
                ? "محذوف · للقراءة فقط"
                : x.draft
                  ? "تعديل معلّق"
                  : names[x.review]}{" "}
              {x.reason}
            </p>
            <p>{item.description}</p>
          </>
        )}
        {root && profile && x.role !== "admin" && (
          <a
            className="ownerLink"
            href={
              "/page/permissions?from=profile&id=" + encodeURIComponent(x.id)
            }
          >
            تعديل الصلاحيات <ArrowLeft />
          </a>
        )}
        {!profile && can(u, "identity") && x.owner && (
          <a
            className="ownerLink"
            href={"/page/people?id=" + encodeURIComponent(x.owner)}
          >
            ملف المالك · {person(x.owner)} <ArrowLeft />
          </a>
        )}
        <div className="tools">
          {item.images?.map((v: string) => (
            <a key={v} href={v} target="_blank" rel="noreferrer">
              <img className="thumb" src={v} />
            </a>
          ))}
          {item.docs?.length > 0 && <b>{profile ? "الهوية" : "عقد الملكية"}</b>}
          {item.docs?.map(link)}
          {!profile && item.chain?.length > 0 && (
            <>
              <b>تسلسل الملكية</b>
              {item.chain.map(link)}
            </>
          )}
        </div>
        {x.review !== "deleted" &&
          ((!profile && can(u, "queue") && x.owner !== u.id) ||
            (profile && !x.sample && x.docs?.length > 0)) &&
          x.status !== "مباعة" && (
            <form
              className="stack"
              onSubmit={(e) => {
                const f = fields(e);
                task(() =>
                  act(
                    profile ? "identity" : "review",
                    {
                      id: x.id,
                      target: x.id,
                      reason: f.get("reason"),
                      confirmed: !!f.get("confirmed"),
                      confirmedPhone: profile ? x.phone : undefined,
                      verdict: f.get("verdict"),
                    },
                    "تم تسجيل القرار",
                  ),
                );
              }}
            >
              {profile && (
                <label>
                  <input type="checkbox" name="confirmed" />{" "}
                  {x.verifiedMobile
                    ? "راجعت الهوية وطابقت البيانات مع الحساب المؤكّد"
                    : "راجعت الهوية وتحققت من الهاتف يدويًا"}
                </label>
              )}
              <div className="tools">
                <select
                  required
                  aria-label="قرار المراجعة"
                  name="verdict"
                  defaultValue=""
                  onChange={(e) => {
                    const form = e.target.form!;
                    const approved = e.target.value === "approved";
                    const reason = form.elements.namedItem(
                      "reason",
                    ) as HTMLInputElement;
                    reason.required = !approved;
                    reason.disabled = approved;
                    const check = form.elements.namedItem(
                      "confirmed",
                    ) as HTMLInputElement | null;
                    if (check) check.required = approved;
                  }}
                >
                  <option value="" disabled>
                    اختر قرار المراجعة
                  </option>
                  <option value="approved">اعتماد</option>
                  <option value="more">استكمال</option>
                  <option value="paused">تعليق</option>
                  <option value="rejected">رفض</option>
                </select>
                <input
                  aria-label="سبب القرار"
                  minLength={2}
                  maxLength={80}
                  placeholder="السبب عند عدم الاعتماد"
                  name="reason"
                />
                {submit("تسجيل القرار")}
              </div>
            </form>
          )}
        <div className="tools">
          {root &&
            profile &&
            !x.sample &&
            x.id !== u.id &&
            x.role !== "admin" && (
              <>
                {confirmAccess === x.id ? (
                  <div className="tools confirmAccess">
                    <strong>
                      {x.suspended ? "إعادة تفعيل" : "إيقاف"} حساب {x.name}؟
                    </strong>
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() =>
                        task(async () => {
                          await act(
                            "access",
                            { target: x.id },
                            "تم تحديث حالة الحساب",
                          );
                          setConfirmAccess("");
                        })
                      }
                    >
                      تأكيد
                    </button>
                    <button onClick={() => setConfirmAccess("")}>إلغاء</button>
                  </div>
                ) : (
                  <button onClick={() => setConfirmAccess(x.id)}>
                    {x.suspended ? "إعادة التفعيل" : "إيقاف الحساب"}
                  </button>
                )}
                {x.role === "buyer" &&
                  !x.docs?.length &&
                  (s.services.some((r: Row) => r.user === x.id) ? (
                    <small>
                      لديه سجل خدمات. استخدم تفويض الصلاحيات بدل تغيير نوع
                      الحساب.
                    </small>
                  ) : (
                    <button onClick={() => open("promote", x.id)}>
                      تعيين موظف
                    </button>
                  ))}
              </>
            )}
          {!profile &&
            x.review !== "deleted" &&
            can(u, "featured") &&
            (x.review === "approved" || x.verified) &&
            !s.mine.some((v: Row) => v.id === x.id) &&
            x.status !== "مباعة" && (
              <button onClick={() => task(() => act("featured", { id: x.id }))}>
                {x.featured ? "إلغاء التمييز" : "تمييز الإعلان"}
              </button>
            )}
        </div>
      </section>
    );
  }
  if (panel === "privacy")
    return (
      <div className="stack aboutPage">
        <h1>عن نور هاوس</h1>
        <p>{s?.content.about}</p>
        <h2>الشروط والخصوصية</h2>
        {test && (
          <p>
            نسخة اختبار محلية. استخدم بيانات وصور وهمية فقط. لا ترفع بطاقة أو
            عقدًا حقيقيًا.
          </p>
        )}
        <p>
          التصفح مجاني. الإعلان للمالك مع مراجعة صفة ممثله عند الحاجة. تُستخدم
          بيانات الهوية والمستندات لمراجعة الطلب بواسطة موظفي المراجعة، ولا تُعرض
          للطرف الآخر.
        </p>
        <p>تخضع الرسائل للمراجعة. يمنع نشر وسائل الاتصال والعنوان التفصيلي.</p>
        {test ? (
          <p>تُحفظ بيانات التدريب محليًا.</p>
        ) : s?.policyUrl ? (
          <a href={s.policyUrl} rel="noopener noreferrer" target="_blank">
            سياسة الخصوصية ومدة الاحتفاظ بالبيانات
          </a>
        ) : (
          <p>رفع المستندات متوقف حتى اعتماد سياسة الخصوصية.</p>
        )}
        <p>{s?.fee?.text} مراجعة المستندات لا تمثل ضمانًا للملكية.</p>
      </div>
    );
  if (s?.google?.setup)
    return (
      <GoogleEnrollment google={s.google} unit={sel} {...{ task, busy }} />
    );
  if (!test && s?.needsProfile && panel !== "security")
    return (
      <div className="stack authCard">
        <h1>متابعة تسجيل الدخول</h1>
        <button
          className="primary"
          disabled={busy}
          onClick={() => task(() => confirmLogin())}
        >
          متابعة إلى حسابي
        </button>
      </div>
    );
  if (login && (forgot || token))
    return (
      <div className="stack authCard">
        <h1>{token ? "كلمة مرور جديدة" : "استعادة الحساب"}</h1>
        {sent ? (
          <p role="status">
            لو البريد مسجّل هيوصلك رابط استعادة صالح لمدة ١٥ دقيقة. راجع البريد
            غير المرغوب فيه.
          </p>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              const f = fields(e);
              task(async () => {
                if (token) {
                  if (f.get("password") !== f.get("confirm"))
                    return toast("كلمتا المرور غير متطابقتين");
                  try {
                    await api("auth/reset-password", {
                      token,
                      newPassword: f.get("password"),
                    });
                  } catch {
                    return toast(
                      "تعذّر تغيير كلمة المرور. راجع الرابط أو اطلب رابطًا جديدًا",
                    );
                  }
                  location.replace("/page/login?updated=1");
                } else {
                  await api("auth/request-password-reset", {
                    email: f.get("email"),
                  });
                  setSent(true);
                }
              });
            }}
          >
            {token ? (
              <>
                <label>
                  كلمة المرور الجديدة
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={10}
                    maxLength={128}
                    autoComplete="new-password"
                  />
                </label>
                <label>
                  تأكيد كلمة المرور
                  <input
                    name="confirm"
                    type="password"
                    required
                    minLength={10}
                    maxLength={128}
                    autoComplete="new-password"
                  />
                </label>
              </>
            ) : (
              <label>
                البريد الإلكتروني
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                />
              </label>
            )}
            {submit(token ? "حفظ كلمة المرور" : "إرسال رابط الاستعادة")}
          </form>
        )}
        <a
          href="/page/login"
          onClick={(e) => {
            e.preventDefault();
            location.replace("/page/login");
          }}
        >
          العودة لتسجيل الدخول
        </a>
      </div>
    );
  if (login || panel === "register")
    return (
      <div className="stack authCard">
        <h1>{login ? "تسجيل الدخول" : "إنشاء حساب"}</h1>
        {s?.google?.enabled && !u && (
          <GoogleButton {...{ params, busy, task }} unit={sel} />
        )}
        {test && (
          <div className="hint">
            <b>جرّب دورًا بحساب محلي</b>
            <div className="tools">
              {["buyer", "owner", "staff", "admin"].map((role) => (
                <button
                  disabled={busy}
                  key={role}
                  onClick={() =>
                    task(async () => {
                      await api("demo", { role });
                      await confirmLogin();
                    })
                  }
                >
                  {names[role]}
                </button>
              ))}
            </div>
          </div>
        )}
        {login && !test && (
          <div
            className="loginModes"
            role="group"
            aria-label="طريقة تسجيل الدخول"
          >
            <button
              disabled={busy}
              aria-pressed={!byPhone}
              onClick={() => togglePhone(false)}
            >
              البريد الإلكتروني
            </button>
            <button
              disabled={busy}
              aria-pressed={byPhone}
              onClick={() => togglePhone(true)}
            >
              الموبايل
            </button>
          </div>
        )}
        <form
          className="stack"
          onSubmit={(e) => {
            const f = fields(e);
            task(async () => {
              if (!login && !test) {
                await api("register", {
                  name: f.get("name"),
                  email: f.get("email"),
                  password: f.get("password"),
                  signupKind: f.get("role"),
                  pendingPhone: f.get("mobile"),
                });
                await confirmLogin();
                return;
              }
              const res = await api(
                login
                  ? byPhone
                    ? "mobile/login"
                    : "auth/sign-in/email"
                  : "auth/sign-up/email",
                {
                  ...(byPhone
                    ? { phone: f.get("phone") }
                    : { email: f.get("email") }),
                  password: f.get("password"),
                  name: f.get("name") || undefined,
                },
              );
              if (res.twoFactorRedirect) {
                open("otp");
                return;
              }
              await confirmLogin(String(f.get("role")));
            });
          }}
        >
          {!login && (
            <>
              {input("name", "الاسم")}
              {!test && (
                <>
                  <label>
                    رقم الموبايل المصري
                    <input
                      name="mobile"
                      type="tel"
                      required
                      autoComplete="tel"
                      dir="ltr"
                      maxLength={32}
                      placeholder="01XXXXXXXXX"
                    />
                  </label>
                  <small>
                    بعد إنشاء الحساب تقدر تدخل بالموبايل أو بالإيميل وكلمة
                    المرور.
                  </small>
                </>
              )}
              <label>
                نوع الحساب
                <select name="role" defaultValue={sel ? "buyer" : "owner"}>
                  <option value="owner">مالك</option>
                  <option value="buyer">مشتري</option>
                </select>
              </label>
            </>
          )}
          {login && byPhone ? (
            <label key="phone">
              رقم الموبايل المصري
              <input
                type="tel"
                name="phone"
                dir="ltr"
                autoComplete="username"
                placeholder="01XXXXXXXXX"
                required
                maxLength={32}
              />
            </label>
          ) : (
            <label key="email">
              البريد الإلكتروني
              <input
                dir="ltr"
                name="email"
                type="email"
                required
                autoComplete={login ? "username" : "email"}
              />
            </label>
          )}
          <div className="passEntry">
            <label htmlFor="account-pass">
              كلمة المرور{!login && " · ١٠ أحرف على الأقل"}
            </label>
            <div>
              <input
                id="account-pass"
                name="password"
                dir="ltr"
                required
                minLength={10}
                autoComplete={login ? "current-password" : "new-password"}
                type={reveal ? "text" : "password"}
              />
              <button
                type="button"
                aria-label={reveal ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                aria-pressed={reveal}
                onClick={() => setReveal(!reveal)}
              >
                {reveal ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>
          {submit(login ? "دخول" : "إنشاء الحساب")}
        </form>
        {login && params.get("updated") === "1" && (
          <p role="status">تم تغيير كلمة المرور. سجّل الدخول من جديد.</p>
        )}
        {login && s?.recovery && (
          <button onClick={() => setForgot(true)}>نسيت كلمة المرور؟</button>
        )}
        <button onClick={() => open(login ? "register" : "login")}>
          {login ? "حساب جديد" : "لدي حساب"}
        </button>
      </div>
    );
  if (panel === "security" && u && s?.google?.linked && !s.google.hasPassword)
    return (
      <GooglePassword
        {...{ task, busy }}
        done={async () => {
          await refetch();
          open("profile");
          toast("تم حفظ كلمة المرور");
        }}
      />
    );
  if (panel === "otp" || panel === "security")
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          const f = fields(e);
          task(async () => {
            if (panel === "security" && !uri) {
              const r = await api("auth/two-factor/enable", {
                password: f.get("password"),
              });
              setURI(r.totpURI);
              codes(r.backupCodes);
            } else {
              await api(
                panel === "otp" && f.get("backup")
                  ? "auth/two-factor/verify-backup-code"
                  : "auth/two-factor/verify-totp",
                { code: f.get("code") },
              );
              setURI("");
              codes([]);
              await confirmLogin();
            }
          });
        }}
      >
        <h2>التحقق بخطوتين</h2>
        {panel === "security" && s?.google?.linked && (
          <p>
            بعد تفعيل التحقق بخطوتين سجّل الدخول بكلمة المرور ورمز المصادقة.
            سيتوقف الدخول بحساب Google.
          </p>
        )}
        {uri && (
          <>
            <p>أدخل المفتاح في تطبيق المصادقة واحفظ رموز الاسترداد بسرية.</p>
            <code dir="ltr">{new URL(uri).searchParams.get("secret")}</code>
            <code dir="ltr">{backup.join(" ")}</code>
          </>
        )}
        {panel === "security" && !uri
          ? input("password", "كلمة المرور", "", "password")
          : input("code", "رمز المصادقة")}
        {panel === "otp" && (
          <label>
            <input type="checkbox" name="backup" /> استخدام رمز استرداد
          </label>
        )}
        {submit("متابعة")}
      </form>
    );
  if (panel === "services" && (!u || u.role === "staff"))
    return (
      <div className="stack serviceIntro">
        <h1>خدمات نور هاوس</h1>
        {params.get("kind") !== "photo" && (
          <section className="block">
            <h2>محامي نور هاوس</h2>
            <p>
              مراجعة العقد ومستندات الملكية للبائع والمشتري. اختار العقار وحدّد
              المطلوب عشان يوصلك عرض سعر.
            </p>
          </section>
        )}
        {params.get("kind") !== "legal" && (
          <section className="block">
            <h2>تصوير العقار</h2>
            <p>
              جلسة تصوير للمالك قبل نشر الإعلان أو بعده. هنحدد التكلفة حسب طلبك،
              ونبدأ بعد موافقتك على السعر.
            </p>
          </section>
        )}
        {!u && (
          <button className="primary" onClick={() => open("login")}>
            سجّل الدخول لطلب خدمة
          </button>
        )}
        <a href="/page/list">استكشف العقارات</a>
      </div>
    );
  if (!u)
    return (
      <div className="stack">
        <p>سجّل الدخول للمتابعة</p>
        {nav("login", "تسجيل الدخول")}
        {nav("security", "تفعيل المصادقة الثنائية")}
        <button
          onClick={() =>
            task(async () => {
              await api("auth/sign-out", {});
              location.assign(s.showcase ? "/showcase/" : "/");
            })
          }
        >
          خروج
        </button>
      </div>
    );
  const allowed: Row = {
    services: root || owner || u.role === "buyer",
    permissions: root,
    company: root,
    edit: owner || root,
    promote: root,
    people: can(u, "identity"),
    queue: can(u, "queue") || can(u, "featured"),
    audit: can(u, "audit"),
    flags: can(u, "flags"),
    content: can(u, "content"),
    sale: can(u, "sale"),
    pay: can(u, "pay"),
    close: staff,
  };
  if (allowed[panel] === false)
    return (
      <Office {...{ s, panel, params, task, open, act, busy }}>
        <p className="safe">الصلاحية المطلوبة غير متاحة لحسابك.</p>
        <a href="/page/home">العودة إلى لوحة التحكم</a>
      </Office>
    );
  const filteredDeals = s.deals.filter(
    (x: Row) =>
      searchKey([x.no, x.title, x.phase].join(" ")).includes(
        searchKey(dealQuery),
      ) &&
      (!record || x.id === record) &&
      (!params.get("status") ||
        (params.get("status") === "closed" ? !!x.closed : !x.closed)) &&
      (!params.get("agent") ||
        (!x.closed && (x.agent || "none") === params.get("agent"))),
  );
  const sellers =
    root && panel === "edit"
      ? s.people
          .filter(
            (x: Row) =>
              x.role === "owner" &&
              x.review === "approved" &&
              !x.suspended &&
              (x.sample || x.docs?.length >= 2),
          )
          .sort((a: Row, b: Row) => a.name.localeCompare(b.name, "ar"))
      : [];
  const pausedListing =
    panel === "edit" && !record && s.content?.intake?.listings === false;
  const properties = s.mine.filter(
    (x: Row) =>
      (!record || record === x.id) &&
      (!params.get("kind") || x.kind === params.get("kind")) &&
      (!params.get("status") || x.draft || x.review === "pending"),
  );
  return (
    <Office {...{ s, panel, params, task, open, act, busy }}>
      {contextUser &&
        ["queue", "deals", "chat", "finance", "services"].includes(panel) && (
          <a
            className="backlink profileReturn"
            data-office-back
            href={
              url("people", {
                id: contextUser.id,
                activity: params.get("activity"),
                part: params.get("part"),
              }) + "#activity"
            }
          >
            العودة إلى ملف {contextUser.name} <ArrowLeft />
          </a>
        )}
      {panel === "profile" &&
        !staff &&
        s.google?.enabled &&
        !u.permissions?.length && (
          <GoogleLink
            google={s.google}
            email={u.email}
            {...{ task, busy, params }}
          />
        )}
      {panel === "services" && <Services {...{ s, params, task, act, busy }} />}
      {root && panel === "company" && (
        <CompanyEditor company={s.company} {...{ task, act, busy }} />
      )}
      {root && panel === "permissions" && (
        <Permissions {...{ s, params, task, act, busy }} />
      )}
      {["edit", "profile", "chat", "content"].includes(panel) &&
        u.uploadQuota && (
          <small className="hint">
            {s.uploadsEnabled === false ? "رفع الملفات متوقف مؤقتًا. " : null}
            متاح رفع {u.uploadQuota.remaining} ملف من {u.uploadQuota.limit} خلال
            آخر ٢٤ ساعة. يتجدد الحد تدريجيًا.
          </small>
        )}
      {can(u, "content") && panel === "content" && (
        <Content {...{ s, task, act, busy, params }} />
      )}
      {pausedListing && (
        <p className="safe">
          استقبال الإعلانات الجديدة متوقف مؤقتًا. تقدر تتابع إعلاناتك الحالية من
          صفحة عقاراتي.
        </p>
      )}
      {!pausedListing &&
        (panel === "profile" ||
          (panel === "edit" &&
            owner &&
            !u.sample &&
            (!u.docs?.length ||
              !["pending", "approved"].includes(u.review)))) && (
          <>
            <h2>التحقق من الهوية</h2>
            {owner ? (
              <p>
                ارفع وجهي البطاقة أولًا، ثم أرفق عقد العقار وتسلسل الملكية مع
                الإعلان. لن يظهر الإعلان حتى تكتمل مراجعة الهوية والملكية.
              </p>
            ) : (
              <p>
                قبل التواصل مع المالك، نحتاج لمراجعة هويتك. بعد الاعتماد يمكنك
                العودة إلى الإعلان لإرسال طلبك.
              </p>
            )}
            {sel && u.role === "buyer" && (
              <button
                type="button"
                onClick={() =>
                  origin?.startsWith("/property/")
                    ? router.history.back()
                    : detail(sel)
                }
              >
                العودة إلى الإعلان
              </button>
            )}
            {u.review === "pending" && (
              <p>استلمنا المستندات وهي قيد المراجعة.</p>
            )}
            <p>
              {names[u.review]} {u.reason}
            </p>
            {!["pending", "approved"].includes(u.review) && (
              <form
                className="stack"
                onSubmit={(e) => {
                  const f = fields(e);
                  const needed = Array.from(f.entries()).filter(
                    ([key, file]) =>
                      key !== "images" && file instanceof File && file.size > 0,
                  ).length;
                  if (needed && s.uploadsEnabled === false)
                    return toast("رفع الملفات متوقف مؤقتًا");
                  if (needed > u.uploadQuota?.remaining)
                    return toast(
                      "عدد الملفات أكبر من الحصة المتاحة. حاول لاحقًا",
                    );

                  task(async () =>
                    act(
                      "profile",
                      {
                        name: f.get("name"),
                        phone: f.get("phone"),
                        capacity: owner ? f.get("capacity") : "مشتري",
                        docs: await upload(f, "id", "document"),
                        consent: true,
                      },
                      "طلبك بانتظار المراجعة",
                      panel === "edit" ? "edit" : "profile",
                    ),
                  );
                }}
              >
                {input("name", "الاسم الرباعي", u.name)}
                {u.verifiedMobile ? (
                  <label>
                    الموبايل المؤكّد
                    <input
                      type="tel"
                      name="phone"
                      readOnly
                      value={u.phone}
                      dir="ltr"
                    />
                  </label>
                ) : (
                  input("phone", "الهاتف المصري", u.phone, "tel")
                )}
                {owner && (
                  <label>
                    الصفة
                    <select name="capacity">
                      <option>مالك</option>
                      <option>ممثل بتوكيل رسمي</option>
                    </select>
                  </label>
                )}
                {fileInput("id", "وجه البطاقة", true)}
                {fileInput("id", "ظهر البطاقة", true)}
                {fileInput("id", "صورة إضافية عند الطلب أو توكيل")}
                <label>
                  <input type="checkbox" required /> أقر بصحة البيانات وبأني لا
                  أمارس وساطة غير مصرح بها وأوافق على الشروط والخصوصية
                </label>
                <button type="button" onClick={() => open("privacy")}>
                  اقرأ الشروط
                </button>
                {submit("إرسال للتحقق")}
              </form>
            )}
          </>
        )}
      {!pausedListing &&
        panel === "edit" &&
        (owner || root) &&
        (root ||
          u.sample ||
          (u.docs?.length > 0 && ["pending", "approved"].includes(u.review))) &&
        (root && !sellers.length ? (
          <div className="block stack">
            <h2>إضافة عقار باسم مالك</h2>
            <p>
              مفيش ملاك معتمدين متاحين حاليًا. لازم صاحب العقار يسجّل كمالك ويرفع
              إثبات الهوية، وبعد الاعتماد هتقدر تضيف الإعلان باسمه.
            </p>
            <a href="/page/people">مراجعة حسابات الملاك</a>
          </div>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              const f = fields(e);
              const ownerId = f.get("ownerId");
              f.delete("ownerId");
              const needed =
                Array.from(f.entries()).filter(
                  ([key, file]) =>
                    key !== "images" && file instanceof File && file.size > 0,
                ).length + (editor.current?.pending() || 0);
              if (needed && s.uploadsEnabled === false)
                return toast("رفع الملفات متوقف مؤقتًا");
              if (needed > u.uploadQuota?.remaining)
                return toast("عدد الملفات أكبر من الحصة المتاحة. حاول لاحقًا");

              task(async () =>
                act(
                  "unit",
                  {
                    id: p?.id,
                    ...(root ? { ownerId } : {}),
                    data: {
                      ...Object.fromEntries(f),
                      price: Number(f.get("price")),
                      size: Number(f.get("size")),
                      rooms: Number(f.get("rooms")),
                    },
                    images: await editor.current!.save(),
                    docs: await upload(f, "docs", "document"),
                    chain: await upload(f, "chain", "document"),
                  },
                  "تم إرسال الإعلان للمراجعة",
                  root ? "queue" : "mine",
                ),
              );
            }}
          >
            <h2>{p ? "تعديل الإعلان" : "إعلان جديد"}</h2>
            {root && (
              <>
                <label>
                  المالك المعتمد
                  <select name="ownerId" required defaultValue="">
                    <option value="" disabled>
                      اختر المالك
                    </option>
                    {sellers.map((seller: Row) => (
                      <option key={seller.id} value={seller.id}>
                        {seller.name} · {seller.phone || seller.email}
                      </option>
                    ))}
                  </select>
                </label>
                <small>
                  هيظهر الإعلان في عقارات المالك ويتربط بحسابه للطلبات
                  والمحادثات والعمولة. النشر بعد المراجعة.
                </small>
              </>
            )}
            {input("title", "عنوان الإعلان", m?.title)}
            <div className="pair">
              <Address p={m} />
              <label>
                النوع
                <select defaultValue={m?.kind} name="kind">
                  {s.content.kinds.map((k: string) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              {input("price", "السعر بالجنيه", m?.price, "number")}
              {input("size", "المساحة بالمتر", m?.size, "number")}
              {input("rooms", "الغرف", m?.rooms, "number")}
            </div>
            <label>
              المواصفات
              <textarea name="description" defaultValue={m?.description} />
            </label>
            <PhotoEditor
              ref={editor}
              key={p?.id || "new"}
              existing={m?.images || []}
              busy={busy}
            />
            {fileInput(
              "docs",
              "عقد الملكية أو التخصيص",
              !m?.docs?.length,
              true,
            )}
            {fileInput(
              "chain",
              "تسلسل الملكية من المالك السابق حتى البائع",
              !m?.chain?.length,
              true,
            )}
            {submit("إرسال للمراجعة")}
          </form>
        ))}
      {panel === "mine" && (
        <>
          {(record || params.get("kind") || params.get("status")) && (
            <a href="/page/mine">كل عقاراتي</a>
          )}
          {!properties.length && <p>لا توجد إعلانات هنا</p>}
          {properties.map((x: Row) => (
            <section className="block ownedUnit" key={x.id}>
              <img src={cardImage((x.draft || x).images[0])} alt="" />
              <h3>{(x.draft || x).title}</h3>
              <b>{money((x.draft || x).price)}</b>
              <p>
                {x.draft ? "تعديل قيد المراجعة" : names[x.review]} · {x.status}{" "}
                · {x.views} مشاهدة
              </p>
              {x.reason && <p>{x.reason}</p>}
              {x.status !== "مباعة" && (
                <div className="tools">
                  {nav("edit", "تعديل", x.id)}
                  <a
                    className="ownerLink"
                    href={url("services", { kind: "photo", unit: x.id })}
                  >
                    طلب تصوير العقار
                  </a>
                  <a
                    className="ownerLink"
                    href={url("services", { kind: "legal", unit: x.id })}
                  >
                    محامي نور هاوس
                  </a>
                  {x.previousStatus && (
                    <small>الحالة مرتبطة بطلب نشط. راجع الموظف لتغييرها.</small>
                  )}
                  <select
                    aria-label="حالة العقار"
                    disabled={!!x.previousStatus}
                    value={x.status}
                    onChange={(e) =>
                      task(() =>
                        act("status", { id: x.id, status: e.target.value }),
                      )
                    }
                  >
                    <option>متاحة</option>
                    <option>تحت التفاوض</option>
                    <option>محجوزة</option>
                  </select>
                  <button
                    className="danger"
                    onClick={() => open("remove", x.id)}
                  >
                    <Trash2 />
                    حذف
                  </button>
                </div>
              )}
            </section>
          ))}
        </>
      )}
      {((panel === "people" && can(u, "identity")) ||
        (panel === "queue" && (can(u, "queue") || can(u, "featured")))) && (
        <Ledger s={s} mode={panel} review={review} params={params} />
      )}
      {panel === "deals" && (
        <>
          <div className="paper findrow">
            <input
              aria-label="البحث في الطلبات"
              type="search"
              placeholder="اسم العقار أو رقم الطلب"
              value={dealQuery}
              onChange={(e) => setDealQuery(e.target.value)}
            />
            <a className="backlink" href="/page/deals">
              كل الطلبات
            </a>
            <select
              aria-label="تصفية الطلبات"
              value={
                params.get("agent")
                  ? "agent:" + params.get("agent")
                  : params.get("status") || ""
              }
              onChange={(e) => {
                const v = e.target.value;
                navigateTo(
                  router.history,
                  "/page/deals" +
                    (!v
                      ? ""
                      : v.startsWith("agent:")
                        ? "?agent=" + encodeURIComponent(v.slice(6))
                        : "?status=" + v),
                );
              }}
            >
              <option value="">جميع الحالات</option>
              <option value="active">مفتوحة</option>
              <option value="closed">مغلقة</option>
              {root && (
                <>
                  <option value="agent:none">بلا مسؤول</option>
                  {s.agents.map((x: Row) => (
                    <option key={x.id} value={"agent:" + x.id}>
                      {x.name} · مفتوحة
                    </option>
                  ))}
                </>
              )}
            </select>
          </div>
          {!filteredDeals.length && (
            <p>
              {dealQuery
                ? "لا توجد طلبات مطابقة. جرّب رقم الطلب أو اسم العقار."
                : "لا توجد طلبات حتى الآن."}
            </p>
          )}
          {filteredDeals.map((x: Row) => (
            <section className="block dealEntry" key={x.id}>
              <small>
                طلب رقم {x.no} · {time(x.at)}
              </small>
              <h3>{x.title}</h3>
              <p>
                {x.phase}
                {!root && staff && x.agent ? " · " + person(x.agent) : ""}
              </p>
              {root && <Participants people={s.people} deal={x} />}
              {!staff && (
                <a
                  className="ownerLink"
                  href={url("services", { kind: "legal", unit: x.unit })}
                >
                  طلب محامي نور هاوس
                </a>
              )}
              {root && !x.closed && (
                <form
                  className="tools"
                  onSubmit={(e) => {
                    const f = fields(e);
                    task(() =>
                      act(
                        "assign",
                        { id: x.id, target: f.get("agent") },
                        "تم تعيين المسؤول",
                      ),
                    );
                  }}
                >
                  <select
                    aria-label="المسؤول عن الطلب"
                    name="agent"
                    defaultValue={x.agent || ""}
                    required
                  >
                    <option value="">اختر موظفًا</option>
                    {s.agents.map((y: Row) => (
                      <option value={y.id} key={y.id}>
                        {y.name}
                      </option>
                    ))}
                  </select>
                  {submit("تعيين")}
                </form>
              )}
              {staff && (
                <p>
                  موافقة المشتري{" "}
                  {x.buyerConsent ? time(x.buyerConsent.at) : "لم تُسجل"} ·
                  موافقة البائع{" "}
                  {x.ownerConsent ? time(x.ownerConsent.at) : "لم تُسجل"}
                </p>
              )}
              {owner &&
                !x.ownerConsent &&
                !x.closed &&
                nav("consent", "مراجعة شروط المحادثة", x.id)}
              {(x.ready || x.closed || root) &&
                nav("chat", x.closed ? "ملخص التعامل" : "فتح المحادثة", x.id)}
            </section>
          ))}
        </>
      )}
      {(panel === "consent" ||
        (panel === "chat" && owner && !d?.ownerConsent)) &&
        owner &&
        d &&
        !d.closed &&
        !d.ownerConsent && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              task(() =>
                act(
                  "consent",
                  { id: d.id, version: d.terms.version, accept: true },
                  "تمت الموافقة",
                  "deals",
                ),
              );
            }}
          >
            <h2>الموافقة قبل المحادثة</h2>
            <p>
              {d.title} · طلب {d.no}
            </p>
            <label className="terms">
              <input type="checkbox" required name="commission" />
              {d.terms?.text || "طلب سابق يحتاج إلى إعادة تقديم"}
            </label>
            {d.terms && submit("موافقة ومتابعة")}
          </form>
        )}
      {panel === "chat" && d && !d.ready && !d.closed && <p>{d.phase}</p>}
      {panel === "chat" && d && (d.ready || staff || d.closed) && (
        <>
          <section className="conversation">
            <div className="chatStage">
              <header className="chatHeading">
                {property && (
                  <a
                    href={"/property/" + encodeURIComponent(property.id)}
                    aria-label="تفاصيل العقار"
                  >
                    <img src={cardImage(property.images[0])} alt="" />
                  </a>
                )}
                <div>
                  <h2>{d.title}</h2>
                  <small>
                    طلب رقم {d.no} · {d.phase}
                  </small>
                </div>
                {!d.closed && d.ready && (
                  <button
                    type="button"
                    aria-label="موعد المعاينة"
                    onClick={() => {
                      const el =
                        document.querySelector<HTMLDetailsElement>(
                          ".appointment",
                        );
                      if (el) {
                        el.open = true;
                        el.scrollIntoView({ block: "nearest" });
                        el.querySelector("input")?.focus();
                      }
                    }}
                  >
                    <CalendarDays /> <span>المعاينة</span>
                  </button>
                )}
              </header>
              {root && <Participants people={s.people} deal={d} />}
              {d.date && (
                <div className="scheduled">
                  <CalendarDays /> {time(d.date)}
                </div>
              )}
              <div className="messagesWindow">
                <div
                  ref={chat}
                  className="thread"
                  role="log"
                  tabIndex={0}
                  aria-label="رسائل الطلب"
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    pinned.current =
                      el.scrollHeight - el.scrollTop - el.clientHeight < 50;
                    if (pinned.current) showBelow(false);
                  }}
                >
                  {!d.messages.length && (
                    <div className="firstMessage">
                      <MessagesSquare />
                      <strong>
                        {d.closed || !d.ready
                          ? "لا توجد رسائل"
                          : "ابدأ المحادثة"}
                      </strong>
                      {!d.closed &&
                        d.ready &&
                        "اسأل عن تفاصيل العقار أو اتفق على موعد للمعاينة."}
                    </div>
                  )}
                  {d.messages.map((x: Row, i: number) => {
                    const mine = x.by === u.id;
                    const at = new Date(x.at);
                    const newDay =
                      !i ||
                      at.toDateString() !==
                        new Date(d.messages[i - 1].at).toDateString();
                    return (
                      <section key={i} className={mine ? "mine" : ""}>
                        {newDay && (
                          <div className="dayStamp">
                            {at.toLocaleDateString("ar-EG", {
                              day: "numeric",
                              month: "long",
                              year: "numeric",
                            })}
                          </div>
                        )}
                        <article className="bubble">
                          {!mine &&
                            (newDay || d.messages[i - 1].by !== x.by) && (
                              <strong>
                                {root ? (
                                  <>
                                    {accountName(x.by)} · {names[x.role]}
                                  </>
                                ) : (
                                  names[x.role]
                                )}
                              </strong>
                            )}
                          {x.attachment && (
                            <a
                              href={fileUrl(x.attachment)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <img
                                src={fileUrl(x.attachment)}
                                alt="عرض الصورة المرفقة"
                                onLoad={() => {
                                  if (pinned.current) bottom();
                                }}
                              />
                            </a>
                          )}
                          <p dir="auto">{x.text}</p>
                          <div className="receipt">
                            <time>
                              {at.toLocaleTimeString("ar-EG", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </time>
                            {mine &&
                              (x.read.length ? (
                                <>
                                  <CheckCheck /> مقروءة
                                </>
                              ) : (
                                <>
                                  <Check /> تم الإرسال
                                </>
                              ))}
                          </div>
                        </article>
                      </section>
                    );
                  })}
                </div>
                {below && (
                  <button className="newBelow" onClick={bottom}>
                    <ChevronDown />
                    آخر الرسائل
                  </button>
                )}
              </div>
              {!d.closed && d.ready && (
                <form
                  className="writeMessage"
                  onSubmit={(e) => {
                    const f = fields(e),
                      form = e.currentTarget;
                    task(async () => {
                      if (
                        await act("message", {
                          id: d.id,
                          text: f.get("text"),
                          attachment: (
                            await upload(f, "attachment", "attachment")
                          )[0],
                        })
                      ) {
                        form.reset();
                        write("");
                        resetAttachment((n) => n + 1);
                      }
                    });
                  }}
                >
                  <ChatAttachment key={attachmentKey} />
                  <textarea
                    aria-label="نص الرسالة"
                    name="text"
                    rows={1}
                    value={draft}
                    maxLength={1500}
                    disabled={busy}
                    onChange={(e) => write(e.target.value)}
                    placeholder="اكتب رسالتك…"
                    required
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        !e.shiftKey &&
                        !e.nativeEvent.isComposing &&
                        matchMedia("(pointer:fine)").matches
                      ) {
                        e.preventDefault();
                        if (draft.trim() && !busy)
                          e.currentTarget.form?.requestSubmit();
                      }
                    }}
                  />
                  <button
                    className="primary"
                    aria-label="إرسال"
                    disabled={!draft.trim() || busy}
                  >
                    <Send />
                    <span>{busy ? "جارٍ الإرسال" : "إرسال"}</span>
                  </button>
                  <small>
                    لخصوصيتك، تجنّب إرسال بيانات التواصل أو العنوان التفصيلي.
                  </small>
                </form>
              )}
            </div>
            {!d.closed && d.ready && (
              <>
                <details className="appointment">
                  <summary>
                    <CalendarDays />
                    اقتراح موعد للمعاينة
                    <ChevronDown />
                  </summary>
                  <form
                    className="tools visitForm"
                    onSubmit={(e) => {
                      const f = fields(e);
                      deal("visit", {
                        date: new Date(String(f.get("date"))).toISOString(),
                      });
                    }}
                  >
                    <label>
                      <CalendarDays /> موعد المعاينة
                      <input type="datetime-local" name="date" required />
                    </label>
                    {submit("اقتراح معاينة")}
                  </form>
                </details>
                {staff && (
                  <div className="tools">
                    {["معاينة مؤكدة", "تفاوض", "محجوزة"].map((phase) => (
                      <button
                        key={phase}
                        onClick={() => deal("phase", { phase })}
                      >
                        {phase}
                      </button>
                    ))}
                    {can(u, "sale") && nav("sale", "تسجيل بيع", d.id)}
                  </div>
                )}
              </>
            )}
            {d.closed && (
              <div className="scheduled">
                انتهى الطلب · المحادثة للقراءة فقط
              </div>
            )}
          </section>
          <div className="chatActions">
            {!d.closed && d.ready && nav("report", "إبلاغ عن مخالفة", d.id)}
            {staff && !d.closed && nav("close", "إغلاق الطلب", d.id)}
            {origin?.split("?")[0] === "/page/deals" ? (
              <a data-office-back className="backlink" href={origin}>
                العودة للطلبات
              </a>
            ) : (
              nav("deals", "العودة للطلبات")
            )}
          </div>
        </>
      )}
      {["sale", "close", "pay", "report", "promote", "remove"].includes(
        panel,
      ) && (
        <form
          className="stack"
          onSubmit={(e) => {
            const f = fields(e);
            task(() =>
              act(
                panel === "remove"
                  ? "status"
                  : panel === "promote"
                    ? "assignRole"
                    : panel,
                {
                  id: record,
                  target: record,
                  status: "حذف",
                  amount: Number(f.get("amount")),
                  side: f.get("side"),
                  receipt:
                    panel === "pay"
                      ? (paymentKey.current ||= crypto.randomUUID())
                      : undefined,
                  text: f.get("text"),
                },
                "تم الحفظ",
                panel === "promote"
                  ? "people"
                  : panel === "remove"
                    ? "mine"
                    : panel === "pay"
                      ? "finance"
                      : "deals",
              ),
            );
          }}
        >
          <h2>
            {
              (
                {
                  sale: "تسجيل البيع وإغلاق الإعلان",
                  close: "إغلاق الطلب دون بيع",
                  pay: "تسجيل تحصيل",
                  report: "تقديم بلاغ",
                  promote: "تعيين موظف لمتابعة الطلبات المسندة إليه",
                  remove: "حذف الإعلان",
                } as Row
              )[panel]
            }
          </h2>
          <p>{d?.title || p?.title || accountName(record)}</p>
          {panel === "report" && input("text", "سبب البلاغ")}
          {panel === "pay" && (
            <label>
              التحصيل من
              <select required name="side" defaultValue="">
                <option disabled value="">
                  اختر الطرف
                </option>
                {d?.commission > d?.paid && (
                  <option value="owner">
                    البائع · باقي {money(d.commission - d.paid)}
                  </option>
                )}
                {d?.buyerCommission > d?.buyerPaid && (
                  <option value="buyer">
                    المشتري · باقي {money(d.buyerCommission - d.buyerPaid)}
                  </option>
                )}
              </select>
            </label>
          )}
          {["sale", "pay"].includes(panel) && (
            <label>
              {panel === "pay"
                ? "المبلغ المحصّل بالجنيه"
                : "قيمة البيع النهائية بالجنيه"}
              <input
                type="number"
                required
                min={panel === "pay" ? 0.01 : 1}
                step={panel === "pay" ? 0.01 : 1}
                name="amount"
              />
            </label>
          )}
          <label>
            <input type="checkbox" required /> أؤكد صحة البيانات وموافقتى على
            الإجراء
          </label>
          {submit("تأكيد")}
        </form>
      )}
      {panel === "finance" && (
        <>
          {root && !record && <ServiceReport rows={s.services || []} />}
          {root && <h3>مبيعات العقارات وعمولاتها</h3>}
          <div className="paper balances">
            {[
              ["قيمة المبيعات", summary.sale],
              ["العمولة المستحقة", summary.fee],
              [staff ? "المحصّل" : "المدفوع", summary.paid],
              ["المتبقي", summary.balance],
            ].map(([k, v]) => (
              <div key={k}>
                {k}
                <b>{money(Number(v))}</b>
              </div>
            ))}
          </div>
          {record && <a href="/page/finance">عرض كل الصفقات</a>}
          {!summary.sale && <p>لا توجد صفقات بيع مسجلة حتى الآن.</p>}
          {s.deals
            .filter((x: Row) => x.sale && (!record || record === x.id))
            .map((x: Row) => (
              <div className="block" key={x.id}>
                <h3>{x.title}</h3>
                <p>
                  طلب رقم {x.no} · البيع {money(x.sale)}
                </p>
                {root && <Participants people={s.people} deal={x} />}
                {x.commission != null && (
                  <CommissionLine
                    side="البائع"
                    amount={x.commission}
                    paid={x.paid}
                    selected={contextUser?.id === x.owner}
                  />
                )}
                {x.buyerCommission != null && (
                  <CommissionLine
                    side="المشتري"
                    amount={x.buyerCommission}
                    paid={x.buyerPaid}
                    selected={contextUser?.id === x.buyer}
                  />
                )}
                {root &&
                  !x.payments?.length &&
                  (x.paid > 0 || x.buyerPaid > 0) && (
                    <small>المدفوع مسجّل كإجمالي دون تفاصيل الدفعات.</small>
                  )}
                {x.payments?.map((r: Row, i: number) => (
                  <small
                    key={i}
                    className={
                      params.get("payment") === r.at ? "chosenPayment" : ""
                    }
                  >
                    تحصيل من {r.side === "buyer" ? "المشتري" : "البائع"} ·{" "}
                    {money(r.amount)} · {time(r.at)}
                    {root && r.by && <> · سجّله {accountName(r.by)}</>}
                  </small>
                ))}
                {can(u, "pay") &&
                  (x.paid < x.commission || x.buyerPaid < x.buyerCommission) &&
                  nav("pay", "تسجيل تحصيل", x.id)}
              </div>
            ))}
        </>
      )}
      {panel === "notes" && (
        <>
          <p>
            {s.showcase
              ? "إشعارات العرض بتظهر هنا بس."
              : s.pushKey
                ? "اشترك لتصلك تنبيهات عامة على هذا الجهاز حتى بعد إغلاق الموقع."
                : "الإشعارات متاحة أثناء فتح الموقع في الخلفية فقط."}
          </p>
          <button
            hidden={!!s.showcase}
            disabled={busy || !!s.showcase}
            onClick={() =>
              task(async () => {
                if (
                  !("Notification" in window) ||
                  !("serviceWorker" in navigator)
                )
                  return toast("الإشعارات غير مدعومة على هذا الجهاز");
                if ((await Notification.requestPermission()) !== "granted")
                  return toast("لم يتم منح الإذن");
                if (!s.pushKey)
                  return toast("تم السماح بالإشعارات أثناء فتح الموقع");
                const manager = (await navigator.serviceWorker.ready)
                  .pushManager;
                if (!manager)
                  return toast("التنبيهات غير مدعومة على هذا الجهاز");
                const sub =
                  (await manager.getSubscription()) ||
                  (await manager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: s.pushKey,
                  }));
                await api("push", sub.toJSON());
                toast("تم تفعيل تنبيهات الحساب على هذا الجهاز");
              })
            }
          >
            تفعيل إشعارات المتصفح
          </button>
          {s.pushKey && (
            <button
              disabled={busy}
              onClick={() =>
                task(async () => {
                  if (!navigator.serviceWorker) return;
                  const sub = await (
                    await navigator.serviceWorker.ready
                  ).pushManager?.getSubscription();
                  if (sub) {
                    await api("push", { ...sub.toJSON(), remove: true });
                    await sub.unsubscribe();
                  }
                  toast("تم إيقاف التنبيهات على هذا الجهاز");
                })
              }
            >
              إلغاء اشتراك الجهاز
            </button>
          )}
          {root && (
            <form
              className="tools"
              onSubmit={(e) => {
                const f = fields(e);
                const form = e.currentTarget;
                const target = f.get("target");
                const broadcastCount =
                  target === "ALL" ? s.people.length : undefined;
                if (
                  !target ||
                  (broadcastCount &&
                    !window.confirm(
                      "تأكيد إرسال الإشعار إلى جميع الحسابات (" +
                        broadcastCount +
                        ")؟",
                    ))
                )
                  return;
                task(async () => {
                  if (
                    await act(
                      "notice",
                      { text: f.get("text"), target, broadcastCount },
                      "تم الإرسال",
                    )
                  )
                    form.reset();
                });
              }}
            >
              <select
                aria-label="مستلم الإشعار"
                name="target"
                required
                defaultValue=""
              >
                <option value="" disabled>
                  اختر المستلم
                </option>
                <option value="ALL">إرسال للجميع ({s.people.length})</option>
                {s.people.map((x: Row) => (
                  <option key={x.id} value={x.id}>
                    {x.name} · {x.email || x.id}
                  </option>
                ))}
              </select>
              <input required name="text" placeholder="إشعار جديد" />
              {submit("إرسال")}
            </form>
          )}
          {!s.notes.length ? (
            "لا توجد إشعارات"
          ) : (
            <button onClick={() => task(() => act("seen", {}, "تم التحديد"))}>
              <Check />
              تحديد الكل كمقروء
            </button>
          )}
          {s.notes.map((x: Row) => (
            <p className="block" key={x.id}>
              {x.text} · {time(x.at)}{" "}
              {x.service && (
                <a
                  className="ownerLink"
                  href={url("services", { id: x.service })}
                >
                  فتح طلب الخدمة
                </a>
              )}
            </p>
          ))}
        </>
      )}
      {panel === "flags" && can(u, "flags") && (
        <>
          {!s.flags.length && "لا توجد بلاغات"}
          {record && <a href="/page/flags">كل البلاغات</a>}
          {s.flags
            .filter((x: Row) => !record || record === x.id)
            .map((x: Row) => (
              <p className="block" key={x.id}>
                طلب {x.deal} · {accountName(x.by)} · {x.text}
                <button
                  onClick={() => task(() => act("resolve", { id: x.id }))}
                >
                  إتمام المراجعة
                </button>
              </p>
            ))}
        </>
      )}
      {panel === "audit" && can(u, "audit") && <AuditLog s={s} />}
    </Office>
  );
}
import "./chat.css";

function CommissionLine({
  side,
  amount,
  paid,
  selected,
}: {
  side: string;
  amount: number;
  paid: number;
  selected: boolean;
}) {
  return (
    <div className={selected ? "feeLine personalShare" : "feeLine"}>
      <strong>{side}</strong>
      <span>
        المستحق <bdi>{money(amount)}</bdi>
      </span>
      <span>
        المدفوع <bdi>{money(paid)}</bdi>
      </span>
      <span>
        المتبقي <bdi>{money(amount - paid)}</bdi>
      </span>
    </div>
  );
}
