const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    let p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(20000);
    let base = "http://127.0.0.1:4280/page/";
    p.on("pageerror", (e) => console.log(e.message));
    await p.goto(base + "login");
    await p.getByRole("button", { name: "مدير", exact: true }).click();
    await p.locator(".ops").waitFor();
    await p.goto(base + "home?view=stock");
    await p.locator("select[name=kind]").selectOption({ label: "فيلا" });
    await p.waitForURL("**/*kind=*");
    await p.locator(".dataGrid .opRow > a.recordPrimary").first().waitFor();
    const { queue } = await (
      await p.request.get("http://127.0.0.1:4280/api/state")
    ).json();
    const villas = queue.filter((x) => (x.draft || x).kind === "فيلا");
    assert.ok(villas.some((x) => x.id === "NH-102"));
    assert.equal(
      await p.locator(".opRow > a.recordPrimary").count(),
      Math.min(villas.length, 10),
    );
    for (const row of await p.locator(".opRow > a.recordPrimary").all()) {
      const id = new URL(await row.getAttribute("href"), base).searchParams.get(
        "id",
      );
      assert.ok(villas.some((x) => x.id === id));
    }
    const [download] = await Promise.all([
      p.waitForEvent("download"),
      p.locator(".snapshot button").click(),
    ]);
    assert.equal(await download.failure(), null);
    const csv = require("node:fs").readFileSync(await download.path(), "utf8");
    assert.ok(
      csv.includes("NH-102") &&
        !csv.includes("NH-101") &&
        csv.includes("الشيخ زايد"),
    );
    for (const unit of queue.filter((x) => x.id.startsWith("NH-")))
      assert.equal(csv.includes(unit.id), (unit.draft || unit).kind === "فيلا");
    console.log("Filtered CSV passed");
    const firstRow = p.locator(".opRow.linkedRow").first();
    const recordHref = await firstRow
      .locator(".recordPrimary")
      .getAttribute("href");
    await firstRow
      .locator(".field-title b")
      .first()
      .evaluate((el) => {
        el.scrollIntoView({ block: "center" });
      });
    const box = await firstRow.locator(".field-title b").first().boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await p.waitForURL(new URL(recordHref, base).href);
    await p.locator("section.block").waitFor();
    for (const view of ["review", "team", "accounts", "requests", "stock"]) {
      await p.goto(base + "home?view=" + view);
      await p.locator(".ops").waitFor();
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        390,
        view,
      );
    }
    await p.locator(".mobileOrder select").selectOption("price");
    await p.waitForURL("**/*sort=price*");
    await p.locator(".opRow > a.recordPrimary").first().waitFor();
    const top = new URL(
      await p.locator(".opRow > a.recordPrimary").first().getAttribute("href"),
      base,
    ).searchParams.get("id");
    const first = queue.find((x) => x.id === top);
    assert.equal(
      (first.draft || first).price,
      Math.max(...queue.map((x) => (x.draft || x).price)),
    );
    console.log("Sort and tabs passed");
  } finally {
    await b.close();
  }
})();
