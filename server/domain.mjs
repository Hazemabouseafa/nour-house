import { saveCompany } from "./company.mjs";
import { can, choices, effective } from "../src/permissions.js";
import { photoLimit, kinds } from "../src/catalog.js";
import egypt from "../src/egypt.json" with { type: "json" };
export const ready = (s, d) =>
  !!(
    d.agent &&
    d.terms?.version &&
    d.buyerConsent?.version === d.terms.version &&
    d.buyerConsent.user === d.buyer &&
    d.ownerConsent?.version === d.terms.version &&
    d.ownerConsent.user === d.owner &&
    s.people.some((x) => x.id === d.agent && staff(x)) &&
    [d.owner, d.buyer].every((id) =>
      s.people.some(
        (x) => x.id === id && x.review === "approved" && !x.suspended,
      ),
    )
  );
const completion = (u) =>
  u?.sample
    ? 100
    : Math.round(
        (100 *
          [
            u?.name?.trim().split(/\s+/).length >= 4,
            u?.email,
            u?.phone,
            u?.capacity,
            u?.docs?.length >= 2,
            u?.review === "approved",
          ].filter(Boolean).length) /
          6,
      );
import { defaults, publishedContent, saveContent } from "./cms.mjs";
import { z } from "zod";
import { randomUUID as id } from "node:crypto";

export const fee = {
  version: "split-v1",
  text: "أوافق على أن تحصّل نور هاوس عند إتمام البيع عمولة إجمالية ١٪ من سعر البيع النهائي، يتحمل البائع ٠٫٥٪ والمشتري ٠٫٥٪.",
};
const now = () => new Date().toISOString();
export function check(ok, msg = "غير مصرح بهذا الإجراء") {
  if (!ok) throw Error(msg);
}
const label = z.string().trim().min(2).max(80),
  price = z.number().positive().max(1e11);
export const blocked = (s) =>
  /(?:[0-9٠-٩۰-۹][^0-9٠-٩۰-۹]*){7}|@|https?|www|[:/]|\.[a-z]{2}|واتس|تليجرام|شارع|عمارة|مبنى|العنوان|فيسبوك/i.test(
    s.normalize("NFKC"),
  );
const listing = z.object({
  title: label,
  gov: label,
  region: label,
  city: label,
  kind: label,
  price: price.int(),
  size: z.number().positive().max(1e7),
  rooms: z.number().int().min(0).max(200),
  description: z.string().trim().max(1200),
});
export const initial = (owner, seed = []) => ({
  people: [],
  units: owner
    ? seed.map((p) => ({
        ...p,
        owner,
        review: "approved",
        docs: [],
        verified: true,
      }))
    : [],
  deals: [],
  audit: [],
  flags: [],
  notes: [],
  files: [],
});
export const staff = (u) =>
  ["admin", "staff"].includes(u?.role) && !u.suspended;
const admin = (u) => u?.role === "admin" && !u.suspended;
export const parties = (d, u) =>
  u && [d.owner, d.buyer, d.agent].includes(u.id);
const visible = (p) => p?.review === "approved" && p.status !== "مباعة";
export function quota(s, u, now = Date.now()) {
  const recent = s.files.filter(
    (f) => f.by === u.id && Date.parse(f.at) > now - 86400000,
  );
  return { remaining: Math.max(0, 100 - recent.length), limit: 100 };
}
export function expired(s, u, now = Date.now()) {
  const candidates = s.files.filter(
    (f) => f.temporary && f.by === u.id && Date.parse(f.at) <= now - 86400000,
  );
  if (!candidates.length) return [];
  const { files, ...state } = s;
  const references = JSON.stringify(state);
  return candidates.filter((f) => !references.includes(f.id)).map((f) => f.id);
}
export function project(s, u) {
  const employees = staff(u),
    root = admin(u);
  const units = s.units
    .filter(
      (p) =>
        visible(p) &&
        s.people.some(
          (x) => x.id === p.owner && x.review === "approved" && !x.suspended,
        ),
    )
    .map(
      ({
        docs,
        chain,
        owner,
        review,
        reason,
        draft,
        previousStatus,
        ...p
      }) => ({
        ...p,
        sellerCompletion: completion(s.people.find((x) => x.id === owner)),
        identity: s.people.some(
          (x) => x.id === owner && x.review === "approved",
        ),
      }),
    );
  return {
    fee,
    services:
      u && !u.suspended
        ? (s.services || [])
            .filter((x) => root || x.user === u.id)
            .map((x) =>
              root
                ? x
                : {
                    ...x,
                    payments: (x.payments || []).map(({ amount, at }) => ({
                      amount,
                      at,
                    })),
                  },
            )
        : [],
    content: publishedContent(s.content),
    company: s.company || { revision: 0 },
    units,
    me: u
      ? { ...u, uploadQuota: quota(s, u), completion: completion(u) }
      : null,
    mine: u
      ? s.units.filter((p) => p.owner === u.id && p.review !== "deleted")
      : [],
    people: can(u, "identity")
      ? s.people
          .filter((x) => root || ["buyer", "owner"].includes(x.role))
          .map(
            ({
              saved,
              seen,
              consent,
              permissions,
              permissionRevision,
              ...profile
            }) =>
              root
                ? {
                    ...profile,
                    consent,
                    completion: completion(profile),
                    permissions,
                    permissionRevision,
                  }
                : profile,
          )
      : [],
    archivedListings: root
      ? s.units
          .filter((p) => p.review === "deleted")
          .map(
            ({
              id,
              title,
              price,
              region,
              owner,
              review,
              kind,
              rooms,
              size,
              description,
              images,
            }) => ({
              id,
              title,
              price,
              region,
              owner,
              review,
              kind,
              rooms,
              size,
              description,
              images,
            }),
          )
      : [],
    queue: can(u, "queue")
      ? s.units.filter(
          (p) => p.review !== "deleted" && (root || p.owner !== u.id),
        )
      : can(u, "featured")
        ? units
        : [],
    agents: employees
      ? s.people.filter(staff).map(({ id, name }) => ({ id, name }))
      : [],
    audit: can(u, "audit") ? s.audit.slice(-150).reverse() : [],
    flags: can(u, "flags") ? s.flags : [],
    notes: u
      ? s.notes
          .filter((n) => n.to === u.id)
          .slice(-50)
          .reverse()
      : [],
    deals: u
      ? s.deals
          .filter((d) => root || parties(d, u))
          .map((d) => ({
            ...d,
            ...(u.id === d.buyer
              ? { commission: undefined, paid: undefined }
              : u.id === d.owner
                ? { buyerCommission: undefined, buyerPaid: undefined }
                : {}),
            payments: (d.payments || [])
              .filter(
                (r) =>
                  employees ||
                  (r.side === "buyer" ? d.buyer : d.owner) === u.id,
              )
              .map(({ receipt, by, ...r }) => (employees ? { ...r, by } : r)),
            ready: ready(s, d),
            messages:
              !root && (!ready(s, d) || (d.closed && !employees))
                ? []
                : d.messages,
          }))
      : [],
  };
}
function syncAvailability(s, unit) {
  if (!unit || unit.status === "مباعة") return;
  const phases = s.deals
    .filter((x) => x.unit === unit.id && !x.closed)
    .map((x) => x.phase);
  const next = phases.includes("محجوزة")
    ? "محجوزة"
    : phases.some((phase) => ["تفاوض", "معاينة مؤكدة"].includes(phase))
      ? "تحت التفاوض"
      : null;
  if (next) {
    unit.previousStatus ??= unit.status;
    unit.status = next;
  } else if (unit.previousStatus) {
    unit.status = unit.previousStatus;
    delete unit.previousStatus;
  }
}
export function apply(s, u, a) {
  const p = s.units.find((x) => x.id === a.id),
    d = s.deals.find((x) => x.id === a.id),
    person = s.people.find((x) => x.id === a.target);
  const notify = (to, text) => s.notes.push({ to, text, at: now(), id: id() });
  const file = (x, kind) => {
    check(
      s.files.some((f) => f.id === x && f.by === u.id && f.kind === kind),
      "الملف غير متاح",
    );
    s.files.find((f) => f.id === x).temporary = false;
    return x;
  };
  const audit = () =>
    s.audit.push({
      at: now(),
      by: u.name,
      user: u.id,
      action: a.action,
      ref: a.id || a.target || "",
    });
  if (a.action === "view") {
    check(visible(p));
    p.views++;
    return;
  }
  check(u && !u.suspended, "سجّل الدخول أولًا");
  if (
    [
      "requestService",
      "collectService",
      "quoteService",
      "acceptService",
      "declineService",
      "startService",
      "completeService",
      "rejectService",
    ].includes(a.action)
  )
    return serviceAction(s, u, a);
  if (a.action === "save") {
    check(visible(p));
    u.saved = u.saved.includes(p.id)
      ? u.saved.filter((x) => x !== p.id)
      : [...u.saved, p.id];
    return;
  }
  if (a.action === "seen") {
    u.seen = now();
    return;
  }
  if (a.action === "company") {
    check(admin(u));
    saveCompany(s, a);
  } else if (a.action === "content") {
    check(can(u, "content"));
    saveContent(s, a, u);
  } else if (a.action === "profile") {
    check(
      !staff(u) &&
        u.review !== "approved" &&
        a.consent === true &&
        label.parse(a.name).split(/\s+/).length >= 4 &&
        (!u.verifiedMobile || a.phone === u.phone) &&
        /^01[0125]\d{8}$/.test(a.phone),
      "راجع الاسم الرباعي والهاتف والإقرار",
    );
    const docs = z
      .array(z.string())
      .min(2)
      .max(4)
      .parse(a.docs)
      .map((x) => file(x, "document"));
    check(new Set(docs).size >= 2, "ارفع وجهي البطاقة");
    Object.assign(u, {
      name: a.name,
      phone: a.phone,
      capacity: label.parse(a.capacity),
      docs,
      consent: now(),
      review: "pending",
      reason: "",
    });
  } else if (a.action === "unit") {
    check(
      a.id || s.content?.intake?.listings !== false,
      "استقبال الإعلانات الجديدة متوقف مؤقتًا",
    );
    const delegated = admin(u);
    const seller = delegated ? s.people.find((x) => x.id === a.ownerId) : u;
    if (delegated) {
      check(
        !a.id &&
          seller?.role === "owner" &&
          !seller.suspended &&
          seller.review === "approved",
        "اختر مالكًا معتمدًا ونشطًا",
      );
    } else {
      check(
        !a.ownerId &&
          u.role === "owner" &&
          (!a.id ||
            (p?.owner === u.id &&
              p.review !== "deleted" &&
              p.status !== "مباعة")),
      );
    }
    check(
      seller.sample ||
        (seller.docs?.length >= 2 &&
          ["pending", "approved"].includes(seller.review)),
      "أرسل وجهي البطاقة أولًا",
    );
    const data = listing.parse(a.data);
    check(
      egypt[data.gov]?.[data.city]?.includes?.(data.region),
      "اختر المحافظة والمركز والمنطقة من الدليل",
    );
    check((s.content || defaults).kinds.includes(data.kind));
    check(
      !blocked(
        [data.title, data.description, data.gov, data.city, data.region].join(
          " ",
        ),
      ),
      "احذف وسائل التواصل والعنوان التفصيلي",
    );
    const previous = p?.draft || p;
    const images = a.images === undefined ? previous?.images : a.images;
    check(
      Array.isArray(images) &&
        images.length >= 1 &&
        images.length <= photoLimit,
      "اختر من صورة واحدة إلى ٥ صور للعقار",
    );
    data.images = z
      .array(z.string())
      .parse(images)
      .map((x) =>
        previous?.images?.includes(x) ? x : "/api/photo/" + file(x, "photo"),
      );
    check(new Set(data.images).size === data.images.length, "صور العقار مكررة");
    data.docs = a.docs?.length
      ? z
          .array(z.string())
          .max(5)
          .parse(a.docs)
          .map((x) => file(x, "document"))
      : previous?.docs;
    data.chain = a.chain?.length
      ? z
          .array(z.string())
          .max(10)
          .parse(a.chain)
          .map((x) => file(x, "document"))
      : previous?.chain;
    check(
      data.images?.length && data.docs?.length && data.chain?.length,
      "أرفق صور الإعلان والعقد وتسلسل الملكية",
    );
    check(
      !data.chain.some(
        (x) => data.docs.includes(x) || seller.docs?.includes(x),
      ) && !data.docs.some((x) => seller.docs?.includes(x)),
      "أرفق مستندات مستقلة",
    );
    if (p && visible(p)) {
      p.draft = data;
      p.reason = "";
    } else if (p) Object.assign(p, data, { review: "pending", reason: "" });
    else {
      const listingId = id();
      s.units.unshift({
        ...data,
        id: listingId,
        owner: seller.id,
        review: "pending",
        status: "متاحة",
        views: 0,
      });
      s.audit.push({
        at: now(),
        by: u.name,
        user: u.id,
        action: delegated ? "unitByAdmin" : "unit",
        ref: listingId,
      });
      if (delegated)
        notify(
          seller.id,
          "أضافت الإدارة إعلانًا باسمك للمراجعة · " + data.title,
        );
      for (const manager of s.people.filter(admin))
        notify(manager.id, "إعلان تحت المراجعة · " + data.title);
      return;
    }
  } else if (a.action === "status") {
    check(p?.owner === u.id && p.status !== "مباعة");
    if (a.status === "حذف") {
      check(
        !s.deals.some((x) => x.unit === p.id && !x.closed),
        "هناك تعامل مفتوح",
      );
      p.review = "deleted";
    } else {
      check(!p.previousStatus, "راجع حالة الطلبات المفتوحة مع الموظف أولًا");
      p.status = z.enum(["متاحة", "تحت التفاوض", "محجوزة"]).parse(a.status);
    }
  } else if (a.action === "identity" || a.action === "review") {
    check(can(u, a.action === "identity" ? "identity" : "queue"));
    const x = a.action === "identity" ? person : p;
    check(
      x &&
        (a.action !== "identity" ||
          (!x.sample && ["owner", "buyer"].includes(x.role))) &&
        x.id !== u.id &&
        x.owner !== u.id &&
        x.review !== "deleted" &&
        x.status !== "مباعة",
    );
    const verdict = z
      .enum(["approved", "rejected", "more", "paused"])
      .parse(a.verdict);
    const reason = verdict === "approved" ? "" : label.parse(a.reason);
    if (verdict === "approved") {
      if (a.action === "review") {
        check(
          s.people.some(
            (y) => y.id === p.owner && y.review === "approved" && !y.suspended,
          ),
          "اعتمد هوية المالك أولًا",
        );
        const candidate = p.draft || p;
        check(
          (candidate.docs?.length && candidate.chain?.length) ||
            (!p.draft && p.id.startsWith("NH-") && p.verified),
          "العقد وتسلسل الملكية مطلوبان",
        );
        Object.assign(p, p.draft || {}, { verified: true });
        delete p.draft;
      } else
        check(
          ["owner", "buyer"].includes(x.role) &&
            x.docs?.length >= 2 &&
            a.confirmed === true,
          "أكّد مطابقة الهوية وبيانات الحساب",
        );
    }
    if (
      a.action === "review" &&
      verdict === "approved" &&
      x.review !== "approved"
    )
      for (const account of s.people.filter((v) => v.role === "buyer"))
        notify(account.id, "إعلان جديد · " + x.region + " · " + x.title);
    if (!x.draft && a.action === "review" && verdict !== "approved")
      x.featured = false;
    if (!x.draft || verdict === "approved") x.review = verdict;
    else delete x.draft;
    x.reason = reason;
    notify(
      x.owner || x.id,
      (x.title || "طلب الهوية") + " · " + (reason || "تم الاعتماد"),
    );
  } else if (a.action === "featured") {
    check(can(u, "featured") && visible(p) && p.owner !== u.id);
    p.featured = !p.featured;
  } else if (a.action === "permissions") {
    check(
      admin(u) &&
        person &&
        person.id !== u.id &&
        ["staff", "buyer", "owner"].includes(person.role),
    );
    check(
      a.revision === (person.permissionRevision ?? 0),
      "الصلاحيات اتغيّرت. افتح الحساب من جديد",
    );
    const requested = z
      .array(z.string())
      .max(choices(person).length)
      .parse(a.permissions);
    check(
      requested.every((k) => choices(person).includes(k)) &&
        new Set(requested).size === requested.length,
    );
    check(!person.suspended || !requested.length, "الحساب موقوف");
    const before = [...effective(person)];
    person.permissions = requested;
    person.permissionRevision = a.revision + 1;
    s.audit.push({
      at: now(),
      by: u.name,
      user: u.id,
      action: "permissions",
      ref: person.id,
      before,
      permissions: requested,
    });
    notify(person.id, "تم تحديث صلاحيات حسابك");
    return;
  } else if (a.action === "access") {
    check(
      admin(u) &&
        person &&
        person.id !== u.id &&
        person.role !== "admin" &&
        !person.sample,
      "لا يمكن إيقاف حساب التجربة الأساسي",
    );
    person.suspended = !person.suspended;
  } else if (a.action === "assignRole") {
    check(
      admin(u) &&
        person &&
        !person.sample &&
        person.role === "buyer" &&
        !person.docs?.length &&
        !s.deals.some((t) => t.buyer === person.id),
    );
    check(
      !s.services?.some((r) => r.user === person.id),
      "للحساب سجل خدمات. استخدم تفويض الصلاحيات للحفاظ على طلباته ومدفوعاته",
    );
    person.role = "staff";
    person.permissions ??= [];
    person.permissionRevision = (person.permissionRevision ?? 0) + 1;
  } else if (a.action === "request") {
    check(
      s.content?.intake?.requests !== false,
      "استقبال طلبات التواصل متوقف مؤقتًا",
    );
    check(
      visible(p) &&
        s.people.some(
          (v) => v.id === p.owner && v.review === "approved" && !v.suspended,
        ) &&
        u.role === "buyer" &&
        p.owner !== u.id &&
        u.review === "approved",
      "يجب اعتماد هوية المشتري أولًا",
    );
    check(
      !s.deals.some((t) => t.unit === p.id && t.buyer === u.id && !t.closed),
      "لديك طلب مفتوح لهذا العقار",
    );
    check(
      a.accept === true && a.version === fee.version,
      "وافق على شروط العمولة قبل إرسال الطلب",
    );
    s.deals.unshift({
      terms: fee,
      buyerConsent: { at: now(), user: u.id, version: fee.version },
      id: id(),
      no: 1001 + s.deals.length,
      title: p.title,
      unit: p.id,
      owner: p.owner,
      buyer: u.id,
      phase: "بانتظار المراجعة",
      messages: [],
      at: now(),
    });
    notify(p.owner, "طلب تواصل جديد · " + p.title);
  } else if (a.action === "notice") {
    check(admin(u));
    const recipients =
      a.target === "ALL" && a.broadcastCount === s.people.length
        ? s.people
        : person
          ? [person]
          : [];
    check(
      recipients.length > 0,
      "اختر مستلمًا أو راجع عدد المستلمين قبل الإرسال العام",
    );
    const message = label.parse(a.text);
    recipients.forEach((x) => notify(x.id, message));
  } else if (a.action === "resolve") {
    check(can(u, "flags"));
    s.flags = s.flags.filter((f) => f.id !== a.id);
  } else {
    check(d && (admin(u) || parties(d, u)));
    const unit = s.units.find((x) => x.id === d.unit),
      manager = admin(u) || d.agent === u.id;
    if (a.action === "pay") {
      check(
        manager && can(u, "pay") && d.sale && d.closed,
        "التحصيل يتطلب صفقة مكتملة",
      );
      const existing =
        a.receipt && d.payments?.find((r) => r.receipt === a.receipt);
      if (existing) {
        check(
          existing.side === a.side &&
            existing.amount === a.amount &&
            existing.by === u.id,
          "تم استخدام رقم العملية",
        );
        return;
      }
      const buyer = z.enum(["buyer", "owner"]).parse(a.side) === "buyer",
        field = buyer ? "buyerPaid" : "paid",
        due = buyer ? d.buyerCommission : d.commission;
      check(
        manager &&
          due &&
          price.parse(a.amount) <= Math.round((due - d[field]) * 100) / 100 &&
          Math.round(a.amount * 100) / 100 === a.amount,
        "راجع المبلغ المتبقي",
      );
      (d.payments ??= []).push({
        receipt: a.receipt ? z.string().uuid().parse(a.receipt) : id(),
        by: u.id,
        side: a.side,
        amount: a.amount,
        at: now(),
      });
      d[field] = Math.round((d[field] + a.amount) * 100) / 100;
      notify(
        buyer ? d.buyer : d.owner,
        "تم تسجيل تحصيل بقيمة " + a.amount + " ج.م",
      );
      audit();
      return;
    }
    check(!d.closed);
    if (a.action === "close") {
      check(manager);
      d.closed = now();
      d.phase = "مغلق";
      syncAvailability(s, unit);
      audit();
      return;
    }
    check(
      visible(unit) &&
        [d.owner, d.buyer].every((v) =>
          s.people.some(
            (x) => x.id === v && x.review === "approved" && !x.suspended,
          ),
        ),
      "راجع حالة العقار واعتماد الطرفين",
    );
    if (a.action === "consent") {
      check(
        u.id === d.owner &&
          a.accept === true &&
          a.version === d.terms?.version &&
          d.buyerConsent &&
          !d.ownerConsent,
        "راجع شروط العمولة",
      );
      d.ownerConsent = { at: now(), user: u.id, version: a.version };
      d.phase = d.agent ? "محادثة مفتوحة" : "بانتظار تعيين الموظف";
    } else if (a.action === "assign") {
      check(admin(u) && staff(person));
      if (!d.agent)
        d.phase = d.ownerConsent ? "محادثة مفتوحة" : "بانتظار موافقة البائع";
      d.agent = person.id;
    } else {
      check(ready(s, d), "يلزم تعيين موظف وموافقة الطرفين قبل المحادثة");
      if (a.action === "read") {
        for (let m of d.messages)
          if (m.by !== u.id && !m.read.includes(u.id)) m.read.push(u.id);
        return;
      } else if (a.action === "message") {
        const text = z.string().trim().min(1).max(1500).parse(a.text);
        if (blocked(text)) {
          s.flags.unshift({ id: id(), deal: d.no, by: u.id, text, at: now() });
          audit();
          return "تم حجب الرسالة لوجود بيانات تواصل أو عنوان تفصيلي";
        }
        d.messages.push({
          text,
          by: u.id,
          role: u.role,
          at: now(),
          read: [],
          attachment: a.attachment ? file(a.attachment, "attachment") : null,
        });
      } else if (a.action === "report") {
        s.flags.unshift({
          id: id(),
          deal: d.no,
          by: u.id,
          text: label.parse(a.text),
          at: now(),
        });
      } else if (a.action === "visit") {
        check(Date.parse(a.date) > Date.now(), "اختر موعدًا قادمًا");
        d.date = new Date(a.date).toISOString();
        d.phase = "موعد مقترح";
        syncAvailability(s, unit);
      } else if (a.action === "phase") {
        check(manager);
        const phase = z
          .enum(["معاينة مؤكدة", "تفاوض", "محجوزة"])
          .parse(a.phase);
        if (phase === "معاينة مؤكدة")
          check(Date.parse(d.date) > Date.now(), "اختر موعدًا قادمًا");
        d.phase = phase;
        syncAvailability(s, unit);
      } else if (a.action === "sale") {
        check(manager && can(u, "sale") && unit.status !== "مباعة");
        d.sale = price.int().parse(a.amount);
        d.commission =
          d.terms.version === "split-v1"
            ? Math.ceil(d.sale / 2) / 100
            : d.sale / 100;
        d.buyerCommission =
          d.terms.version === "split-v1" ? Math.floor(d.sale / 2) / 100 : 0;
        d.buyerPaid = 0;
        d.paid = 0;
        unit.status = "مباعة";
        delete unit.previousStatus;
        for (const t of s.deals.filter(
          (t) => t.unit === unit.id && !t.closed,
        )) {
          t.phase = t === d ? "تم البيع" : "مغلق";
          t.closed = now();
          notify(t.buyer, t.phase + " · " + t.title);
        }
      } else throw Error("إجراء غير معروف");
    }
    for (const who of new Set([d.owner, d.buyer, d.agent]))
      if (who && who !== u.id)
        notify(
          who,
          d.title + " · " + (a.action === "message" ? "رسالة جديدة" : d.phase),
        );
  }
  audit();
}

function serviceAction(s, u, a) {
  const rows = (s.services ??= []);
  const text = z.string().trim().min(3).max(800);
  const manager = admin(u);
  let r = rows.find((x) => x.id === a.id),
    status;
  const at = now();
  if (a.action === "requestService") {
    check(["owner", "buyer"].includes(u.role));
    const kind = z.enum(["photo", "legal"]).parse(a.kind);
    check(kind === "legal" || u.role === "owner");
    const unit =
      a.unit === "new" ? undefined : s.units.find((x) => x.id === a.unit);
    if (u.role === "owner") {
      if (a.unit !== "new")
        check(
          unit?.owner === u.id &&
            unit.review !== "deleted" &&
            (kind === "legal" || unit.status !== "مباعة"),
        );
    } else {
      check(
        unit &&
          ((visible(unit) &&
            s.people.some(
              (x) =>
                x.id === unit.owner && x.review === "approved" && !x.suspended,
            )) ||
            s.deals.some((d) => d.unit === unit.id && d.buyer === u.id)),
      );
    }
    const title = unit?.title || label.parse(a.title);
    check(
      !rows.some(
        (x) =>
          x.user === u.id &&
          x.unit === (unit?.id ?? null) &&
          x.kind === kind &&
          (unit || x.title === title) &&
          ["pending", "quoted", "accepted", "started"].includes(x.status),
      ),
      "يوجد طلب مفتوح لنفس الخدمة والعقار",
    );
    r = {
      id: id(),
      no: rows.length + 1,
      kind,
      user: u.id,
      unit: unit?.id ?? null,
      title,
      brief: text.parse(a.brief),
      at,
      history: [],
    };
    rows.unshift(r);
    status = "pending";
  } else {
    check(r, "الطلب غير متاح");
    const mine = r.user === u.id;
    if (a.action === "collectService") {
      check(manager);
      check(
        ["accepted", "started", "done"].includes(r.status),
        "يجب قبول عرض السعر أولًا",
      );
      const amount = price.parse(a.amount);
      check(
        Number(amount.toFixed(2)) === amount,
        "راجع قيمة الدفعة بالجنيه والقرش",
      );
      const receipt = z.string().uuid().parse(a.receipt);
      const payments = r.payments || [];
      const prior = payments.find((x) => x.receipt === receipt);
      if (prior) {
        check(
          prior.by === u.id && prior.amount === amount,
          "مرجع الدفعة مستخدم بالفعل",
        );
        return;
      }
      check(
        a.version === payments.length,
        "تغير رصيد الخدمة. حدّث الصفحة وراجع الدفعات",
      );
      const paid = payments.reduce(
        (sum, x) => sum + Math.round(x.amount * 100),
        0,
      );
      check(
        paid + Math.round(amount * 100) <= Math.round(r.amount * 100),
        "المبلغ أكبر من المتبقي للخدمة",
      );
      (r.payments ??= []).push({ amount, at, by: u.id, receipt });
      s.audit.push({
        at,
        by: u.name,
        user: u.id,
        action: a.action,
        ref: r.id,
        amount,
        receipt,
      });
      s.notes.push({
        to: r.user,
        id: id(),
        at,
        service: r.id,
        text: "تم تسجيل تحصيل " + amount + " ج.م لطلب الخدمة رقم " + r.no,
      });
      return;
    }
    if (a.action === "quoteService") {
      check(manager && r.status === "pending");
      const amount = price.parse(a.amount),
        scope = text.parse(a.scope);
      check(Number(amount.toFixed(2)) === amount, "راجع السعر بالجنيه");
      Object.assign(r, { amount, scope });
      status = "quoted";
    } else if (a.action === "acceptService") {
      check(
        mine &&
          r.status === "quoted" &&
          a.amount === r.amount &&
          a.accept === true,
        "راجع عرض السعر وأكّد الموافقة",
      );
      status = "accepted";
    } else if (a.action === "declineService") {
      check(mine && ["pending", "quoted"].includes(r.status));
      status = r.status === "pending" ? "cancelled" : "declined";
    } else if (a.action === "startService") {
      check(manager && r.status === "accepted");
      status = "started";
    } else if (a.action === "completeService") {
      check(manager && r.status === "started");
      r.result = text.parse(a.result);
      status = "done";
    } else {
      check(manager && a.action === "rejectService" && r.status === "pending");
      r.reason = text.parse(a.reason);
      status = "rejected";
    }
  }
  r.status = status;
  r.history.push({ at, status });
  s.audit.push({ at, by: u.name, user: u.id, action: a.action, ref: r.id });
  const title = r.kind === "photo" ? "تصوير العقار" : "محامي نور هاوس";
  const note = {
    pending: "طلب جديد",
    quoted: "عرض سعر جديد",
    accepted: "تم قبول السعر",
    declined: "تم رفض السعر",
    cancelled: "تم إلغاء الطلب",
    rejected: "تعذّر تقديم الخدمة",
    started: "بدأ التنفيذ",
    done: "اكتملت الخدمة",
  }[status];
  for (const recipient of manager
    ? [r.user]
    : s.people.filter(admin).map((x) => x.id)) {
    s.notes.push({
      to: recipient,
      at,
      id: id(),
      service: r.id,
      text: title + " · " + r.title + " · " + note,
    });
  }
}
