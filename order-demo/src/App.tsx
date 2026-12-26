import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowDownUp,
  ArrowRight,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Database,
  Grid2X2,
  Layers3,
  Menu,
  Minus,
  Package,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Tag,
  Ticket,
  X,
} from 'lucide-react'
import {
  coupons,
  emptyShop,
  labels,
  money,
  products,
  quote,
  remaining,
  updateShop,
  type Action,
  type Order,
  type Shop,
  type Status,
} from './shop'

const pages = [
  { name: '商品目录', icon: Grid2X2 },
  { name: '订单管理', icon: ReceiptText },
  { name: '优惠券', icon: Ticket },
] as const
type Page = (typeof pages)[number]['name']
const categories = ['全部商品', ...new Set(products.map((p) => p.category))]
const storageKey = 'wuxu-order-demo-v1'

function restore(): Shop {
  try {
    const raw = sessionStorage.getItem(storageKey)
    if (raw) {
      const shop = JSON.parse(raw)
      if (
        Array.isArray(shop.orders) &&
        shop.cart &&
        typeof shop.coupon === 'string'
      ) {
        quote(shop.cart, shop.coupon)
        return shop
      }
    }
  } catch {
    /* A fresh session also works when browser storage is unavailable. */
  }
  return emptyShop()
}

function Dialog({
  title,
  children,
  onClose,
  drawer = false,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  drawer?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={drawer ? 'drawer' : 'confirm'}
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const rect = e.currentTarget.getBoundingClientRect()
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            onClose()
        }
      }}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <button className="icon" onClick={onClose} aria-label="关闭">
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  )
}

function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <Package size={34} strokeWidth={1.4} />
      <h3>{title}</h3>
      {children}
    </div>
  )
}

export function App() {
  const [shop, setShop] = useState(restore)
  const [page, setPage] = useState<Page>('商品目录')
  const [category, setCategory] = useState('全部商品')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('default')
  const [orderFilter, setOrderFilter] = useState<Status | ''>('')
  const [orderQuery, setOrderQuery] = useState('')
  const [minimumOrderAmount, setMinimumOrderAmount] = useState('')
  const [maximumOrderAmount, setMaximumOrderAmount] = useState('')
  const [cartOpen, setCartOpen] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const [confirm, setConfirm] = useState<{
    order: Order
    type: 'pay' | 'cancel' | 'refund'
  } | null>(null)
  const [message, setMessage] = useState('')
  const [storageFailed, setStorageFailed] = useState(false)
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(shop))
    } catch {
      setStorageFailed(true)
    }
  }, [shop])
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 2800)
    return () => clearTimeout(timer)
  }, [message])
  function act(action: Action, notice = '') {
    try {
      setShop(updateShop(shop, action))
      setMessage(notice)
      return true
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '操作失败')
      return false
    }
  }
  const navigate = (next: Page) => {
    setPage(next)
    setNavOpen(false)
  }
  const bill = quote(shop.cart, shop.coupon)
  const count = bill.lines.reduce((sum, line) => sum + line.quantity, 0)
  const filtered = products.filter(
    (p) =>
      (category === '全部商品' || category === p.category) &&
      (p.name + p.id + p.detail)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  )
  if (sort !== 'default')
    filtered.sort((a, b) =>
      sort === 'low' ? a.price - b.price : b.price - a.price,
    )
  const orderKeyword = orderQuery.trim().toLowerCase()
  const minimumOrderCents =
    minimumOrderAmount === '' ? 0 : Math.round(Number(minimumOrderAmount) * 100)
  const maximumOrderCents =
    maximumOrderAmount === '' ? Infinity : Math.round(Number(maximumOrderAmount) * 100)
  const hasOrderFilters = Boolean(
    orderFilter || orderKeyword || minimumOrderAmount || maximumOrderAmount,
  )
  const shownOrders = shop.orders.filter((order) => {
    const matchesKeyword =
      order.id.toLowerCase().includes(orderKeyword) ||
      order.lines.some((line) => line.name.toLowerCase().includes(orderKeyword))
    return (
      (!orderFilter || order.status === orderFilter) &&
      matchesKeyword &&
      order.total >= minimumOrderCents &&
      order.total <= maximumOrderCents
    )
  })
  const actionNames = {
    pay: '模拟支付',
    cancel: '取消订单',
    refund: '申请退款',
  }
  const intro = {
    商品目录: '浏览在售商品，选择商品加入订单。',
    订单管理: '查看订单明细，处理模拟支付、取消与退款。',
    优惠券: '查看可用优惠，在创建订单时选择使用。',
  }
  function create() {
    const id = 'WX-' + String(shop.orders.length + 1).padStart(6, '0')
    if (
      act(
        { type: 'create', id, created: new Date().toISOString() },
        '订单已创建',
      )
    ) {
      setCartOpen(false)
      setOrderFilter('')
      setOrderQuery('')
      setMinimumOrderAmount('')
      setMaximumOrderAmount('')
      navigate('订单管理')
    }
  }
  return (
    <div className="app">
      {navOpen && (
        <button
          className="scrim"
          aria-label="关闭导航"
          onClick={() => setNavOpen(false)}
        />
      )}
      <aside className={navOpen ? 'sidebar open' : 'sidebar'}>
        <div className="brand">
          <span className="brand-mark">
            <Layers3 size={26} strokeWidth={2.4} />
          </span>
          <div>
            <strong>
              物序<span> / WUXU</span>
            </strong>
            <small>订单管理工作台</small>
          </div>
        </div>
        <div className="nav-label">工作台</div>
        <nav aria-label="主导航">
          {pages.map(({ name, icon: Icon }) => (
            <button
              key={name}
              aria-current={page === name ? 'page' : undefined}
              className={page === name ? 'nav-item active' : 'nav-item'}
              onClick={() => navigate(name)}
            >
              <Icon size={18} />
              {name}
              {page === name && <ChevronRight size={14} />}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="db-icon">
            <Database size={17} />
          </div>
          <div>
            <strong>本地工作区</strong>
            <small>
              {storageFailed ? '当前使用临时内存' : '数据保存在当前标签页'}
            </small>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="crumb">
            <button
              className="mobile-menu icon"
              aria-label="打开导航"
              onClick={() => setNavOpen(true)}
            >
              <Menu size={19} />
            </button>
            <Box size={16} />
            <span>工作台</span>
            <ChevronRight size={13} />
            <b>{page}</b>
          </div>
          <div className="env">
            <span className="live-dot" />
            模拟环境
          </div>
        </header>
        <main>
          <div className="page-head">
            <div>
              <h1>{page}</h1>
              <p>{intro[page]}</p>
            </div>
            <button
              className="primary basket"
              onClick={() => setCartOpen(true)}
            >
              <ShoppingBag size={17} />
              订单篮<span>{count}</span>
            </button>
          </div>
          {page === '商品目录' && (
            <>
              <div className="metrics">
                {[
                  {
                    label: '在售商品',
                    value: products.length,
                    unit: '款',
                    icon: Package,
                  },
                  {
                    label: '商品分类',
                    value: categories.length - 1,
                    unit: '类',
                    icon: Tag,
                  },
                  {
                    label: '可用库存',
                    value: products.reduce(
                      (n, p) => n + remaining(p, shop.orders),
                      0,
                    ),
                    unit: '件',
                    icon: Layers3,
                  },
                ].map(({ label, value, unit, icon: Icon }) => (
                  <div key={label} className="metric">
                    <div className="metric-icon">
                      <Icon size={19} />
                    </div>
                    <div>
                      <small>{label}</small>
                      <strong>
                        {value}
                        <i>{unit}</i>
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
              <div className="catalog-tools">
                <div className="tabs" aria-label="商品分类">
                  {categories.map((c) => (
                    <button
                      key={c}
                      aria-pressed={category === c}
                      className={category === c ? 'selected' : ''}
                      onClick={() => setCategory(c)}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div className="search">
                  <Search size={16} />
                  <input
                    aria-label="搜索商品"
                    placeholder="搜索商品或编号"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="results">
                <span>
                  共 <b>{filtered.length}</b> 款商品
                </span>
                <div className="sort">
                  <ArrowDownUp size={14} />
                  <select
                    aria-label="商品排序"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="default">默认排序</option>
                    <option value="low">价格从低到高</option>
                    <option value="high">价格从高到低</option>
                  </select>
                  <ChevronDown size={12} />
                </div>
              </div>
              <div className="product-grid">
                {filtered.map((p) => {
                  const stock = remaining(p, shop.orders)
                  return (
                    <article className="card" key={p.id}>
                      <div className="photo">
                        <img
                          src={'/products/' + p.image + '.webp'}
                          alt={p.name}
                        />
                        <span className="sku">{p.id}</span>
                      </div>
                      <div className="card-body">
                        <div className="card-meta">
                          <span>{p.category}</span>
                          <span>
                            <i className={stock ? 'live-dot' : 'dead-dot'} />
                            库存 {stock}
                          </span>
                        </div>
                        <h2>{p.name}</h2>
                        <p>{p.detail}</p>
                        <div className="card-bottom">
                          <strong className="price">
                            <small>¥</small>
                            {p.price / 100}
                            <em>.00</em>
                          </strong>
                          <button
                            className="add"
                            aria-label={'添加' + p.name}
                            disabled={(shop.cart[p.id] ?? 0) >= stock}
                            onClick={() =>
                              act(
                                { type: 'quantity', id: p.id, delta: 1 },
                                p.name + '已加入订单篮',
                              )
                            }
                          >
                            <Plus size={17} />
                          </button>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
              {!filtered.length && (
                <Empty title="没有匹配的商品">
                  <button
                    className="secondary"
                    onClick={() => {
                      setSearch('')
                      setCategory('全部商品')
                    }}
                  >
                    清除筛选
                  </button>
                </Empty>
              )}
            </>
          )}
          {page === '优惠券' && (
            <div className="coupon-grid">
              {coupons.map((c) => (
                <article className="coupon-card" key={c.code}>
                  <Ticket size={26} />
                  <strong>¥{c.off / 100}</strong>
                  <h2>{c.name}</h2>
                  <p>商品小计满 ¥{c.minimum / 100} 可用，每单限用一张</p>
                  <code>{c.code}</code>
                </article>
              ))}
            </div>
          )}
          {page === '订单管理' && (
            <>
              <div className="order-tools">
                <SlidersHorizontal size={16} />
                <label htmlFor="order-filter">订单状态</label>
                <select
                  id="order-filter"
                  value={orderFilter}
                  onChange={(e) =>
                    setOrderFilter(e.target.value as Status | '')
                  }
                >
                  <option value="">全部状态</option>
                  {Object.entries(labels).map(([s, l]) => (
                    <option key={s} value={s}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div className="order-tools">
                <Search size={16} aria-hidden="true" />
                <label htmlFor="order-query">搜索订单</label>
                <input
                  id="order-query"
                  type="search"
                  placeholder="订单号或商品名"
                  value={orderQuery}
                  onChange={(event) => setOrderQuery(event.target.value)}
                />
                <label htmlFor="order-minimum">最低金额（元）</label>
                <input
                  id="order-minimum"
                  type="number"
                  min="0"
                  step="0.01"
                  value={minimumOrderAmount}
                  onChange={(event) => setMinimumOrderAmount(event.target.value)}
                />
                <label htmlFor="order-maximum">最高金额（元）</label>
                <input
                  id="order-maximum"
                  type="number"
                  min="0"
                  step="0.01"
                  value={maximumOrderAmount}
                  onChange={(event) => setMaximumOrderAmount(event.target.value)}
                />
                {hasOrderFilters && (
                  <button
                    className="secondary"
                    onClick={() => {
                      setOrderFilter('')
                      setOrderQuery('')
                      setMinimumOrderAmount('')
                      setMaximumOrderAmount('')
                    }}
                  >
                    清除筛选
                  </button>
                )}
              </div>
              {!shownOrders.length && (
                <Empty title={hasOrderFilters ? '没有符合条件的订单' : '暂无订单'}>
                  <button
                    className="secondary"
                    onClick={() => navigate('商品目录')}
                  >
                    浏览商品 <ArrowRight size={15} />
                  </button>
                </Empty>
              )}
              {shownOrders.map((order) => (
                <article className="order-card" key={order.id}>
                  <div className="order-head">
                    <strong>{order.id}</strong>
                    <span className={'status ' + order.status}>
                      {labels[order.status]}
                    </span>
                  </div>
                  <small>
                    {new Date(order.created).toLocaleString('zh-CN', {
                      hour12: false,
                    })}
                  </small>
                  {order.lines.map((line) => (
                    <div className="order-line" key={line.id}>
                      <span>
                        {line.name} × {line.quantity}
                      </span>
                      <b>¥{money(line.price * line.quantity)}</b>
                    </div>
                  ))}
                  <div className="order-summary">
                    <div>
                      商品小计 ¥{money(order.subtotal)}
                      {order.coupon && (
                        <span>
                          {' '}
                          · {order.coupon} −¥{money(order.discount)}
                        </span>
                      )}
                    </div>
                    <strong>订单金额 ¥{money(order.total)}</strong>
                  </div>
                  {order.status === 'refunded' && (
                    <p className="refund">
                      <CircleCheck size={16} />
                      已模拟退还 ¥{money(order.refund)}
                    </p>
                  )}
                  {(order.status === 'pending' || order.status === 'paid') && (
                    <div className="order-actions">
                      {(order.status === 'pending'
                        ? (['cancel', 'pay'] as const)
                        : (['refund'] as const)
                      ).map((type) => (
                        <button
                          key={type}
                          className={type === 'pay' ? 'primary' : 'secondary'}
                          onClick={() => setConfirm({ order, type })}
                        >
                          {actionNames[type]}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </>
          )}
        </main>
      </div>
      {cartOpen && (
        <Dialog drawer title="订单篮" onClose={() => setCartOpen(false)}>
          {!count ? (
            <Empty title="订单篮为空">
              <button
                className="secondary"
                onClick={() => {
                  setCartOpen(false)
                  navigate('商品目录')
                }}
              >
                前往商品目录
              </button>
            </Empty>
          ) : (
            <>
              <div className="drawer-scroll">
                {bill.lines.map((line) => {
                  const p = products.find((item) => item.id === line.id)!
                  return (
                    <div className="cart-line" key={p.id}>
                      <img src={'/products/' + p.image + '.webp'} alt="" />
                      <div>
                        <h3>{line.name}</h3>
                        <p>¥{money(p.price)}</p>
                        <div className="stepper">
                          <button
                            aria-label={'减少' + p.name}
                            onClick={() =>
                              act({ type: 'quantity', id: p.id, delta: -1 })
                            }
                          >
                            <Minus size={13} />
                          </button>
                          <b>{line.quantity}</b>
                          <button
                            aria-label={'增加' + p.name}
                            disabled={
                              line.quantity >= remaining(p, shop.orders)
                            }
                            onClick={() =>
                              act({ type: 'quantity', id: p.id, delta: 1 })
                            }
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="checkout">
                <label htmlFor="coupon">
                  <Ticket size={16} />
                  优惠券
                </label>
                <select
                  id="coupon"
                  value={shop.coupon}
                  onChange={(e) =>
                    act({ type: 'coupon', code: e.target.value })
                  }
                >
                  <option value="">不使用优惠券</option>
                  {coupons.map((c) => (
                    <option
                      key={c.code}
                      value={c.code}
                      disabled={bill.subtotal < c.minimum}
                    >
                      {c.name} · 满{c.minimum / 100}减{c.off / 100}
                    </option>
                  ))}
                </select>
                <div>
                  <span>商品小计</span>¥{money(bill.subtotal)}
                </div>
                <div>
                  <span>优惠金额</span>−¥{money(bill.discount)}
                </div>
                <div className="total">
                  <b>应付合计</b>
                  <strong>¥{money(bill.total)}</strong>
                </div>
                <button className="primary fill" onClick={create}>
                  创建订单 <ArrowRight size={16} />
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
      {confirm && (
        <Dialog
          title={actionNames[confirm.type]}
          onClose={() => setConfirm(null)}
        >
          <p className="confirm-text">
            {confirm.type === 'cancel'
              ? '取消后将释放该订单占用的库存。'
              : confirm.type === 'pay'
                ? '本次模拟支付金额为 ¥' + money(confirm.order.total) + '。'
                : '将按实付金额模拟全额退款 ¥' +
                  money(confirm.order.total) +
                  '，并恢复库存。'}
          </p>
          <div className="dialog-actions">
            <button className="secondary" onClick={() => setConfirm(null)}>
              返回
            </button>
            <button
              className="primary"
              onClick={() => {
                act(
                  { type: confirm.type, id: confirm.order.id },
                  '订单状态已更新',
                )
                setConfirm(null)
              }}
            >
              确认
              {confirm.type === 'refund'
                ? '退款'
                : confirm.type === 'pay'
                  ? '支付'
                  : '取消'}
            </button>
          </div>
        </Dialog>
      )}
      <div className={message ? 'toast visible' : 'toast'} role="status">
        {message && (
          <>
            <Check size={16} />
            {message}
          </>
        )}
      </div>
    </div>
  )
}
