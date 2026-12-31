import { totals } from "./finance";
type Row = Record<string, any>;
export function activityFor(s: Row, id: string) {
  const listings = [...s.queue, ...(s.archivedListings || [])].filter(
    (p) => p.owner === id,
  );
  const requests: Row[] = s.deals.filter((d: Row) =>
    [d.owner, d.buyer, d.agent].includes(id),
  );
  const chats = requests.filter((d) => d.messages.length || d.ready);
  const sales = requests.filter((d) => d.sale);
  const fees = sales.map((d): Row => {
    const buyer = d.buyer === id,
      owner = d.owner === id;
    const amounts = totals([
      {
        sale: d.sale,
        commission: buyer ? 0 : d.commission,
        paid: buyer ? 0 : d.paid,
        buyerCommission: owner ? 0 : d.buyerCommission,
        buyerPaid: owner ? 0 : d.buyerPaid,
      },
    ]);
    return {
      ...d,
      amounts,
      side: buyer ? "المشتري" : owner ? "البائع" : "الطرفين",
    };
  });
  const collected = s.deals.flatMap((d: Row) =>
    (d.payments || [])
      .filter((p: Row) => p.by === id)
      .map((p: Row) => ({ ...d, payment: p })),
  );
  const services: Row[] = (s.services || []).filter((r: Row) => r.user === id);
  return { listings, requests, chats, sales, fees, collected, services };
}
