const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict"),
  base = "http://127.0.0.1:4280";
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const roles = {
      public: [
        "hero",
        "list",
        "detail",
        "login",
        "register",
        "areas",
        "favorites",
        "menu",
      ],
      admin: [
        "home",
        "stock",
        "deals",
        "finance",
        "people",
        "queue",
        "notes",
        "audit",
        "content",
        "flags",
        "chat",
      ],
      owner: ["home", "mine", "edit", "profile", "deals"],
      staff: ["home", "deals", "finance"],
      buyer: ["home", "deals", "profile", "finance"],
    };
    for (const group of [
      ["public", "admin"],
      ["owner", "staff", "buyer"],
    ])
      await Promise.all(
        group.map(async (role) => {
          const c = await b.newContext({
            viewport: { width: 1440, height: 900 },
          });
          if (role !== "public")
            await c.request.post(base + "/api/demo", {
              headers: { origin: base },
              data: { role },
            });
          if (["buyer", "staff"].includes(role))
            await c.addInitScript(() =>
              localStorage.setItem("nh-theme", "light"),
            );
          const p = await c.newPage();
          p.setDefaultTimeout(30000);
          p.on("pageerror", (e) =>
            console.log("error", e.message.slice(0, 90)),
          );
          p.on("console", (m) => {
            if (m.type() === "error") console.log(m.text().slice(0, 115));
          });
          const state = await (await c.request.get(base + "/api/state")).json();
          for (const section of process.argv[2]
            ? roles[role].slice(0, role === "public" ? 4 : 1)
            : roles[role]) {
            const page =
              section === "stock"
                ? "home?view=stock"
                : section === "chat"
                  ? "chat?id=" + state.deals.find((d) => d.ready)?.id
                  : section;
            await p.goto(
              base +
                (section === "hero"
                  ? "/"
                  : section === "detail"
                    ? "/property/NH-102"
                    : "/page/" + page),
            );
            await p.waitForSelector(role === "public" ? "main" : "div.desk");
            await p.waitForSelector(
              role === "public"
                ? {
                    hero: ".categoryRail",
                    list: ".cover",
                    login: ".authCard",
                    detail: ".details",
                  }[section] || "main"
                : "div.desk",
            );
            await p.evaluate(() => document.fonts.ready);
            if (section === "hero") await p.waitForTimeout(1650);
            for (const width of [1440, 390, 320, 768, 1080]) {
              if (process.argv[2] && width !== 1440 && width !== 390) continue;
              await p.setViewportSize({
                width,
                height: width === 1440 ? 900 : 844,
              });
              await p.waitForTimeout(120);
              const overflow = await p.evaluate(() =>
                [...document.querySelectorAll("body *")]
                  .filter(
                    (e) =>
                      e.getBoundingClientRect().right > innerWidth + 2 ||
                      e.getBoundingClientRect().left < -2,
                  )
                  .slice(0, 3)
                  .map((e) => e.tagName + "." + e.className),
              );
              if ((await p.evaluate(() => document.body.scrollWidth)) > width)
                console.log("OVERFLOW", role, section, width, overflow);
              if (width === 1440 || width === 390)
                await p.screenshot({
                  path: "../new-" + role + "-" + section + "-" + width + ".png",
                });
            }
            if (section === "list") {
              await p.locator(".layoutPick button").last().click();
              await p.reload();
              await p.waitForSelector(".cards[data-rows=true] article");
              for (const width of [1440, 390, 320]) {
                await p.setViewportSize({ width, height: 900 });
                assert(
                  await p.evaluate(
                    () => document.documentElement.scrollWidth <= innerWidth,
                  ),
                );
                await p.screenshot({ path: "../new-rows-" + width + ".png" });
              }
            }
            if (section === "home" && role === "admin") {
              await p.locator(".workTabs a").last().click();await p.locator(".legend a").first().waitFor();const first = p.locator(".legend a").first();
              const count = Number(await first.locator("b").textContent());
              await first.click();
              await p.waitForSelector(".dataGrid .opRow > a.recordPrimary");
              assert.equal(
                await p.locator(".dataGrid .opRow > a.recordPrimary").count(),
                Math.min(count, 10),
              );
            }
            if (section === "deals" && state.deals.length) {
              await p.fill(".findrow input", "zzzz-none");
              assert.equal(await p.locator(".dealEntry").count(), 0);
              await p.fill(".findrow input", "");
              assert((await p.locator(".dealEntry").count()) > 0);
            }
          }
          console.log(role, "passed");
        }),
      );
  } finally {
    await b.close();
  }
})();
