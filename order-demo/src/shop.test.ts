import { describe, expect, it } from 'vitest'
import {
  couponDiscount,
  decodeShop,
  emptyShop,
  products,
  quote,
  remaining,
  updateShop,
  type Shop,
} from './shop'

const [lamp, tote, mug] = products
const create = {
  type: 'create',
  id: 'WX-000001',
  created: '2026-01-01T00:00:00Z',
} as const
function basket(): Shop {
  const shop = updateShop(emptyShop(), {
    type: 'quantity',
    id: lamp.id,
    delta: 1,
  })
  return updateShop(shop, { type: 'coupon', kind: '日常', code: 'DAILY20' })
}
const pending = () => updateShop(basket(), create)
const paid = () => updateShop(pending(), { type: 'pay', id: create.id })

describe('商品与优惠', () => {
  it('以整数分结算多种商品', () => {
    expect(quote({ [lamp.id]: 1, [tote.id]: 2 }, ['SELECT50'])).toMatchObject({
      subtotal: 52700,
      discount: 5000,
      total: 47700,
    })
  })
  it('在满减门槛处可用，低于门槛拒绝使用', () => {
    expect(quote({ 'WX-006': 1 }, ['DAILY20']).total).toBe(17900)
    expect(quote({ [tote.id]: 1, [mug.id]: 1 }, ['DAILY20']).total).toBe(19800)
    expect(() => quote({ [mug.id]: 2 }, ['DAILY20'])).toThrow('优惠券')
  })
  it('拒绝无效优惠码与商品', () => {
    expect(() => quote({ [lamp.id]: 1 }, ['UNKNOWN'])).toThrow()
    expect(() => quote({ missing: 1 })).toThrow()
  })
  it('只接受不同类型，拒绝同券重复和同类不同券', () => {
    const cart = { [lamp.id]: 2 }
    expect(quote(cart, ['DAILY20', 'SELECT50', 'SALE80'])).toMatchObject({
      subtotal: 53800, discount: 15000, total: 38800,
    })
    for (const codes of [['DAILY20', 'DAILY20'], ['DAILY20', 'DAILY35']])
      expect(() => quote(cart, codes)).toThrow('同类型')
  })
  it.each([8000, 9000])('累计优惠达到或超过小计时保留一分：%i', (off) => {
    expect(couponDiscount(10000, [
      { code: 'a', name: 'a', type: '日常', minimum: 10000, off: 2000 },
      { code: 'b', name: 'b', type: '活动', minimum: 10000, off },
    ])).toBe(9999)
  })
  it('替换、撤销和降档各自不影响仍然有效的券，下单后清空选择', () => {
    let shop: Shop = { ...emptyShop(), cart: { [lamp.id]: 2 } }
    shop = updateShop(shop, { type: 'coupon', kind: '日常', code: 'DAILY35' })
    shop = updateShop(shop, { type: 'coupon', kind: '活动', code: 'SELECT50' })
    shop = updateShop(shop, { type: 'coupon', kind: '大促', code: 'SALE80' })
    shop = updateShop(shop, { type: 'coupon', kind: '日常', code: 'DAILY20' })
    const order = updateShop(shop, create)
    expect(order.couponCodes).toEqual([])
    expect(order.orders[0].couponCodes).toEqual(shop.couponCodes)
    expect(order.orders[0].total).toBe(38800)
    shop = updateShop(shop, { type: 'coupon', kind: '大促', code: '' })
    expect(shop.couponCodes).toEqual(['SELECT50', 'DAILY20'])
    shop = updateShop(shop, { type: 'quantity', id: lamp.id, delta: -1 })
    expect(shop.couponCodes).toEqual(['DAILY20'])
  })
  it('升级旧会话时保留购物篮选择和历史订单金额', () => {
    const historical = { ...pending().orders[0], couponCodes: undefined, coupon: 'DAILY20' }
    const shop = decodeShop(JSON.stringify({ cart: { [lamp.id]: 1 }, coupon: 'DAILY20', orders: [historical] }))
    expect(shop.couponCodes).toEqual(['DAILY20'])
    expect(shop.orders[0]).toMatchObject({ couponCodes: ['DAILY20'], total: 24900 })
    expect(decodeShop(JSON.stringify(shop))).toEqual(shop)
  })
  it.each([0, -1, 0.5, NaN, Infinity, lamp.stock + 1])(
    '拒绝非法数量 %s',
    (quantity) => {
      expect(() => quote({ [lamp.id]: quantity })).toThrow()
    },
  )
  it('减量不再满足门槛时移除已选优惠券', () => {
    let shop = updateShop(emptyShop(), {
      type: 'quantity',
      id: tote.id,
      delta: 2,
    })
    shop = updateShop(shop, { type: 'coupon', kind: '日常', code: 'DAILY20' })
    shop = updateShop(shop, { type: 'quantity', id: tote.id, delta: -1 })
    expect(shop.couponCodes).toEqual([])
    expect(quote(shop.cart, shop.couponCodes).total).toBe(tote.price)
  })
})
describe('订单生命周期与库存', () => {
  it('拒绝空订单', () =>
    expect(() => updateShop(emptyShop(), create)).toThrow('添加商品'))
  it('下单保留金额快照，清空订单篮并预占库存', () => {
    const before = basket()
    const shop = updateShop(before, create)
    expect(before.orders).toEqual([])
    expect(shop.cart).toEqual({})
    expect(shop.couponCodes).toEqual([])
    expect(shop.orders[0]).toMatchObject({
      status: 'pending',
      total: 24900,
      discount: 2000,
    })
    expect(remaining(lamp, shop.orders)).toBe(lamp.stock - 1)
  })
  it('拒绝重复订单号和超过剩余库存的请求', () => {
    const shop = pending()
    expect(() => updateShop(shop, create)).toThrow('订单号已存在')
    expect(() =>
      updateShop(shop, { type: 'quantity', id: lamp.id, delta: lamp.stock }),
    ).toThrow('库存')
    expect(() =>
      updateShop(
        { ...shop, cart: { [lamp.id]: lamp.stock } },
        { ...create, id: 'other' },
      ),
    ).toThrow('库存')
  })
  it('取消未支付订单，库存只恢复一次', () => {
    const cancelled = updateShop(pending(), { type: 'cancel', id: create.id })
    expect(cancelled.orders[0].status).toBe('cancelled')
    expect(remaining(lamp, cancelled.orders)).toBe(lamp.stock)
    expect(() =>
      updateShop(cancelled, { type: 'cancel', id: create.id }),
    ).toThrow()
    expect(() =>
      updateShop(cancelled, { type: 'pay', id: create.id }),
    ).toThrow()
  })
  it('模拟支付后按优惠后实付金额退款一次', () => {
    const shop = paid()
    expect(remaining(lamp, shop.orders)).toBe(lamp.stock - 1)
    const refunded = updateShop(shop, { type: 'refund', id: create.id })
    expect(refunded.orders[0]).toMatchObject({
      status: 'refunded',
      refund: 24900,
    })
    expect(remaining(lamp, refunded.orders)).toBe(lamp.stock)
    expect(() =>
      updateShop(refunded, { type: 'refund', id: create.id }),
    ).toThrow()
  })
  it('拒绝未支付退款、已支付取消、重复支付和不存在的订单', () => {
    expect(() =>
      updateShop(pending(), { type: 'refund', id: create.id }),
    ).toThrow()
    expect(() =>
      updateShop(paid(), { type: 'cancel', id: create.id }),
    ).toThrow()
    expect(() => updateShop(paid(), { type: 'pay', id: create.id })).toThrow()
    expect(() =>
      updateShop(emptyShop(), { type: 'pay', id: 'missing' }),
    ).toThrow()
  })
})
