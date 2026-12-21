export const products = [
  {
    id: 'WX-001',
    name: '蘑菇桌灯',
    detail: '哑光金属 · 赤陶橙',
    category: '家居生活',
    price: 26900,
    stock: 16,
    image: 'lamp',
  },
  {
    id: 'WX-002',
    name: '日常帆布托特包',
    detail: '厚磅帆布 · 米白拼松绿',
    category: '随身出行',
    price: 12900,
    stock: 32,
    image: 'tote',
  },
  {
    id: 'WX-003',
    name: '釉面陶瓷马克杯',
    detail: '高温陶瓷 · 苔藓绿',
    category: '家居生活',
    price: 8900,
    stock: 24,
    image: 'mug',
  },
  {
    id: 'WX-004',
    name: '无线头戴式耳机',
    detail: '包耳式设计 · 石墨黑',
    category: '数码配件',
    price: 45900,
    stock: 12,
    image: 'headphones',
  },
  {
    id: 'WX-005',
    name: '布面笔记本套装',
    detail: '亚麻布面 · 暖棕双色',
    category: '办公文具',
    price: 6900,
    stock: 18,
    image: 'notebooks',
  },
  {
    id: 'WX-006',
    name: '不锈钢随行保温杯',
    detail: '拉丝不锈钢 · 原色银',
    category: '随身出行',
    price: 19900,
    stock: 20,
    image: 'flask',
  },
]
export type Product = (typeof products)[number]
export const couponTypes = ['日常', '活动', '大促'] as const
export type CouponType = (typeof couponTypes)[number]
export interface Coupon {
  code: string
  name: string
  type: CouponType
  minimum: number
  off: number
}
export const coupons: readonly Coupon[] = [
  { code: 'DAILY20', name: '日常满减券', type: '日常', minimum: 19900, off: 2000 },
  { code: 'DAILY35', name: '日常进阶券', type: '日常', minimum: 49900, off: 3500 },
  { code: 'SELECT50', name: '精选满减券', type: '活动', minimum: 39900, off: 5000 },
  { code: 'SALE80', name: '大促专享券', type: '大促', minimum: 49900, off: 8000 },
]
export const labels = {
  pending: '待支付',
  paid: '已支付',
  cancelled: '已取消',
  refunded: '已退款',
} as const
export type Status = keyof typeof labels
export type Cart = Record<string, number>
export interface Line {
  id: string
  name: string
  quantity: number
  price: number
}
export interface Order {
  id: string
  created: string
  lines: Line[]
  subtotal: number
  discount: number
  total: number
  couponCodes: string[]
  status: Status
  refund: number
}
export interface Shop {
  cart: Cart
  couponCodes: string[]
  orders: Order[]
}
export const emptyShop = (): Shop => ({ cart: {}, couponCodes: [], orders: [] })

// Keep the current tab's cart and historical monetary snapshots across the v1 upgrade.
function readCouponCodes(value: { couponCodes?: unknown; coupon?: unknown }): string[] {
  if (Array.isArray(value.couponCodes) && value.couponCodes.every((v) => typeof v === 'string'))
    return [...value.couponCodes]
  if (value.couponCodes === undefined && typeof value.coupon === 'string')
    return value.coupon ? [value.coupon] : []
  throw new Error('优惠券记录无效')
}

export function decodeShop(raw: string): Shop {
  const saved = JSON.parse(raw)
  if (!Array.isArray(saved?.orders) || !saved.cart || typeof saved.cart !== 'object' || Array.isArray(saved.cart))
    throw new Error('订单篮记录无效')
  const couponCodes = readCouponCodes(saved)
  quote(saved.cart, couponCodes)
  return {
    cart: saved.cart,
    couponCodes,
    orders: saved.orders.map((entry: Order & { coupon?: string }) => {
      const { coupon, ...order } = entry
      return { ...order, couponCodes: readCouponCodes({ couponCodes: order.couponCodes, coupon }) }
    }),
  }
}
export const money = (cents: number) => (cents / 100).toFixed(2)

export function remaining(product: Product, orders: Order[]) {
  return orders.reduce((stock, order) => {
    if (order.status !== 'pending' && order.status !== 'paid') return stock
    return (
      stock -
      (order.lines.find((line) => line.id === product.id)?.quantity ?? 0)
    )
  }, product.stock)
}

export function couponDiscount(subtotal: number, selected: readonly Coupon[]) {
  const types = new Set<CouponType>()
  let requested = 0
  for (const coupon of selected) {
    if (subtotal < coupon.minimum) throw new Error('订单未满足优惠券使用条件')
    if (types.has(coupon.type)) throw new Error('同类型优惠券限用一张')
    types.add(coupon.type)
    requested += coupon.off
  }
  // A non-empty order must retain at least one cent payable.
  return Math.min(requested, Math.max(0, subtotal - 1))
}

export function quote(cart: Cart, couponCodes: readonly string[] = []) {
  const lines = Object.entries(cart).map(([id, quantity]) => {
    const item = products.find((product) => product.id === id)
    if (
      !item ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0 ||
      quantity > item.stock
    ) {
      throw new Error('商品或数量无效')
    }
    return { id, name: item.name, quantity, price: item.price }
  })
  const subtotal = lines.reduce(
    (sum, line) => sum + line.price * line.quantity,
    0,
  )
  const selected = couponCodes.map((code) => {
    const coupon = coupons.find((item) => item.code === code)
    if (!coupon) throw new Error('优惠券不存在')
    return coupon
  })
  const discount = couponDiscount(subtotal, selected)
  return { lines, subtotal, discount, total: subtotal - discount }
}

export type Action =
  | { type: 'quantity'; id: string; delta: number }
  | { type: 'coupon'; kind: CouponType; code: string }
  | { type: 'create'; id: string; created: string }
  | { type: 'pay' | 'cancel' | 'refund'; id: string }

export function updateShop(shop: Shop, action: Action): Shop {
  if (action.type === 'quantity') {
    const item = products.find((product) => product.id === action.id)
    const quantity = (shop.cart[action.id] ?? 0) + action.delta
    if (
      !item ||
      !Number.isSafeInteger(quantity) ||
      quantity < 0 ||
      quantity > remaining(item, shop.orders)
    ) {
      throw new Error('数量超出可用库存')
    }
    const cart = { ...shop.cart, [action.id]: quantity }
    if (!quantity) delete cart[action.id]
    const subtotal = quote(cart).subtotal
    const couponCodes = shop.couponCodes.filter((code) =>
      coupons.some((c) => c.code === code && subtotal >= c.minimum),
    )
    return { ...shop, cart, couponCodes }
  }
  if (action.type === 'coupon') {
    if (action.code && !coupons.some((c) => c.code === action.code && c.type === action.kind))
      throw new Error('优惠券类型不匹配')
    const couponCodes = shop.couponCodes.filter((code) =>
      !coupons.some((c) => c.code === code && c.type === action.kind),
    )
    if (action.code) couponCodes.push(action.code)
    quote(shop.cart, couponCodes)
    return { ...shop, couponCodes }
  }
  if (action.type === 'create') {
    if (shop.orders.some((order) => order.id === action.id))
      throw new Error('订单号已存在')
    const bill = quote(shop.cart, shop.couponCodes)
    if (!bill.lines.length) throw new Error('请先添加商品')
    for (const item of products) {
      if ((shop.cart[item.id] ?? 0) > remaining(item, shop.orders))
        throw new Error('库存不足')
    }
    const order: Order = {
      ...bill,
      id: action.id,
      created: action.created,
      couponCodes: [...shop.couponCodes],
      status: 'pending',
      refund: 0,
    }
    return { ...emptyShop(), orders: [order, ...shop.orders] }
  }
  const order = shop.orders.find((entry) => entry.id === action.id)
  if (!order) throw new Error('订单不存在')
  const required = action.type === 'refund' ? 'paid' : 'pending'
  if (order.status !== required) throw new Error('当前订单状态不支持此操作')
  const status = {
    pay: 'paid',
    cancel: 'cancelled',
    refund: 'refunded',
  } as const
  const changed = {
    ...order,
    status: status[action.type],
    refund: action.type === 'refund' ? order.total : 0,
  }
  return {
    ...shop,
    orders: shop.orders.map((entry) =>
      entry.id === action.id ? changed : entry,
    ),
  }
}
