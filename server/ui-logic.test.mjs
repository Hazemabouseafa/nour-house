import { it, expect } from "vitest";
import { searchKey, searchUnits } from "../src/propertySearch";
import { totals } from "../src/finance";
it("matches Egyptian Arabic spellings and numbers without altering displayed text", () => {
  expect(searchKey("  إسكـندريَّة  NH-١٠٢  ")).toBe("اسكندريه nh-102");
  expect(searchKey("الشيخ   زايد")).toBe("الشيخ زايد");
  expect(searchKey("۲۵")).toBe("25");
});
it("keeps favorites, price and area limits when searching by code or property type", () => {
  const list = [
    { id: "NH-102", price: 2300, size: 75, kind: "فيلا", title: "بيت" },
    {
      id: "NH-103",
      price: 1800,
      size: 50,
      kind: "فيلا",
      title: "بيت",
      featured: true,
    },
  ];
  expect(searchUnits(list, { q: "nh-١٠٢" }, [], null)).toEqual([list[0]]);
  expect(searchUnits(list, { q: "فيلا" }, [], null)).toEqual([
    list[1],
    list[0],
  ]);
  expect(searchUnits(list, { size: "55" }, [], ["NH-103"])).toEqual([]);
  expect(searchUnits(list, { high: "2000" }, [], ["NH-103"])).toEqual([
    list[1],
  ]);
  expect(searchUnits(list, { sort: "desc" }, [], null)).toEqual(list);
  expect(list[0].id).toBe("NH-102");
});
it("sums each side in piastres and excludes uncompleted deals", () => {
  expect(
    totals([
      {
        sale: 1000001,
        commission: 5000.01,
        buyerCommission: 5000,
        paid: 5000,
        buyerPaid: 4999.99,
      },
      { commission: 800 },
    ]),
  ).toEqual({ sale: 1000001, fee: 10000.01, paid: 9999.99, balance: 0.02 });
  expect(
    totals([{ sale: 1000001, buyerCommission: 5000, buyerPaid: 4999.99 }])
      .balance,
  ).toBe(0.01);
  expect(
    totals([{ sale: 1000001, commission: 5000.01, paid: 5000.01 }]).balance,
  ).toBe(0);
});
