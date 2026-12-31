const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict");
const base = "http://127.0.0.1:4280";
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  const trouble = [];
  try {
    for (const role of ["public", "admin", "buyer", "owner", "staff"]) {
      const c = await b.newContext({ viewport: { width: 1440, height: 910 } });
      assert.equal(
        (await (await c.request.get(base + "/api/state")).json()).demo,
        true,
      );
      if (role !== "public")
        assert.ok(
          (
            await c.request.post(base + "/api/demo", {
              data: { role },
              headers: { origin: base },
            })
          ).ok(),
        );
      const p = await c.newPage();
      p.setDefaultTimeout(22000);
      const session = await c.newCDPSession(p);
      await session.send("DOM.enable");
      await session.send("CSS.enable");
      p.on("pageerror", (e) => trouble.push(e.message));
      p.on("response", (r) => {
        if (
          r.request().resourceType() === "font" &&
          (!r.ok() || !r.url().startsWith(base + "/fonts/"))
        )
          trouble.push(r.url());
      });
      for (const [path, display, copy] of role !== "public"
        ? [["/page/home", ".deskTitle h1", ".sidelinks a"]]
        : [
            ["/", ".motto h1 span", ".motto a"],
            ["/page/list", "#results h1", ".innerHead nav a"],
            ["/property/NH-102", ".details h1", ".unitInfo p"],
            ["/page/login", ".authCard h1", ".publicActions .accessLink span"],
            ["/offline.html", "h1", "p"],
            ["/property/NH-missing", ".missingPage h1", ".missingPage p"],
          ]) {
        await p.goto(base + path);
        await p.waitForSelector(display);
        await p.evaluate(() => document.fonts.ready);
        const doc = (await session.send("DOM.getDocument")).root.nodeId;
        async function verify(selector, family) {
          const node = (
            await session.send("DOM.querySelector", { nodeId: doc, selector })
          ).nodeId;
          const { fonts } = await session.send("CSS.getPlatformFontsForNode", {
            nodeId: node,
          });
          console.log(
            role,
            path,
            selector,
            fonts.map((t) => t.familyName + ":" + t.glyphCount).join(", "),
          );
          assert(
            fonts.some(
              (f) =>
                f.familyName.includes(family) &&
                f.isCustomFont &&
                f.glyphCount > 0,
            ),
            family + " missing on " + selector,
          );
        }
        await verify(display, "Alexandria");
        await verify(copy, "Plex");
        if (path === "/property/NH-missing") {
          assert(
            await p.locator(".missingPage .primary").evaluate((el) => {
              const style = getComputedStyle(el);
              return style.color !== style.backgroundColor;
            }),
            "Return link must contrast with its background",
          );
        }
        if (path === "/") await verify(".railTitle strong", "Marcellus");
        for (const width of [1440, 1101, 861, 721, 390, 320]) {
          await p.setViewportSize({ width, height: 840 });
          await p.evaluate(() => document.fonts.ready);
          const stats = await p.evaluate(() => {
            const logo = Array.from(
              document.querySelectorAll(".nh-brand"),
            ).find((el) => el.offsetWidth > 0);
            const box = logo?.getBoundingClientRect(),
              head = document.querySelector(".innerHead");
            return {
              logo:
                !!box &&
                box.width > 110 &&
                box.left >= 0 &&
                box.right <= innerWidth &&
                ["i", "b"].every((tag) =>
                  getComputedStyle(
                    logo.querySelector(tag),
                  ).backgroundImage.includes("/nour-house-light.png"),
                ),
              overflow: document.documentElement.scrollWidth - innerWidth,
              header: head?.offsetHeight || 0,
              copy: document.querySelectorAll(".publishLink,.addListing")
                .length,
            };
          });
          assert(
            stats.logo &&
              stats.overflow < 2 &&
              stats.header <= 105 &&
              stats.copy <= 1,
            JSON.stringify({ role, path, width, stats }),
          );
        }
        await p.setViewportSize({ width: 1440, height: 910 });
      }
      if (role === "public") {
        await p.goto(base + "/page/compare?ids=NH-101,NH-102,NH-103");
        await p.waitForSelector(".compare strong");
        for (const width of [390, 1440]) {
          await p.setViewportSize({ width, height: 840 });
          await p.evaluate(() => document.fonts.ready);
          const prices = await p
            .locator(".compare strong")
            .evaluateAll((nodes) =>
              nodes.map((node) => node.getBoundingClientRect().top),
            );
          assert.equal(prices.length, 3);
          assert(
            Math.max(...prices) - Math.min(...prices) < 2,
            "Price rows must line up",
          );
        }
      } else if (role !== "staff") {
        await p.goto(base + "/page/services");
        await p.waitForSelector(".serviceHub .paper h3");
        await p.setViewportSize({ width: 390, height: 844 });
        assert(
          await p
            .locator(".serviceHub .paper h3")
            .evaluate(
              (el) => parseFloat(getComputedStyle(el).paddingInlineStart) >= 12,
            ),
        );
      }
      await c.close();
    }
    assert.deepEqual(trouble, []);
    console.log(
      "PASS font glyphs, original artwork, local requests and responsive navigation",
    );
  } finally {
    await b.close();
  }
})();
