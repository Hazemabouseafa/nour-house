const piastres = (amount?: number) => Math.round((amount ?? 0) * 100);
export function totals(deals: readonly Record<string, any>[]) {
  let sale = 0,
    fee = 0,
    paid = 0;
  for (const d of deals) {
    if (!d.sale) continue;
    sale += Number(d.sale);
    fee += piastres(d.commission) + piastres(d.buyerCommission);
    paid += piastres(d.paid) + piastres(d.buyerPaid);
  }
  return {
    sale,
    fee: fee / 100,
    paid: paid / 100,
    balance: (fee - paid) / 100,
  };
}

type Service = Record<string, any>;
export const billable = (r: Service) =>
  ["accepted", "started", "done"].includes(r.status);
export function serviceTotals(rows: readonly Service[]) {
  let due = 0,
    paid = 0,
    count = 0;
  for (const r of rows) {
    if (!billable(r)) continue;
    count++;
    due += piastres(r.amount);
    for (const p of r.payments || []) paid += piastres(p.amount);
  }
  return {
    count,
    due: due / 100,
    paid: paid / 100,
    balance: (due - paid) / 100,
  };
}
