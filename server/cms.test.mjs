import { seed } from "./training-listings.mjs";
import { it, expect } from "vitest";
import { apply, initial, project } from "./domain.mjs";
import { defaults } from "./cms.mjs";
it("shows the new slogan for new and existing default covers without overwriting a custom heading", () => {
  const s = initial();
  expect(project(s, null).content.hero.title).toBe("من المالك مباشرة");
  s.content = {
    ...defaults,
    hero: { ...defaults.hero, title: "لكل بيت نوره." },
  };
  expect(project(s, null).content.hero.title).toBe("من المالك مباشرة");
  s.content.hero.title = "عنوان خاص";
  expect(project(s, null).content.hero.title).toBe("عنوان خاص");
});
const admin = { id: "admin", role: "admin" };
const data = {
  ...defaults,
  categories: defaults.kinds.map((name) => ({
    name,
    title: name,
    image: "/0.webp",
  })),
  hero: {
    title: "بيوت للبيع",
    summary: "اكتشف العقارات المتاحة",
    linkText: "شاهد العقارات",
    image: "/api/photo/newhero",
  },
};
const submit = { action: "content", data, revision: 0 };
it("publishes the admin cover and keeps concurrent edits from replacing it", () => {
  const s = initial();
  s.files.push({ kind: "photo", id: "newhero", by: admin.id });
  apply(s, admin, submit);
  expect(project(s, null).content.hero).toEqual(data.hero);
  expect(s.content.revision).toBe(1);
  expect(() => apply(s, admin, submit)).toThrow();
});
it("publishes only designated photos and restricts changes to administrators", () => {
  const s = initial();
  s.files.push({ kind: "document", id: "newhero", by: admin.id });
  expect(() => apply(s, admin, submit)).toThrow();
  expect(() => apply(s, { id: "staff", role: "staff" }, submit)).toThrow();
});
it("preserves existing categories linked to units", () => {
  const s = initial("owner", seed);
  expect(() =>
    apply(s, admin, {
      ...submit,
      data: { ...data, hero: undefined, categories: data.categories.slice(1) },
    }),
  ).toThrow();
});
