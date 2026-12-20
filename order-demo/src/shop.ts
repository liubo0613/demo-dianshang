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
export const coupons = [
  { code: 'DAILY20', name: '日常满减券', minimum: 19900, off: 2000 },
  { code: 'SELECT50', name: '精选满减券', minimum: 39900, off: 5000 },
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
  coupon: string
  status: Status
  refund: number
}
export interface Shop {
  cart: Cart
  coupon: string
  orders: Order[]
}
export const emptyShop = (): Shop => ({ cart: {}, coupon: '', orders: [] })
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

export function quote(cart: Cart, code = '') {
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
  const coupon = coupons.find((item) => item.code === code)
  if (code && (!coupon || subtotal < coupon.minimum))
    throw new Error('订单未满足优惠券使用条件')
  const discount = coupon?.off ?? 0
  return { lines, subtotal, discount, total: subtotal - discount }
}

export type Action =
  | { type: 'quantity'; id: string; delta: number }
  | { type: 'coupon'; code: string }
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
    const active = coupons.find((c) => c.code === shop.coupon)
    const coupon =
      active && quote(cart).subtotal >= active.minimum ? active.code : ''
    return { ...shop, cart, coupon }
  }
  if (action.type === 'coupon') {
    quote(shop.cart, action.code)
    return { ...shop, coupon: action.code }
  }
  if (action.type === 'create') {
    if (shop.orders.some((order) => order.id === action.id))
      throw new Error('订单号已存在')
    const bill = quote(shop.cart, shop.coupon)
    if (!bill.lines.length) throw new Error('请先添加商品')
    for (const item of products) {
      if ((shop.cart[item.id] ?? 0) > remaining(item, shop.orders))
        throw new Error('库存不足')
    }
    const order: Order = {
      ...bill,
      id: action.id,
      created: action.created,
      coupon: shop.coupon,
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
    refund: action.type === 'refund' ? order.subtotal : 0,
  }
  return {
    ...shop,
    orders: shop.orders.map((entry) =>
      entry.id === action.id ? changed : entry,
    ),
  }
}
