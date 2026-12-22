import type { Order } from './shop'

export type ReportPeriod = 'all' | 'today'
export function summarizeOrders(orders: Order[], period: ReportPeriod, now = new Date()) {
  const reportDay = now.toISOString().slice(0, 10)
  const included = orders.filter((order) => period === 'all' || order.created.slice(0, 10) === reportDay)
  const paid = included.filter((order) => order.status === 'paid' || order.status === 'refunded')
  const collected = paid.reduce((sum, order) => sum + order.subtotal, 0)
  const refunded = paid.reduce((sum, order) => sum + order.refund, 0)
  return {
    orders: included.length,
    collected,
    refunded,
    net: collected - refunded,
    average: paid.length ? Math.round(collected / included.length) : 0,
  }
}
