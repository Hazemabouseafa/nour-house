import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { apply, fee } from "./domain.mjs";
import { defaults } from "./cms.mjs";

// Only a fresh, isolated local demonstration database may receive these records.
export async function populate(s, write) {
  if (
    process.env.NOUR_DEMO !== "1" ||
    s.people.length !== 4 ||
    s.deals.length ||
    s.files.length
  )
    throw Error("Expected a fresh local demo");
  const [buyer, owner, admin, staff] = s.people;
  const start = Date.now(),
    ago = (m) => new Date(start - m * 60000).toISOString();
  const mock = async (user, label, ref) => {
    const id = randomUUID();
    const image = await sharp(
      Buffer.from(
        `<svg width="960" height="560" xmlns="http://www.w3.org/2000/svg"><rect width="960" height="560" fill="#f4f7f5"/><rect x="32" y="32" width="896" height="496" fill="none" stroke="#90a5a0" stroke-width="3"/><g font-family="Arial" fill="#12434d"><text x="80" y="120" font-size="33">NOUR HOUSE / SANDBOX</text><text x="80" y="233" font-size="55" font-weight="bold">${label}</text><text x="80" y="304" font-size="34">${ref}</text><text x="80" y="458" fill="#933923" font-size="35">TEST ONLY - NOT A VALID DOCUMENT</text></g></svg>`,
      ),
    )
      .webp()
      .toBuffer();
    await write(id, image);
    s.files.push({ id, by: user.id, kind: "document" });
    return id;
  };
  const extra = (role, name, review = "approved") => {
    const p = {
      id: randomUUID(),
      name,
      role,
      email: "demo" + s.people.length + "@nour.example",
      saved: [],
      review,
    };
    s.people.push(p);
    return p;
  };
  const agent = extra("staff", "كريم أحمد سالم"),
    anna = extra("owner", "نهى محمد عادل فهمي"),
    omar = extra("owner", "شريف عادل حسن علي"),
    ali = extra("buyer", "علي أحمد سامي فريد"),
    laila = extra("buyer", "ليلى ياسر محمود كمال");
  extra("buyer", "دينا أحمد سعيد زكي", "pending");
  extra("owner", "هاني حسام عادل حسن", "pending");
  extra("buyer", "نور خالد عمرو محمود", "new");
  const incomplete = extra("owner", "طارق حسني محمد عبده", "more");
  incomplete.reason = "صورة ظهر البطاقة غير واضحة";
  for (const [i, p] of s.people.entries()) {
    if (!["owner", "buyer"].includes(p.role) || p.review === "new") continue;
    const code = "TEST-" + (101 + i);
    Object.assign(p, {
      phone: "0100000" + String(1200 + i),
      capacity: p.role === "owner" ? "مالك" : "مشتري",
      consent: ago(p.review === "pending" ? 128 : 47000),
      docs: [
        await mock(p, "ID / FRONT", code),
        await mock(p, "ID / BACK", code),
      ],
    });
  }
  s.content = {
    ...defaults,
    announcement:
      "بيئة تدريب نور هاوس · جميع العقارات والمستندات والصفقات تجريبية",
    order: ["NH-102", "NH-101", "NH-104"],
  };
  const unit = (n) => s.units.find((p) => p.id === "NH-" + n);
  const add = (
    n,
    base,
    seller,
    title,
    price,
    size,
    rooms,
    photo,
    review = "approved",
    kind,
  ) => {
    const model = unit(base);
    s.units.push({
      ...model,
      id: "NH-" + n,
      owner: seller.id,
      title,
      price,
      size,
      rooms,
      images: ["/" + photo + ".webp"],
      review,
      kind: kind || model.kind,
      verified: review === "approved",
      featured: false,
    });
  };
  add(
    108,
    102,
    owner,
    "فيلا مستقلة بحديقة ومسبح",
    15900000,
    405,
    5,
    0,
    "pending",
  );
  add(
    109,
    104,
    anna,
    "شقة ركنية بجوار نادي سموحة",
    4250000,
    168,
    3,
    3,
    "pending",
  );
  add(110, 107, omar, "مكتب إداري بمدخل مستقل", 5150000, 134, 4, 4, "pending");
  add(
    111,
    103,
    owner,
    "شقة بحديقة في التجمع الخامس",
    4700000,
    155,
    3,
    1,
    "more",
    "شقة",
  );
  unit(111).reason = "أرفق الصفحة الأخيرة من عقد الملكية";
  add(
    112,
    102,
    anna,
    "قطعة أرض سكنية بالشيخ زايد",
    8800000,
    540,
    0,
    "area0",
    "approved",
    "أرض",
  );
  add(
    113,
    107,
    omar,
    "محل بواجهة زجاجية في التجمع",
    6250000,
    98,
    0,
    5,
    "approved",
    "تجاري",
  );
  add(
    114,
    105,
    owner,
    "وحدة ساحلية بإطلالة على البحر",
    7200000,
    140,
    3,
    "area2",
    "approved",
    "ساحلي",
  );
  add(115, 101, owner, "شقة مطلة على النيل بالزمالك", 6300000, 165, 3, 6);
  add(116, 102, owner, "فيلا متصلة في الشيخ زايد", 10400000, 295, 4, 0);
  add(117, 104, anna, "شقة بدور مرتفع في سموحة", 3300000, 134, 3, 3);
  add(118, 103, owner, "دوبلكس بمدخل خاص بالتجمع", 5600000, 230, 4, 5);
  add(
    119,
    104,
    omar,
    "شقة قريبة من ميدان فيكتور عمانويل",
    2950000,
    122,
    2,
    1,
    "rejected",
  );
  unit(119).reason = "بيانات المساحة غير مطابقة للعقد";
  unit(106).owner = anna.id;
  unit(107).owner = omar.id;
  for (const [i, p] of s.units.entries()) {
    p.views = [
      826, 1392, 643, 512, 1095, 284, 236, 0, 0, 0, 0, 317, 476, 589, 941, 1482,
      768, 622, 0,
    ][i];
    const who = s.people.find((x) => x.id === p.owner);
    p.docs = [await mock(who, "PROPERTY CONTRACT", p.id)];
    p.chain = [await mock(who, "OWNERSHIP HISTORY", p.id)];
  }
  const {
    title,
    gov,
    city,
    region,
    kind,
    price,
    size,
    rooms,
    images,
    docs,
    chain,
    description,
  } = unit(107);
  unit(107).draft = {
    title,
    gov,
    city,
    region,
    kind,
    price: price - 150000,
    size,
    rooms,
    images,
    docs,
    chain,
    description,
  };
  buyer.saved = ["NH-101", "NH-102", "NH-105", "NH-114"];
  const create = (n, client, rep, minutes) => {
    const p = unit(n),
      seller = s.people.find((x) => x.id === p.owner);
    let at = minutes;
    const act = (user, action, args = {}) => {
      const index = s.notes.length;
      const issue = apply(s, user, {
        action,
        id: action === "request" ? p.id : s.deals[0].id,
        ...args,
      });
      if (issue) throw Error(issue);
      const d = s.deals[0],
        stamp = ago(at);
      at -= 3;
      for (const row of s.notes.slice(index)) row.at = stamp;
      s.audit.at(-1).at = stamp;
      if (action === "request") d.buyerConsent.at = d.at = stamp;
      if (action === "consent") d.ownerConsent.at = stamp;
      if (action === "message") d.messages.at(-1).at = stamp;
      if (action === "sale" || action === "close") d.closed = stamp;
      if (action === "report") s.flags[0].at = stamp;
    };
    const accept = { accept: true, version: fee.version };
    act(client, "request", accept);
    if (rep) act(admin, "assign", { target: rep.id });
    return {
      act,
      seller,
      approve: () => act(seller, "consent", accept),
      talk: (lines) =>
        lines.forEach((text, i) =>
          act([client, seller, rep][i % 3], "message", { text }),
        ),
    };
  };
  for (const [n, client, rep, amount, a, b, days] of [
    [115, buyer, staff, 6000000, 30000, 30000, 22],
    [116, buyer, staff, 10000000, 20000, 35000, 12],
    [117, ali, agent, 3200000, 16000, 0, 7],
    [118, buyer, staff, 5400000, 0, 0, 3],
  ]) {
    const { act, approve, talk } = create(n, client, rep, days * 1440);
    approve();
    talk([
      "بعد المعاينة اتفقنا على السعر النهائي.",
      "تمام، مستندات البيع جاهزة.",
      "تمت مراجعة الاتفاق مع الطرفين.",
    ]);
    act(rep, "sale", { amount });
    if (a) act(rep, "pay", { side: "owner", amount: a });
    if (b) act(admin, "pay", { side: "buyer", amount: b });
  }
  const stopped = create(106, laila, agent, 3400);
  stopped.approve();
  stopped.act(agent, "close");
  const chats = [
    [
      101,
      buyer,
      staff,
      "معاينة مؤكدة",
      [
        "الشرفة بتطل على النيل مباشرة؟",
        "أيوه، من الريسبشن وغرفة النوم كمان.",
        "ثبتّ موعد المعاينة، هقابلكم عند الاستقبال.",
        "ممتاز، ممكن أشوف مكان الركنة وقت المعاينة؟",
      ],
    ],
    [
      102,
      buyer,
      staff,
      "تفاوض",
      [
        "هل المطبخ والتكييفات داخلين في السعر؟",
        "المطبخ ثابت، والتكييفات ممكن نتفق عليها.",
        "هسجل عرض الشراء بعد ما نتفق على التفاصيل.",
        "ينفع نراجع السعر لو الدفع كاش؟",
      ],
    ],
    [
      103,
      ali,
      staff,
      "محجوزة",
      [
        "عايز أراجع بنود الحجز قبل التوقيع.",
        "جهزت نسخة للمراجعة.",
        "الحجز مسجّل لحين مراجعة البنود.",
      ],
    ],
    [
      104,
      buyer,
      staff,
      "موعد مقترح",
      [
        "هل فيه أسانسير تاني للخدمات؟",
        "أيوه وفيه مدخل جانبي كمان.",
        "اقترحت موعد للمعاينة، مناسب ليكم؟",
      ],
    ],
    [
      105,
      laila,
      agent,
      "معاينة مؤكدة",
      [
        "ممكن نعاين الشاليه قبل نهاية الأسبوع؟",
        "المعاينة متاحة بعد الظهر.",
        "تم تأكيد الموعد مع إدارة القرية.",
      ],
    ],
    [
      114,
      buyer,
      staff,
      "محادثة مفتوحة",
      [
        "ممكن أعرف المسافة للشاطئ؟",
        "حوالي خمس دقايق مشي من الوحدة.",
        "تحبوا نحدد معاينة للوحدة؟",
      ],
    ],
  ];
  for (const [i, [n, client, rep, phase, lines]] of chats.entries()) {
    const { act, approve, talk } = create(n, client, rep, 1600 - i * 270);
    approve();
    talk(lines);
    if (phase.includes("معاينة") || phase === "موعد مقترح")
      act(rep, "visit", { date: ago(-(i + 1) * 1440) });
    if (!["موعد مقترح", "محادثة مفتوحة"].includes(phase))
      act(rep, "phase", { phase });
    if (i === 1 || i === 4)
      act(client, "report", {
        text:
          i === 1
            ? "محتاج تأكيد مساحة الحديقة المذكورة في الإعلان"
            : "طلب مراجعة رسوم الصيانة قبل المعاينة",
      });
  }
  create(105, buyer, staff, 135);
  create(112, ali, agent, 112);
  create(106, buyer, null, 93).approve();
  create(113, laila, null, 55);
  create(102, ali, null, 32);
  const note = (user, text, minutes) =>
    s.notes.push({ id: randomUUID(), to: user.id, text, at: ago(minutes) });
  note(admin, "مراجعة مطلوبة لإعلان فيلا مستقلة بحديقة ومسبح", 17);
  note(admin, "طلب تواصل جديد يحتاج إلى تعيين مسؤول", 9);
  note(staff, "موعد معاينة مؤكد في الزمالك", 15);
  note(owner, "إعلان التجمع الخامس يحتاج إلى استكمال العقد", 25);
  note(buyer, "لديك موعد معاينة مؤكد في الزمالك", 12);
  for (const u of [admin, staff, owner, buyer]) u.seen = ago(120);
  for (const list of [s.notes, s.audit])
    list.sort((a, b) => a.at.localeCompare(b.at));
  s.flags.sort((a, b) => b.at.localeCompare(a.at));
}

// Only seed the original single-cover training records, never a seller upload.
const tours = {
  101: "homes1 homes2 homes3 homes4",
  102: "villa1 villa2 villa3 villa4",
  103: "villa5 villa6 villa7 villa8",
  104: "homes5 homes6 homes7 homes8",
  105: "coast2 coast1 coast3 coast4",
  106: "extra1 extra2 extra3 extra4",
  107: "business1 business2 business3 business4",
  108: "extra5 villa1 villa2 villa3",
  109: "homes8 extra1 homes7 homes6",
  110: "business3 business1 business4 business2",
  111: "extra6 homes5 extra2 extra3",
  112: "coast5 coast6 coast7 coast8",
  113: "business5 business6 business7 business8",
  114: "coast4 extra7 coast3 coast1",
  115: "homes2 homes1 extra8 homes3",
  116: "villa4 extra8 villa3 villa8",
  117: "extra1 homes8 extra3 homes6",
  118: "villa5 extra8 villa2 villa7",
  119: "homes5 extra2 homes7 extra4",
};
export function fillTrainingGalleries(state) {
  if (state.trainingGalleryVersion) return;
  for (const unit of state.units) {
    if (!/^NH-1[01]\d$/.test(unit.id)) continue;
    const photos = tours[unit.id.slice(3)];
    if (!photos) continue;
    for (const item of [unit, unit.draft]) {
      if (
        item?.images?.length !== 1 ||
        !/^\/(?:area)?[0-6]\.webp$/.test(item.images[0])
      )
        continue;
      item.images = [
        item.images[0],
        ...photos.split(" ").map((name) => "/training/" + name + ".webp"),
      ];
    }
  }
  state.trainingGalleryVersion = 1;
}

// Populate only the named demo accounts, using the same transitions as the API.
export function seedTrainingServices(s) {
  if (process.env.NOUR_DEMO !== "1") throw Error("Training data only");
  if (s.trainingServicesVersion) return;
  const [owner, buyer, admin] = ["owner", "buyer", "admin"].map((role) =>
    s.people.find(
      (p) =>
        p.sample &&
        p.role === role &&
        p.email === role + "@nour.example" &&
        !p.suspended,
    ),
  );
  if (!owner || !buyer || !admin) return;
  const cases = [
    [
      owner,
      "photo",
      104,
      "done",
      "صور مضيئة لغرف الشقة والريسبشن",
      900,
      "جلسة نهارية وتسليم خمس صور معدّلة خلال يومين",
    ],
    [
      buyer,
      "legal",
      101,
      "done",
      "مراجعة بنود التسليم في عقد البيع",
      1200,
      "مراجعة العقد وإعداد ملخص ملاحظات خلال ثلاثة أيام",
    ],
    [owner, "photo", 105, "cancelled", "تصوير حمام السباحة ومنطقة الجلوس"],
    [buyer, "legal", 102, "cancelled", "مراجعة اشتراطات اتحاد الملاك"],
    [owner, "photo", 103, "rejected", "جلسة مسائية في نفس اليوم"],
    [buyer, "legal", 104, "rejected", "مراجعة أصل العقد خلال ساعتين"],
    [
      owner,
      "photo",
      101,
      "declined",
      "تصوير الشرفة وقت الغروب",
      1750,
      "جلسة مسائية وتسليم خمس صور خلال يومين",
    ],
    [
      buyer,
      "legal",
      105,
      "declined",
      "مراجعة بنود رسوم الصيانة",
      1350,
      "مراجعة بنود الصيانة وإعداد مذكرة مختصرة",
    ],
    [
      owner,
      "photo",
      105,
      "started",
      "تصوير الواجهة والحديقة والمسبح",
      1800,
      "جلسة في الموقع تشمل صورًا داخلية وخارجية خلال يومين",
    ],
    [
      buyer,
      "legal",
      103,
      "started",
      "مراجعة تسلسل الملكية قبل التوقيع",
      2100,
      "مراجعة العقود السابقة وإعداد قائمة بالمستندات الناقصة",
    ],
    [
      owner,
      "photo",
      103,
      "accepted",
      "تصوير الطابقين والسلم الداخلي",
      1600,
      "جلسة مدتها ساعة ونصف وتسليم خمس صور خلال يومين",
    ],
    [
      buyer,
      "legal",
      104,
      "accepted",
      "مراجعة شروط سداد باقي الثمن",
      1100,
      "مراجعة جدول الدفعات وشروط التأخير خلال يومي عمل",
    ],
    [
      owner,
      "legal",
      102,
      "quoted",
      "مراجعة مسودة عقد البيع من جانب المالك",
      1500,
      "مراجعة بند العربون والتسليم وإرسال الملاحظات خلال يومين",
    ],
    [
      buyer,
      "legal",
      102,
      "quoted",
      "مراجعة مستندات ملكية الفيلا قبل الحجز",
      1950,
      "فحص تسلسل الملكية والعقد الابتدائي خلال ثلاثة أيام عمل",
    ],
    [
      owner,
      "photo",
      104,
      "quoted",
      "تصوير الشقة بعد تجديد الفرش، ويفضل صباحًا",
      1250,
      "جلسة لمدة ساعة وتسليم خمس صور معدّلة خلال يومين",
    ],
    [owner, "legal", 105, "pending", "مراجعة شروط نقل ملكية الشاليه من البائع"],
    [
      buyer,
      "legal",
      101,
      "pending",
      "مراجعة مسودة عقد الشقة وبنود التسليم قبل دفع العربون",
    ],
    [
      owner,
      "photo",
      102,
      "pending",
      "تصوير الفيلا والحديقة في ضوء النهار، ويفضل صباح الجمعة",
    ],
  ];
  const start = Date.now();
  for (const [
    i,
    [client, kind, n, stage, brief, amount, scope],
  ] of cases.entries()) {
    const unit = "NH-" + n;
    const property = s.units.find((x) => x.id === unit);
    if (
      !property ||
      property.review === "deleted" ||
      (client === owner &&
        (property.owner !== owner.id || property.status === "مباعة")) ||
      (client === buyer &&
        (!s.people.some(
          (p) =>
            p.id === property.owner && p.review === "approved" && !p.suspended,
        ) ||
          property.review !== "approved" ||
          property.status === "مباعة"))
    )
      continue;
    if (
      s.services?.some(
        (r) =>
          r.user === client.id &&
          r.kind === kind &&
          r.unit === unit &&
          ["pending", "quoted", "accepted", "started"].includes(r.status),
      )
    )
      continue;
    let r,
      step = 0;
    function act(user, action, extra = {}) {
      const noteStart = s.notes.length;
      apply(s, user, { action, id: r?.id, ...extra });
      r ??= s.services[0];
      const at = new Date(
        start - ((cases.length - i - 1) * 180 + 6 - step++) * 60000,
      ).toISOString();
      if (action === "requestService") r.at = at;
      r.history.at(-1).at = at;
      s.audit.at(-1).at = at;
      for (const note of s.notes.slice(noteStart)) note.at = at;
    }
    act(client, "requestService", { kind, unit, brief });
    if (stage === "pending") continue;
    if (stage === "cancelled") {
      act(client, "declineService");
      continue;
    }
    if (stage === "rejected") {
      act(admin, "rejectService", {
        reason: "الموعد المطلوب غير متاح. يمكن تقديم طلب جديد بموعد آخر.",
      });
      continue;
    }
    act(admin, "quoteService", { amount, scope });
    if (stage === "quoted") continue;
    if (stage === "declined") {
      act(client, "declineService");
      continue;
    }
    act(client, "acceptService", { amount, accept: true });
    if (stage === "accepted") continue;
    act(admin, "startService");
    if (stage === "done")
      act(admin, "completeService", {
        result:
          kind === "legal"
            ? "تم تسليم ملخص المراجعة في سيناريو التدريب."
            : "تم تسليم خمس صور في سيناريو التدريب.",
      });
  }
  for (const list of [s.notes, s.audit])
    list.sort((a, b) => a.at.localeCompare(b.at));
  s.trainingServicesVersion = 1;
}
