import { useState } from "react";
import { api } from "./shared";

type Action = { busy: boolean; task: (fn: () => Promise<void>) => void };
type GoogleInfo = {
  linked: boolean;
  hasPassword: boolean;
  mfa: boolean;
  setup?: { name: string; email: string };
};

function message(code: string | null) {
  switch (code) {
    case "account_not_linked":
      return "الإيميل ده له حساب بالفعل. ادخل بكلمة المرور، وبعدها اختار ربط Google من «الملف والهوية».";
    case "access_denied":
      return "ألغيت الدخول بحساب Google. تقدر تحاول تاني.";
    case "google_requires_mfa":
      return "حسابك محمي بالتحقق بخطوتين. ادخل بكلمة المرور ثم رمز المصادقة.";
    case "email_does_not_match":
      return "اختار حساب Google بنفس البريد المسجّل في نور هاوس.";
    case "google_email":
      return "اختر حساب Google ببريد مؤكّد.";
    default:
      return "تعذّر إكمال الاتصال بـ Google. حاول مرة أخرى أو ادخل بكلمة المرور.";
  }
}
async function redirect(path: string, body: Record<string, unknown>) {
  const { url } = await api(path, body);
  const destination = new URL(url);
  if (destination.origin !== "https://accounts.google.com")
    throw Error("رابط تسجيل الدخول غير صالح.");
  window.location.assign(destination.href);
}
function G() {
  return <img width="40" height="40" src="/google-signin.svg" alt="" />;
}
export function GoogleButton({
  unit,
  busy,
  task,
  params,
}: Action & { unit: string; params: URLSearchParams }) {
  return (
    <div className="googleEntry">
      {params.get("google") === "error" && (
        <p className="hint" role="alert">
          {message(params.get("error"))}
        </p>
      )}
      <button
        className="googleButton"
        type="button"
        disabled={busy}
        onClick={() =>
          task(() => redirect("google/start", unit ? { unit } : {}))
        }
      >
        <G />
        المتابعة باستخدام Google
      </button>
      <div className="authOr">أو</div>
    </div>
  );
}
export function GoogleEnrollment({
  google,
  task,
  busy,
  unit,
}: Action & { google: GoogleInfo; unit: string }) {
  const identity = google.setup!;
  return (
    <div className="stack authCard googleEnrollment">
      <h1>أكمل بيانات حسابك</h1>
      <div className="googleIdentity">
        <G />
        <bdi dir="ltr">{identity.email}</bdi>
      </div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          task(async () => {
            const body = Object.fromEntries(form);
            await api("google/complete", body);
            location.replace(
              unit && body.signupKind === "buyer"
                ? "/property/" + encodeURIComponent(unit)
                : "/page/home",
            );
          });
        }}
      >
        <label>
          الاسم
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            defaultValue={identity.name}
          />
        </label>
        <label>
          رقم الموبايل المصري
          <input
            type="tel"
            required
            name="pendingPhone"
            autoComplete="tel"
            dir="ltr"
            placeholder="01XXXXXXXXX"
            maxLength={32}
          />
        </label>
        <label>
          نوع الحساب
          <select name="signupKind" required defaultValue={unit ? "buyer" : ""}>
            <option disabled value="">
              اختار نوع الحساب
            </option>
            <option value="owner">مالك</option>
            <option value="buyer">مشتري</option>
          </select>
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "لحظات…" : "إنشاء الحساب والمتابعة"}
        </button>
      </form>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          task(async () => {
            await api("auth/sign-out", {});
            location.replace(
              "/page/login" + (unit ? "?unit=" + encodeURIComponent(unit) : ""),
            );
          })
        }
      >
        استخدام حساب آخر
      </button>
    </div>
  );
}
export function GoogleLink({
  google,
  task,
  busy,
  params,
  email,
}: Action & { google: GoogleInfo; params: URLSearchParams; email: string }) {
  const error = params.get("google") === "error";
  const [show, setShow] = useState(error);
  if (google.mfa) return null;
  return (
    <section className="block stack googleLink">
      <h2>الدخول باستخدام Google</h2>
      {google.linked ? (
        <>
          <div className="googleIdentity">
            <G />
            <span>
              مرتبط بحساب <bdi dir="ltr">{email}</bdi>
            </span>
          </div>
          {!google.hasPassword && (
            <a href="/page/security">
              إضافة كلمة مرور للدخول بالموبايل أو الإيميل
            </a>
          )}
        </>
      ) : (
        <>
          {error && (
            <p className="hint" role="alert">
              {message(params.get("error"))}
            </p>
          )}
          {show ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const password = new FormData(e.currentTarget).get("password");
                task(() => redirect("google/link", { password }));
              }}
            >
              <p>
                أدخل كلمة المرور الحالية، ثم اختر حساب Google المرتبط بالبريد{" "}
                <bdi dir="ltr">{email}</bdi>.
              </p>
              <label>
                كلمة مرور نور هاوس
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                  dir="ltr"
                />
              </label>
              <button className="googleButton" disabled={busy}>
                <G />
                المتابعة باستخدام Google
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setShow(false)}
              >
                إلغاء
              </button>
            </form>
          ) : (
            <button
              type="button"
              className="googleButton"
              onClick={() => setShow(true)}
            >
              <G />
              ربط حساب Google
            </button>
          )}
        </>
      )}
    </section>
  );
}
export function GooglePassword({
  busy,
  task,
  done,
}: Action & { done: () => Promise<void> }) {
  return (
    <form
      className="stack authCard googleEnrollment"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        task(async () => {
          if (form.get("password") !== form.get("confirm"))
            throw Error("كلمتا المرور غير متطابقتين");
          await api("google/password", { password: form.get("password") });
          await done();
        });
      }}
    >
      <h1>إضافة كلمة مرور</h1>
      <p>
        تسمح لك بالدخول بالموبايل أو الإيميل، وتحتاجها قبل تفعيل التحقق بخطوتين.
      </p>
      <label>
        كلمة مرور جديدة · ١٠ أحرف على الأقل
        <input
          autoComplete="new-password"
          required
          type="password"
          dir="ltr"
          name="password"
          minLength={10}
          maxLength={128}
        />
      </label>
      <label>
        تأكيد كلمة المرور
        <input
          autoComplete="new-password"
          required
          type="password"
          dir="ltr"
          name="confirm"
          minLength={10}
          maxLength={128}
        />
      </label>
      <button disabled={busy} className="primary">
        حفظ كلمة المرور
      </button>
    </form>
  );
}
