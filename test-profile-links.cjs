const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict");
(async () => {
  const base = "http://127.0.0.1:4280";
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const c = await b.newContext({
      viewport: { width: 1440, height: 1100 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    assert.equal(
      (await (await c.request.get(base + "/api/state")).json()).demo,
      true,
    );
    assert(
      (
        await c.request.post(base + "/api/demo", {
          headers: { origin: base },
          data: { role: "admin" },
        })
      ).ok(),
    );
    const s = await (await c.request.get(base + "/api/state")).json();

    const p = await c.newPage();
    p.setDefaultTimeout(8500);

    const sale =
      s.deals.find((d) => d.sale && d.agent && d.messages.length) ||
      s.deals.find((d) => d.sale && d.agent);

    const ready = s.deals.find(
      (d) => d.ready && !d.closed && d.messages.length,
    );
    const errorsSeen = [];
    p.on("pageerror", (e) => errorsSeen.push(e.message));
    let tested = 0;
    async function check(path, selector, id, primary) {
      await p.goto(base + "/page/" + path);
      const l = p.locator(selector).first();
      await l.waitFor();
      const href = new URL(await l.getAttribute("href"), base);
      const user = s.people.find((x) => x.id === href.searchParams.get("id"));
      assert(user);
      if (id) assert.equal(user.id, id);
      assert.equal(await l.innerText(), user.name);
      const before = p.url();
      let reloads = 0;
      const count = (r) => {
        if (r.resourceType() === "document") reloads++;
      };
      p.on("request", count);
      await l.click();
      await p.locator(".userFacts").waitFor();
      assert.equal(new URL(p.url()).searchParams.get("id"), user.id);
      await p.goBack();
      await l.waitFor();
      assert.equal(p.url(), before);
      assert.equal(reloads, 0);
      p.off("request", count);
      if (primary) {
        const a = p.locator(primary).first();
        const dest = new URL(await a.getAttribute("href"), base);
        await a.click();
        await p.waitForURL(dest.href);
      }
      console.log("PASS", path.split("?")[0], selector);
      tested++;
    }
    await check("home", ".buyer .profileName");
    await check("home", ".ticket .sellerLine .profileName");
    await check("home", ".agentBar .profileName");
    await check(
      "queue",
      ".ledger .profileName",
      null,
      ".ledger .recordPrimary",
    );
    await check(
      "queue?id=" + sale.unit,
      ".reviewSheet .profileName",
      sale.owner,
    );
    await check("home?view=team", ".field-title .profileName");
    await check("home?view=requests", ".field-person .profileName");
    await check(
      "permissions",
      ".grantRow .profileName",
      null,
      ".grantRow .recordPrimary",
    );
    for (const [i, k] of ["owner", "buyer", "agent"].entries()) {
      const selector =
        ".partyLinks span:nth-child(" + (i + 1) + ") .profileName";
      await check("deals?id=" + ready.id, selector, ready[k]);
      await check("finance?id=" + sale.id, selector, sale[k]);
      await check("chat?id=" + ready.id, selector, ready[k]);
    }
    await check("chat?id=" + ready.id, ".thread .profileName");
    await p.setViewportSize({ width: 390, height: 900 });
    await check("chat?id=" + ready.id, ".partyLinks .profileName", ready.owner);
    await p.screenshot({ path: "../Profile-links-mobile.png" });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await p.setViewportSize({ width: 1440, height: 980 });
    await p.goto(base + "/page/deals?id=" + ready.id);
    await p.locator(".partyLinks").waitFor();
    await p.screenshot({ path: "../Profile-links.png" });
    const buyer = await b.newContext();
    assert(
      (
        await buyer.request.post(base + "/api/demo", {
          headers: { origin: base },
          data: { role: "buyer" },
        })
      ).ok(),
    );
    const q = await buyer.newPage();
    await q.goto(base + "/page/deals");
    await q.locator(".dealEntry").first().waitFor();
    assert.equal(await q.locator(".profileName").count(), 0);
    assert.deepEqual(errorsSeen, []);
    console.log("PASS", tested, "profile links and buyer privacy");
  } finally {
    await b.close();
  }
})();
