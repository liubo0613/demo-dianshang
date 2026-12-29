import type { Order } from './shop'

export type ReportPeriod = 'all' | 'today'
export function summarizeOrders(orders: Order[], period: ReportPeriod, now = new Date()) {
  const reportDay = now.toDateString()
  const included = orders.filter((order) => period === 'all' || new Date(order.created).toDateString() === reportDay)
  const paid = included.filter((order) => order.status === 'paid' || order.status === 'refunded')
  const collected = paid.reduce((sum, order) => sum + order.total, 0)
  const refunded = paid.reduce((sum, order) => sum + order.refund, 0)
  return {
    orders: included.length,
    collected,
    refunded,
    net: collected - refunded,
    average: paid.length ? Math.round(collected / paid.length) : 0,
  }
}
