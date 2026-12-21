// Offline review exercise. No runtime imports, IO, persistence, or payment operations.
// Amounts are integer cents. Each non-empty basket must have a positive payable amount.
type Voucher = { kind: '日常' | '活动' | '大促'; minimum: number; off: number }

type BasketExample = { subtotal: number; selected: readonly Voucher[] }

export function previewExample({ subtotal, selected }: BasketExample) {
  const kinds = new Set<Voucher['kind']>()
  let discount = 0
  for (const voucher of selected) {
    if (subtotal < voucher.minimum || kinds.has(voucher.kind))
      throw new Error('Invalid selection')
    kinds.add(voucher.kind)
    discount += voucher.off
  }
  return { subtotal, discount, payable: subtotal - discount }
}

export const examples: readonly BasketExample[] = [
  { subtotal: 3000, selected: [{ kind: '日常', minimum: 2000, off: 500 }] },
  ...[2000, 2100, 2800].map((subtotal) => ({
    subtotal,
    selected: [
      { kind: '日常' as const, minimum: 1800, off: 800 },
      { kind: '活动' as const, minimum: 2000, off: 1300 },
    ],
  })),
]
