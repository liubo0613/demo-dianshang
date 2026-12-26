import { expect, test, type Page } from '@playwright/test'

async function createOrder(page: Page, coupon = false) {
  await page.goto('/')
  await page.getByRole('button', { name: '添加蘑菇桌灯', exact: true }).click()
  await page.getByRole('button', { name: /订单篮/ }).click()
  const basket = page.getByRole('dialog', { name: '订单篮' })
  if (coupon) {
    await basket.getByLabel('优惠券').selectOption('DAILY20')
    await expect(basket.locator('.total')).toContainText('¥249.00')
  }
  await basket.getByRole('button', { name: '创建订单' }).click()
  await expect(page.getByRole('heading', { name: '订单管理' })).toBeVisible()
  await expect(page.locator('.status')).toHaveText('待支付')
}

test('分类、搜索、排序与空结果恢复', async ({ page }) => {
  await page.goto('/')
  const cards = page.getByRole('article')
  await expect(cards).toHaveCount(6)
  await page.getByRole('button', { name: '家居生活', exact: true }).click()
  await expect(cards).toHaveCount(2)
  await page.getByLabel('商品排序').selectOption('low')
  await expect(cards.first()).toContainText('釉面陶瓷马克杯')
  await page.getByLabel('搜索商品').fill('WX-001')
  await expect(cards).toHaveCount(1)
  await page.getByLabel('搜索商品').fill('不存在的商品')
  await page.getByRole('button', { name: '清除筛选' }).click()
  await expect(cards).toHaveCount(6)
  await expect(page.locator('.photo img').first()).toHaveJSProperty(
    'naturalWidth',
    512,
  )
})

test('优惠下单、模拟支付、全额退款及刷新恢复', async ({ page }) => {
  await createOrder(page, true)
  await page.getByRole('button', { name: '模拟支付' }).click()
  await page.getByRole('button', { name: '确认支付' }).click()
  await expect(page.locator('.status')).toHaveText('已支付')
  await page.getByRole('button', { name: '申请退款' }).click()
  await page.getByRole('button', { name: '确认退款' }).click()
  await expect(page.locator('.status')).toHaveText('已退款')
  await page.reload()
  await expect(page.getByRole('article').first()).toContainText('库存 16')
  await page.getByRole('button', { name: '订单管理', exact: true }).click()
  await expect(page.getByText('已模拟退还 ¥249.00')).toBeVisible()
  await expect(page.getByRole('button', { name: '申请退款' })).toHaveCount(0)
})

test('取消待支付订单后释放库存，状态筛选生效', async ({ page }) => {
  await createOrder(page)
  await page.getByRole('button', { name: '商品目录', exact: true }).click()
  await expect(page.getByRole('article').first()).toContainText('库存 15')
  await page.getByRole('button', { name: '订单管理', exact: true }).click()
  await page.getByRole('button', { name: '取消订单' }).click()
  await page.getByRole('button', { name: '确认取消' }).click()
  await expect(page.locator('.status')).toHaveText('已取消')
  await page.getByLabel('订单状态').selectOption('pending')
  await expect(page.getByRole('heading', { name: '没有符合条件的订单' })).toBeVisible()
  await page.getByRole('button', { name: '商品目录', exact: true }).click()
  await expect(page.getByRole('article').first()).toContainText('库存 16')
})

test('按优惠后金额筛选，创建订单后清除筛选', async ({ page }) => {
  await createOrder(page, true)
  const minimum = page.getByLabel('最低金额（元）')
  const maximum = page.getByLabel('最高金额（元）')
  const query = page.getByLabel('搜索订单')
  const status = page.getByLabel('订单状态')

  await minimum.fill('249')
  await maximum.fill('249')
  await expect(page.getByText('WX-000001', { exact: true })).toBeVisible()
  await maximum.fill('')
  await minimum.fill('250')
  await expect(page.getByRole('heading', { name: '没有符合条件的订单' })).toBeVisible()

  await maximum.fill('250')
  await query.fill('WX-000001')
  await status.selectOption('paid')
  await page.getByRole('button', { name: '商品目录', exact: true }).click()
  await page.getByRole('button', { name: '添加蘑菇桌灯', exact: true }).click()
  await page.getByRole('button', { name: /订单篮/ }).click()
  await page.getByRole('button', { name: '创建订单' }).click()

  await expect(page.getByText('WX-000002', { exact: true })).toBeVisible()
  await expect(query).toHaveValue('')
  await expect(minimum).toHaveValue('')
  await expect(maximum).toHaveValue('')
  await expect(status).toHaveValue('')
})

test('移动端查看优惠券，减量后优惠失效并可清空订单篮', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: '打开导航' }).click()
  await page.getByRole('button', { name: '优惠券', exact: true }).click()
  await expect(page.getByText('SELECT50')).toBeVisible()
  await page.getByRole('button', { name: '打开导航' }).click()
  await page.getByRole('button', { name: '商品目录', exact: true }).click()
  await page.getByRole('button', { name: '添加日常帆布托特包' }).click()
  await page.getByRole('button', { name: /订单篮/ }).click()
  await page.getByRole('button', { name: '增加日常帆布托特包' }).click()
  await page.getByLabel('优惠券', { exact: true }).selectOption('DAILY20')
  await page.getByRole('button', { name: '减少日常帆布托特包' }).click()
  await expect(page.getByLabel('优惠券', { exact: true })).toHaveValue('')
  await expect(page.locator('.total')).toContainText('¥129.00')
  await page.getByRole('button', { name: '减少日常帆布托特包' }).click()
  await expect(page.getByRole('heading', { name: '订单篮为空' })).toBeVisible()
})
