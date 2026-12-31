import { useVisitState } from "./officeHistory";
import { useBlocker, useRouter } from "@tanstack/react-router";
import { categories } from "./directory";
import { defaultHero } from "./catalog";
import { upload } from "./shared";
import { useEffect, useState, useRef } from "react";
import {
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Check,
  ExternalLink,
  ImagePlus,
  RotateCcw,
} from "lucide-react";

type Row = Record<string, any>;
const sections = [
  "الغلاف والنصوص",
  "فئات العقارات",
  "ترتيب المميّز",
  "استقبال الطلبات",
];
function Move({
  index,
  length,
  move,
  title,
}: {
  index: number;
  length: number;
  move: (n: number) => void;
  title: string;
}) {
  return (
    <div className="shift">
      {[-1, 1].map((n) => (
        <button
          key={n}
          type="button"
          disabled={index + n < 0 || index + n >= length}
          aria-label={(n < 0 ? "تقديم " : "تأخير ") + title}
          onClick={() => move(n)}
        >
          {n < 0 ? <ArrowUp /> : <ArrowDown />}
        </button>
      ))}
    </div>
  );
}
function swap<T>(rows: T[], i: number, delta: number) {
  const copy = [...rows];
  [copy[i], copy[i + delta]] = [copy[i + delta], copy[i]];
  return copy;
}
export function Content({ s, task, act, busy, params }: any) {
  const [initial] = useState(s.content);
  const [rows, set] = useState<Row[]>(() =>
    categories(initial).map((v: Row) => ({
      ...v,
      previous: v.name,
      key: v.name,
    })),
  );
  const [hero, edit] = useState<typeof defaultHero>(
    initial.hero || defaultHero,
  );
  const router = useRouter();
  const [tab, select] = useVisitState(
    "contentTab",
    [1, 2, 3].includes(Number(params.get("tab")))
      ? Number(params.get("tab"))
      : 0,
  );
  const [dirty, change] = useState(false);
  const [order, sort] = useState<string[]>(() => [
    ...new Set<string>([
      ...initial.order,
      ...s.units.filter((p: Row) => p.featured).map((p: Row) => p.id),
    ]),
  ]);
  const featured = order
    .map((id) => s.units.find((p: Row) => p.id === id && p.featured))
    .filter(Boolean);
  const heroFile = useRef<HTMLInputElement>(null);
  const previews = useRef(new Set<string>());
  const publishing = useRef(false);
  const preview = (file?: File) => {
    if (!file) return "";
    const src = URL.createObjectURL(file);
    previews.current.add(src);
    return src;
  };
  useEffect(
    () => () => previews.current.forEach((src) => URL.revokeObjectURL(src)),
    [],
  );
  useBlocker({
    shouldBlockFn: () =>
      dirty &&
      !publishing.current &&
      !window.confirm("تغادر الصفحة بدون نشر التغييرات؟"),
    enableBeforeUnload: () => dirty && !publishing.current,
  });
  const update = (i: number, patch: Row) =>
    set(rows.map((r, k) => (i === k ? { ...r, ...patch } : r)));
  const stale = (s.content.revision ?? 0) !== (initial.revision ?? 0);
  return (
    <form
      className="studio"
      onChange={() => change(true)}
      onInvalidCapture={(e) => {
        const section = (e.target as HTMLElement).closest<HTMLElement>(
          "[data-pane]",
        );
        if (section) select(Number(section.dataset.pane));
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (stale || busy) return;
        const f = new FormData(e.currentTarget);
        task(async () => {
          const cover = (await upload(f, "coverFile", "photo"))[0];
          const next = [];
          for (const [i, r] of rows.entries()) {
            const image = (await upload(f, "image" + i, "photo"))[0];
            next.push({
              name: r.name,
              title: r.title,
              previous: r.previous,
              image: image ? "/api/photo/" + image : r.image,
            });
          }
          const ok = await act(
            "content",
            {
              revision: initial.revision ?? 0,
              data: {
                regions: initial.regions,
                hero: {
                  ...hero,
                  image: cover ? "/api/photo/" + cover : hero.image,
                },
                categories: next,
                about: f.get("about"),
                announcement: f.get("announcement"),
                intake: {
                  listings: f.has("listings"),
                  requests: f.has("requests"),
                },
                order: featured.map((p) => p.id),
              },
            },
            "تم نشر التغييرات",
          );
          if (ok) {
            publishing.current = true;
            router.history.replace(
              "/page/content?saved=1&tab=" +
                tab +
                "&revision=" +
                (initial.revision ?? 0),
            );
          }
        });
      }}
    >
      <div className="studioBar">
        <div className="sectionTabs">
          {sections.map((t, i) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === i}
              onClick={() => select(i)}
            >
              {t}
            </button>
          ))}
        </div>
        <button className="primary" disabled={busy || !dirty || stale}>
          <Check />
          {busy ? "جاري النشر…" : "نشر التغييرات"}
        </button>
      </div>
      {stale && !busy ? (
        <p role="alert">
          فيه تغييرات نشرها مدير آخر.{" "}
          <a href="/page/content">افتح النسخة الأحدث</a>
        </p>
      ) : (
        <p role="status">
          {dirty
            ? "التعديلات لسه ما اتنشرتش"
            : params.get("saved") === "1"
              ? "تم نشر التغييرات"
              : "المحتوى المنشور"}
        </p>
      )}
      <fieldset disabled={busy} hidden={tab !== 0} data-pane="0">
        <div className="studioGrid">
          <div className="studioFields">
            <label>
              عنوان الغلاف
              <input
                required
                minLength={2}
                maxLength={40}
                value={hero.title}
                onChange={(e) => edit({ ...hero, title: e.target.value })}
              />
            </label>
            <label>
              وصف قصير (اختياري)
              <input
                maxLength={95}
                value={hero.summary}
                onChange={(e) => edit({ ...hero, summary: e.target.value })}
              />
            </label>
            <label>
              نص زر العقارات
              <input
                required
                minLength={2}
                maxLength={22}
                value={hero.linkText}
                onChange={(e) => edit({ ...hero, linkText: e.target.value })}
              />
            </label>
            <label>
              صورة الغلاف
              <input
                name="coverFile"
                ref={heroFile}
                type="file"
                accept="image/jpeg,image/webp,image/png"
                onChange={(e) =>
                  edit({
                    ...hero,
                    image:
                      preview(e.target.files?.[0]) ||
                      initial.hero?.image ||
                      defaultHero.image,
                  })
                }
              />
            </label>
            <button
              type="button"
              onClick={() => {
                if (heroFile.current) heroFile.current.value = "";
                edit({ ...hero, image: defaultHero.image });
                change(true);
              }}
            >
              <RotateCcw />
              استعادة الصورة الأصلية
            </button>
          </div>
          <div>
            <div className="miniHero">
              <img src={hero.image} alt="معاينة صورة الغلاف" />
              <div>
                <strong>{hero.title}</strong>
                <p>{hero.summary}</p>
                <b>{hero.linkText}</b>
              </div>
            </div>
            <a href="/" target="_blank" rel="noreferrer">
              فتح الموقع المنشور <ExternalLink />
            </a>
          </div>
        </div>
        <div className="studioFields">
          <label>
            رسالة أعلى نتائج العقارات
            <input
              name="announcement"
              maxLength={180}
              defaultValue={initial.announcement}
            />
          </label>
          <label>
            عن نور هاوس
            <textarea
              required
              minLength={8}
              maxLength={600}
              name="about"
              defaultValue={initial.about}
            />
          </label>
        </div>
      </fieldset>
      <fieldset disabled={busy} hidden={tab !== 1} data-pane="1">
        <div className="studioHead">
          <p>رتّب الفئات حسب ظهورها في الشريط المتحرك.</p>
          <button
            type="button"
            disabled={rows.length >= 40}
            onClick={() => {
              change(true);
              set([
                ...rows,
                {
                  key: crypto.randomUUID(),
                  name: "",
                  title: "",
                  image: "/3.webp",
                },
              ]);
              requestAnimationFrame(() =>
                document
                  .querySelector<HTMLInputElement>(
                    ".typeLine:last-child input[type=text]",
                  )
                  ?.focus(),
              );
            }}
          >
            <Plus />
            إضافة فئة
          </button>
        </div>
        {rows.map((r, i) => {
          const linked = r.previous
            ? s.queue.filter(
                (p: Row) =>
                  p.kind === r.previous || p.draft?.kind === r.previous,
              ).length
            : 0;
          return (
            <div key={r.key} className="typeLine">
              <img src={r.preview || r.image} alt={r.title} />
              <label>
                نوع العقار
                <input
                  required
                  type="text"
                  minLength={2}
                  maxLength={55}
                  value={r.name}
                  onChange={(e) => update(i, { name: e.target.value })}
                />
              </label>
              <label>
                عنوان الصورة
                <input
                  required
                  minLength={2}
                  maxLength={55}
                  value={r.title}
                  onChange={(e) => update(i, { title: e.target.value })}
                />
              </label>
              <label className="pickPhoto">
                <ImagePlus />
                تغيير الصورة
                <input
                  type="file"
                  name={"image" + i}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) =>
                    update(i, { preview: preview(e.target.files?.[0]) })
                  }
                />
              </label>
              <Move
                index={i}
                length={rows.length}
                title={r.title}
                move={(n) => {
                  set(swap(rows, i, n));
                  change(true);
                }}
              />
              {linked ? (
                <small>{linked} إعلان</small>
              ) : (
                <button
                  type="button"
                  aria-label={"حذف " + r.title}
                  disabled={rows.length === 1}
                  onClick={() => {
                    set(rows.filter((_, k) => i !== k));
                    change(true);
                  }}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          );
        })}
      </fieldset>
      <fieldset disabled={busy} hidden={tab !== 2} data-pane="2">
        <div className="studioHead">
          <p>
            الموقع بيعرض أول ٦ عقارات في الصفحة الرئيسية. اختار «تمييز الإعلان»
            من صفحة العقار لإضافته هنا.
          </p>
          <a href="/page/queue?status=approved">
            إدارة الإعلانات <ExternalLink />
          </a>
        </div>
        {!featured.length && <p>لسه مفيش عقارات مميّزة.</p>}
        {featured.map((p, i) => (
          <div className="featureLine" key={p.id}>
            <b>{i + 1}</b>
            <img src={p.images[0]} alt="" />
            <a href={"/page/queue?id=" + encodeURIComponent(p.id)}>{p.title}</a>
            <Move
              title={p.title}
              index={i}
              length={featured.length}
              move={(n) => {
                sort(
                  swap(
                    featured.map((x) => x.id),
                    i,
                    n,
                  ),
                );
                change(true);
              }}
            />
          </div>
        ))}
      </fieldset>
      <fieldset disabled={busy} hidden={tab !== 3} data-pane="3">
        <h2>استقبال الطلبات الجديدة</h2>
        <p>التغيير يسري بعد النشر. المحادثات والصفقات الحالية تفضل متاحة.</p>
        {[
          [
            "listings",
            "السماح بنشر طلبات إعلان جديدة",
            "عند الإيقاف، يقدر البائع يعدّل إعلاناته الحالية فقط.",
          ],
          [
            "requests",
            "السماح بطلبات التواصل والمعاينة",
            "عند الإيقاف، يقدر المشتري يتصفّح العقارات من غير إرسال طلب جديد.",
          ],
        ].map(([k, t, h]) => (
          <label key={k} className="intakeRow">
            <input
              type="checkbox"
              name={k}
              defaultChecked={initial.intake?.[k] !== false}
            />
            <span>
              <b>{t}</b>
              <small>{h}</small>
            </span>
          </label>
        ))}
      </fieldset>
    </form>
  );
}
