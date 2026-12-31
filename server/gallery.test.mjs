import { it, expect } from "vitest";
import { panelTransform } from "../src/panelCurve";
import { publishedContent, defaults, saveContent } from "./cms.mjs";
import { initial } from "./domain.mjs";
it("keeps old custom cover art and upgrades only starter fields", () => {
  const original = {
    title: "بيتك على مزاجك.",
    summary: "اختار عقارك في مصر وتواصل مع المالك مباشرة.",
    linkText: "خيار مخصص",
    image: "/estate.webp",
  };
  expect(publishedContent({ hero: original }).hero).toEqual({
    ...defaults.hero,
    linkText: original.linkText,
  });
  const custom = { ...original, image: "/api/photo/custom" };
  expect(publishedContent({ hero: custom }).hero).toEqual(custom);
});
it("allows publication with the new stock images and no subtitle", () => {
  const s = initial();
  const categories = defaults.kinds.map((name) => ({
    name,
    title: name,
    image: name === "إداري" ? "/offices.webp" : "/shops.webp",
  }));
  saveContent(
    s,
    { revision: 0, data: { ...defaults, categories } },
    { id: "test" },
  );
  expect(s.content.hero).toEqual(defaults.hero);
  expect(s.content.categories).toHaveLength(7);
});
it.each([
  [390, 343, 0.68],
  [740, 420, 0.42],
  [1440, 520, 0.25],
])(
  "panels stay ordered with even gutters at width %i",
  (width, height, fraction) => {
    const pitch = width * fraction;
    for (let i = 0; i < 21; i++) {
      let prev;
      for (let j = -4; j <= 4; j++) {
        const m = panelTransform(j + i / 21, width, height, pitch);
        if (!m) continue;
        const a = m.slice(9, -1).split(",").map(Number);
        const left = a[12],
          right = (a[0] * pitch + left) / (1 + pitch * a[3]);
        expect(right).toBeGreaterThan(left);
        if (prev !== undefined)
          expect(left - prev).toBeCloseTo(2 * Math.max(4, width * 0.0036));
        prev = right;
      }
    }
  },
);
