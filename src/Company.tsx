import {
  Phone,
  Mail,
  MapPin,
  Clock3,
  ArrowUpLeft,
  MessageCircle,
} from "lucide-react";
import { useState } from "react";
type Info = Record<string, string>;
const accounts: [string, string][] = [
  ["facebook", "فيسبوك"],
  ["instagram", "إنستجرام"],
  ["linkedin", "لينكدإن"],
  ["tiktok", "تيك توك"],
];
export const hasContact = (company?: Info) =>
  !!company && Object.keys(company).some((k) => k !== "revision" && company[k]);
export function CompanyDetails({
  company,
  full = false,
}: {
  company?: Info;
  full?: boolean;
}) {
  if (!company || !hasContact(company))
    return full ? (
      <div className="stack">
        <h1>تواصل معنا</h1>
        <p>بيانات التواصل غير متاحة حاليًا.</p>
        <a href="/">العودة للرئيسية</a>
      </div>
    ) : null;
  const Title = full ? "h1" : "h2";
  return (
    <section
      className={"companyDetails" + (full ? " full" : "")}
      aria-label="تواصل معنا"
    >
      <div>
        <Title>{company.name || "تواصل مع نور هاوس"}</Title>
        {company.address && (
          <p>
            <MapPin />
            {company.address}
          </p>
        )}
        {company.hours && (
          <p>
            <Clock3 />
            {company.hours}
          </p>
        )}
        {company.location?.startsWith("https://") && (
          <a href={company.location} target="_blank" rel="noopener noreferrer">
            عرض على الخريطة <ArrowUpLeft />
          </a>
        )}
      </div>
      <div className="reachLinks">
        {company.phone && (
          <a href={"tel:" + company.phone}>
            <Phone />
            <bdi dir="ltr">{company.phone}</bdi>
          </a>
        )}
        {company.whatsapp && (
          <a
            href={
              "https://wa.me/" +
              company.whatsapp.replace(/^\+/, "").replace(/^0/, "20")
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle />
            واتساب
          </a>
        )}
        {company.email && (
          <a href={"mailto:" + company.email}>
            <Mail />
            <bdi dir="ltr">{company.email}</bdi>
          </a>
        )}
        <div>
          {accounts.map(
            ([k, label]) =>
              company[k]?.startsWith("https://") && (
                <a
                  href={company[k]}
                  key={k}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {label}
                  <ArrowUpLeft />
                </a>
              ),
          )}
        </div>
      </div>
    </section>
  );
}
export function CompanyEditor({ company, task, act, busy }: any) {
  const [original, setOriginal] = useState(company);
  const [draft, setDraft] = useState(company);
  function field(
    k: string,
    label: string,
    type = "text",
    max = 350,
    placeholder = "",
  ) {
    return (
      <label key={k}>
        {label}
        <input
          type={type}
          name={k}
          maxLength={max}
          dir={type === "text" ? "auto" : "ltr"}
          placeholder={placeholder}
          defaultValue={original[k] || ""}
        />
      </label>
    );
  }
  return (
    <form
      className="stack companyEditor"
      onChange={(e) =>
        setDraft(Object.fromEntries(new FormData(e.currentTarget)))
      }
      onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        task(async () => {
          await act(
            "company",
            { data, revision: original.revision },
            "تم حفظ بيانات الشركة",
          );
          setOriginal({ ...data, revision: original.revision + 1 });
        });
      }}
    >
      <div className="block stack">
        <h2>بيانات التواصل</h2>
        <p>
          البيانات المحفوظة بتظهر للزوار في الرئيسية وصفحة التواصل. امسح أي حقل
          لإخفائه.
        </p>
        <div className="pair">
          {field("name", "اسم الشركة", "text", 90)}
          {field("email", "البريد الرسمي", "email", 190)}
          {field("phone", "رقم التليفون", "tel", 13, "02XXXXXXXX")}
          {field("whatsapp", "واتساب", "tel", 13, "01XXXXXXXXX")}
          {field("address", "عنوان المقر", "text", 240)}
          {field("hours", "مواعيد العمل", "text", 100)}
        </div>
        {field(
          "location",
          "رابط خرائط جوجل",
          "url",
          350,
          "https://maps.app.goo.gl/…",
        )}
      </div>
      <div className="block stack">
        <h2>الحسابات الرسمية</h2>
        <div className="pair">
          {accounts.map(([k, label]) =>
            field(k, label, "url", 350, "https://www." + k + ".com/…"),
          )}
        </div>
      </div>
      <div className="block stack">
        <h2>معاينة للزوار</h2>
        {hasContact(draft) ? (
          <CompanyDetails company={draft} full />
        ) : (
          <p>قسم التواصل مخفي حاليًا.</p>
        )}
      </div>
      {company.revision !== original.revision && (
        <p role="status">فيه تعديل أحدث. حدّث الصفحة قبل حفظ أي تغييرات.</p>
      )}
      <div className="tools">
        <button
          className="primary"
          disabled={busy || company.revision !== original.revision}
        >
          حفظ بيانات الشركة
        </button>
        {hasContact(company) && (
          <a href="/page/contact">
            صفحة التواصل <ArrowUpLeft />
          </a>
        )}
      </div>
    </form>
  );
}
