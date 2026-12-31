import { useVisitState } from "./officeHistory";
import {
  useState,
  useEffect,
  useRef,
  useImperativeHandle,
  type Ref,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Images,
  ImagePlus,
  X,
  Expand,
  Star,
} from "lucide-react";
import { api } from "./shared";
import { photoLimit } from "./catalog";

export function Gallery({
  images,
  title,
}: {
  images: string[];
  title: string;
}) {
  const [index, select] = useVisitState("image", 0);
  const current = Math.min(index, images.length - 1);
  const step = (n: number) =>
    select((current + n + images.length) % images.length);
  const start = useRef<[number, number] | null>(null);
  if (!images.length) return null;
  return (
    <section
      className="unitGallery"
      aria-label="معرض صور العقار"
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          step(e.key === "ArrowLeft" ? 1 : -1);
        }
      }}
    >
      <div
        className="galleryStage"
        onTouchStart={(e) => {
          start.current =
            e.touches.length === 1
              ? [e.touches[0].clientX, e.touches[0].clientY]
              : null;
        }}
        onTouchEnd={(e) => {
          if (!start.current) return;
          const dx = e.changedTouches[0].clientX - start.current[0],
            dy = e.changedTouches[0].clientY - start.current[1];
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4)
            step(dx > 0 ? 1 : -1);
          start.current = null;
        }}
      >
        <img
          key={images[current]}
          src={images[current]}
          alt={title + " — صورة " + (current + 1)}
        />
        <a
          href={images[current]}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="فتح الصورة بالحجم الكامل"
        >
          <Expand />
        </a>
        <span aria-live="polite">
          <Images />
          <bdi>
            {current + 1} / {images.length}
          </bdi>
        </span>
        {images.length > 1 && (
          <>
            <button aria-label="الصورة السابقة" onClick={() => step(-1)}>
              <ChevronRight />
            </button>
            <button aria-label="الصورة التالية" onClick={() => step(1)}>
              <ChevronLeft />
            </button>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="galleryStrip">
          {images.map((src, i) => (
            <button
              key={src + i}
              aria-label={"عرض الصورة " + (i + 1)}
              aria-pressed={i === current}
              onClick={() => select(i)}
            >
              <img alt="" src={src} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

type Photo = { src: string; file?: File; id?: string };
export type EditorHandle = {
  pending: () => number;
  save: () => Promise<string[]>;
};
export function PhotoEditor({
  existing,
  ref,
  busy,
}: {
  existing: string[];
  ref: Ref<EditorHandle>;
  busy: boolean;
}) {
  const [photos, set] = useState<Photo[]>(() =>
    existing.map((src) => ({ src })),
  );
  const [error, say] = useState("");
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const all = urls.current;
    return () => all.forEach((src) => URL.revokeObjectURL(src));
  }, []);
  useImperativeHandle(ref, () => ({
    pending: () => photos.filter((p) => p.file && !p.id).length,
    async save() {
      if (!photos.length || photos.length > photoLimit)
        throw Error("اختر من صورة واحدة إلى ٥ صور للعقار");
      for (const p of photos)
        if (p.file && !p.id) p.id = (await api("upload/photo", p.file)).id;
      return photos.map((p) => p.id || p.src);
    },
  }));
  function add(files: File[]) {
    if (photos.length + files.length > photoLimit)
      return say("الحد الأقصى ٥ صور. اختار عدد أقل أو احذف صورة.");
    const seen = new Set(
      photos.map((p) => p.file && p.file.name + ":" + p.file.size),
    );
    for (const f of files) {
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
        !f.size ||
        f.size > 5 * 1024 * 1024
      )
        return say(
          "اختار صور JPG أو PNG أو WebP بحجم لا يتجاوز ٥ ميجابايت للصورة.",
        );
      const key = f.name + ":" + f.size;
      if (seen.has(key)) return say("الصورة دي مضافة قبل كده.");
      seen.add(key);
    }
    say("");
    set([
      ...photos,
      ...files.map((file) => {
        const src = URL.createObjectURL(file);
        urls.current.add(src);
        return { file, src };
      }),
    ]);
  }
  return (
    <fieldset className="photoEditor" disabled={busy}>
      <legend>
        صور العقار　
        <bdi>
          {photos.length} / {photoLimit}
        </bdi>
      </legend>
      <p>
        أضف من صورة واحدة إلى ٥ صور. الغلاف هو أول صورة بتظهر في نتائج البحث.
      </p>
      <div className="photoGrid">
        {photos.map((p, i) => (
          <div key={p.src}>
            <img src={p.src} alt={"صورة " + (i + 1)} />
            <button
              type="button"
              aria-label={"حذف الصورة " + (i + 1)}
              onClick={() => {
                if (urls.current.delete(p.src)) URL.revokeObjectURL(p.src);
                set(photos.filter((x) => x !== p));
                say("");
              }}
            >
              <X />
            </button>
            {i === 0 ? (
              <span>
                <Star /> الغلاف
              </span>
            ) : (
              <button
                type="button"
                aria-label={"تعيين الصورة " + (i + 1) + " كغلاف"}
                onClick={() => set([p, ...photos.filter((x) => x !== p)])}
              >
                اجعلها الغلاف
              </button>
            )}
          </div>
        ))}
      </div>
      {photos.length < photoLimit && (
        <label className="photoAdd">
          <ImagePlus /> {photos.length ? "إضافة صور أخرى" : "اختار صور العقار"}
          <input
            type="file"
            name="images"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(e) => {
              add(Array.from(e.target.files || []));
              e.target.value = "";
            }}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      {photos.length > photoLimit && (
        <p role="alert">احذف الصور الزائدة قبل إرسال التعديل.</p>
      )}
      <small>
        JPG أو PNG أو WebP حتى ٥ ميجابايت للصورة. لا تضف أرقامًا أو عنوانًا
        تفصيليًا.
      </small>
    </fieldset>
  );
}
