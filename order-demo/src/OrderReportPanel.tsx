import { useEffect, useState } from 'react'
import { money, type Order } from './shop'
import { summarizeOrders, type ReportPeriod } from './orderReport'

export function OrderReport({ orders }: { orders: Order[] }) {
  const [period, setPeriod] = useState<ReportPeriod>('all')
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (period !== 'today') return

    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const timer = window.setTimeout(() => setNow(new Date()), nextMidnight.getTime() - Date.now())
    return () => window.clearTimeout(timer)
  }, [period, now])

  const report = summarizeOrders(orders, period, now)
  return (
    <section aria-label="订单经营概览">
      <h2>订单经营概览</h2>
      <label htmlFor="report-period">统计周期 </label>
      <select id="report-period" value={period} onChange={(event) => {
        setPeriod(event.target.value as ReportPeriod)
        setNow(new Date())
      }}>
        <option value="all">全部时间</option>
        <option value="today">今天</option>
      </select>
      <dl>
        <dt>订单数</dt><dd>{report.orders}</dd>
        <dt>累计实收</dt><dd>¥{money(report.collected)}</dd>
        <dt>累计退款</dt><dd>¥{money(report.refunded)}</dd>
        <dt>净收入</dt><dd>¥{money(report.net)}</dd>
        <dt>平均实付</dt><dd>¥{money(report.average)}</dd>
      </dl>
    </section>
  )
}
