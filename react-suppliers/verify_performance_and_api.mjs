// Comprehensive Forensic Verification & Performance Benchmark Suite for PharmaCare React NC
import assert from 'assert'
import fs from 'fs'
import path from 'path'

// Setup Node mock localStorage
const storage = {}
global.localStorage = {
  getItem: (key) => storage[key] || null,
  setItem: (key, val) => { storage[key] = String(val) },
  removeItem: (key) => { delete storage[key] },
  clear: () => { Object.keys(storage).forEach(k => delete storage[k]) }
}

function walkJsx(dir) {
  let results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results = results.concat(walkJsx(full))
    } else if (entry.name.endsWith('.jsx')) {
      results.push(full)
    }
  }
  return results
}

async function runTests() {
  console.log('🧪 Starting Comprehensive Forensic Verification & Performance Benchmark...\n')

  const api = await import('./src/api.js')
  const { escapeHtml } = await import('./src/utils/sanitize.js')
  const { ICON_PATHS, getIconDataUri, FALLBACK_IMAGE_DATA_URI } = await import('./src/utils/iconRegistry.js')
  const { formatCsvCell, buildCsvContent, exportToCsvFile } = await import('./src/utils/csv.js')

  // 1. Initial Load Test
  console.log('Test 1: Verify Initial Seeding and Memory Cache Load')
  const suppliersRes = await api.getSuppliers()
  assert(Array.isArray(suppliersRes.items) && suppliersRes.items.length > 0, 'Suppliers should be initialized with mock data')
  console.log(`✓ Initial suppliers seeded: ${suppliersRes.items.length} records`)

  const medicines = await api.getMedicines()
  assert(Array.isArray(medicines) && medicines.length > 0, 'Medicines should be initialized')
  console.log(`✓ Initial medicines seeded: ${medicines.length} records`)

  const treasury = await api.getTreasuryData()
  assert(treasury && typeof treasury.balance === 'number', 'Treasury initialized with balance')
  console.log(`✓ Treasury seeded with balance: ${treasury.balance} SAR`)

  const staff = await api.getStaff()
  assert(Array.isArray(staff) && staff.length > 0, 'Staff seeded')
  console.log(`✓ Staff seeded: ${staff.length} members`)

  const returns = await api.getReturns()
  assert(Array.isArray(returns.items) && returns.items.length > 0, 'Returns seeded')
  console.log(`✓ Returns seeded: ${returns.items.length} records`)

  // 2. Performance Benchmark: In-Memory Cache vs Repeated JSON Deserialization
  console.log('\nTest 2: Benchmarking In-Memory Cache Read Performance (10,000 iterations)')
  const startTime = performance.now()
  for (let i = 0; i < 10000; i++) {
    await api.getMedicines()
  }
  const endTime = performance.now()
  const totalDuration = endTime - startTime
  const avgPerCall = (totalDuration / 10000).toFixed(4)
  console.log(`✓ 10,000 cached reads completed in ${totalDuration.toFixed(2)} ms`)
  console.log(`✓ Average latency per read: ${avgPerCall} ms`)

  const rawJson = storage['medicines_v1']
  const jsonStart = performance.now()
  for (let i = 0; i < 10000; i++) {
    JSON.parse(rawJson)
  }
  const jsonEnd = performance.now()
  const rawJsonDuration = jsonEnd - jsonStart
  const speedup = (rawJsonDuration / totalDuration).toFixed(2)
  console.log(`ℹ Raw JSON.parse for same 10,000 reads: ${rawJsonDuration.toFixed(2)} ms`)
  console.log(`🚀 In-memory cache speedup: ${speedup}x faster than repetitive JSON.parse`)

  // 3. Write-Through Sync and State Consistency Test
  console.log('\nTest 3: Add Supplier and Verify Memory Cache & LocalStorage Consistency')
  const newSupplier = {
    name: 'مؤسسة الأمل الطبية الجديدة',
    city: 'الدمام',
    contact: 'خالد السعيد',
    phone: '0555123456',
    balance: '15,000.00 ر.س',
    category: 'أدوية',
    status: 'نشط',
    last: '2026/11/03'
  }
  const created = await api.addSupplier(newSupplier)
  assert(created.id, 'Created supplier must have an ID')

  const updatedSuppliers = await api.getSuppliers({ page: 1, perPage: 100 })
  const found = updatedSuppliers.items.find(s => s.id === created.id)
  assert(found && found.name === newSupplier.name, 'New supplier must be immediately visible in cache')

  const persistedInStorage = JSON.parse(storage['suppliers_v1'])
  const foundInStorage = persistedInStorage.find(s => s.id === created.id)
  assert(foundInStorage, 'New supplier must be persisted in localStorage')
  console.log(`✓ Write-through verified: Created supplier ID ${created.id} synced to memory cache & localStorage`)

  // 4. POS Sale and Live Inventory Stock Deduction Test
  console.log('\nTest 4: Process POS Sale and Verify Automated Stock Deduction & Treasury Update')
  const targetMed = medicines[0]
  const initialStock = targetMed.stock
  const initialTreasury = (await api.getTreasuryData()).balance
  const beforeStats = await api.getLiveDashboardStats()
  const beforeTopEntry = beforeStats.topProducts.find(p => p.medicineId === targetMed.id)
  const beforeSoldQty = beforeTopEntry ? beforeTopEntry.salesCount : 0

  const saleQty = 2
  const saleResult = await api.createSale({
    pharmacist: 'د. أحمد العلي',
    customerName: 'أحمد محمود',
    paymentMethod: 'نقدي',
    subtotal: targetMed.sellingPrice * saleQty,
    vat: 0,
    total: targetMed.sellingPrice * saleQty,
    paidAmount: targetMed.sellingPrice * saleQty,
    changeDue: 0,
    items: [{
      medicineId: targetMed.id,
      name: targetMed.name,
      barcode: targetMed.barcode,
      price: targetMed.sellingPrice,
      quantity: saleQty,
      total: targetMed.sellingPrice * saleQty
    }]
  })
  assert(saleResult && saleResult.invoiceNumber, 'Sale should return invoiceNumber')

  const refreshedMeds = await api.getMedicines()
  const updatedMed = refreshedMeds.find(m => m.id === targetMed.id)
  assert.strictEqual(updatedMed.stock, initialStock - saleQty, 'Stock should be decremented by sale quantity')

  const refreshedTreasury = await api.getTreasuryData()
  assert.strictEqual(refreshedTreasury.balance, initialTreasury + targetMed.sellingPrice * saleQty, 'Treasury balance should increase by sale amount')
  console.log(`✓ POS Sale complete: Invoice ${saleResult.invoiceNumber}, Stock ${initialStock} -> ${updatedMed.stock}, Treasury ${initialTreasury} -> ${refreshedTreasury.balance} SAR`)

  // 5 & 9. Dashboard Live Stats & Real Sales Count Direction Verification
  console.log('\nTest 5: Live Dashboard Aggregations & Real Sales Direction Check')
  const afterStats = await api.getLiveDashboardStats()
  assert(typeof afterStats.netProfit === 'string', 'Stats must calculate netProfit')
  assert(typeof afterStats.netProfitNumeric === 'number' && afterStats.netProfitNumeric > 0, 'Actual gross profit must be positive')
  const afterTopEntry = afterStats.topProducts.find(p => p.medicineId === targetMed.id)
  assert(afterTopEntry, 'Sold medicine must appear in topProducts')
  assert.strictEqual(afterTopEntry.salesCount, beforeSoldQty + saleQty, 'Top product sold count MUST INCREASE after POS sale')
  console.log(`✓ Dashboard Stats verified: Net Profit=${afterStats.netProfit}, ${targetMed.name} sold count ${beforeSoldQty} -> ${afterTopEntry.salesCount} (+${saleQty})`)

  // 6. DOM XSS Escaping Verification (ReceiptModal + sanitize.js)
  console.log('\nTest 6: Verify DOM XSS HTML Escaping Utility & ReceiptModal Integration')
  const payload = `<img src=x onerror="alert('xss')">&<script>evil()</script>`
  const escaped = escapeHtml(payload)
  assert(!escaped.includes('<script>'), 'Must escape script opening tag')
  assert(!escaped.includes('<img'), 'Must escape img opening tag')
  assert(escaped.includes('&lt;img') && escaped.includes('&quot;') && escaped.includes('&#39;') && escaped.includes('&amp;'), 'All 5 XSS chars must be escaped')

  const receiptSrc = fs.readFileSync(path.resolve('./src/components/ReceiptModal.jsx'), 'utf8')
  assert(receiptSrc.includes("import { escapeHtml } from '../utils/sanitize'"), 'ReceiptModal must import escapeHtml')
  assert(receiptSrc.includes('escapeHtml(sale.customerName'), 'ReceiptModal must escape customerName')
  assert(receiptSrc.includes('escapeHtml(item.name)'), 'ReceiptModal must escape item.name')
  console.log('✓ DOM XSS protection verified in sanitize.js and ReceiptModal.jsx')

  // 7. Treasury-Only Returns Reconciliation & Idempotency Guard
  console.log('\nTest 7: Verify Treasury-Only Returns Deduction & Double-Deduction Guard')
  const balBeforeReturn = (await api.getTreasuryData()).balance
  const stockBeforeReturn = (await api.getMedicines())[0].stock

  // 7a. Pending return must NOT deduct treasury
  const pendingRet = await api.addReturn({
    ref: '#RET-TEST-100',
    type: 'مرتجع فاتورة',
    date: '2026/11/20',
    amount: '100.00 ر.س',
    status: 'قيد المراجعة',
    note: 'اختبار خصم الخزينة عند الاعتماد'
  })
  assert.strictEqual(pendingRet.treasuryDeducted, false, 'Pending return must not be deducted yet')
  assert.strictEqual((await api.getTreasuryData()).balance, balBeforeReturn, 'Pending return must not alter treasury balance')

  // 7b. Approving return deducts exactly 100.00 SAR from treasury and does NOT alter medicine stock
  const approvedRet = await api.updateReturn({ ...pendingRet, status: 'مكتمل' })
  assert.strictEqual(approvedRet.treasuryDeducted, true, 'Approved return must be marked treasuryDeducted=true')
  assert.strictEqual((await api.getTreasuryData()).balance, balBeforeReturn - 100, 'Approving return must deduct exactly 100 SAR from treasury')
  assert.strictEqual((await api.getMedicines())[0].stock, stockBeforeReturn, 'Approving return must NOT alter inventory stock (Treasury-only rule)')

  // 7c. Re-editing already completed return must NOT double-deduct
  await api.updateReturn({ ...approvedRet, note: 'تحديث ملاحظة بعد الاعتماد' })
  assert.strictEqual((await api.getTreasuryData()).balance, balBeforeReturn - 100, 'Re-editing completed return must NOT double-deduct treasury')
  console.log(`✓ Treasury-only return verified: Pending (${balBeforeReturn}) -> Approved (${balBeforeReturn - 100}) -> Re-edited (${balBeforeReturn - 100}), Inventory unchanged (${stockBeforeReturn})`)

  // 8. Cache Immutability Under Sorting & Numeric Balance Sorting
  console.log('\nTest 8: Verify Cache Sort Immutability & Numeric Currency Balance Sorting')
  const naturalOrderBefore = (await api.getSuppliers()).items.map(s => s.id)
  const sortedAsc = (await api.getSuppliers({ sortBy: 'balance', sortDir: 'asc' })).items
  const sortedBalances = sortedAsc.map(s => api.parseCurrencyAmount(s.balance))
  for (let i = 1; i < sortedBalances.length; i++) {
    assert(sortedBalances[i] >= sortedBalances[i - 1], `Balances must be numerically sorted ascending: got ${sortedBalances.join(', ')}`)
  }
  const naturalOrderAfter = (await api.getSuppliers()).items.map(s => s.id)
  assert.deepStrictEqual(naturalOrderAfter, naturalOrderBefore, 'Sorting must NOT mutate underlying memoryCache order')
  console.log(`✓ Numeric balance sort verified: [${sortedBalances.join(' <= ')}] with zero memoryCache mutation`)

  // 9. 100% Offline Local SVG Icon Registry Coverage
  console.log('\nTest 9: Verify 100% Local Offline SVG Icon Coverage Across Entire Source Tree')
  const jsxFiles = walkJsx(path.resolve('./src'))
  const usedIcons = new Set()
  for (const file of jsxFiles) {
    const content = fs.readFileSync(file, 'utf8')
    for (const m of content.matchAll(/material-symbols-outlined[^>]*>([^<{]+)</g)) {
      const icon = m[1].trim()
      if (icon) usedIcons.add(icon)
    }
    for (const m of content.matchAll(/icon:\s*'([^']+)'/g)) {
      usedIcons.add(m[1].trim())
    }
  }
  const missingIcons = [...usedIcons].filter(name => !ICON_PATHS[name])
  assert.strictEqual(missingIcons.length, 0, `Missing offline SVG icons in iconRegistry.js: ${missingIcons.join(', ')}`)
  const sampleUri = getIconDataUri('local_shipping')
  assert(sampleUri.startsWith('url("data:image/svg+xml;charset=utf-8,'), 'getIconDataUri must return valid CSS SVG mask URL')
  assert(FALLBACK_IMAGE_DATA_URI.startsWith('data:image/svg+xml;charset=utf-8,'), 'FALLBACK_IMAGE_DATA_URI must be valid SVG data URI')
  console.log(`✓ 100% Offline SVG coverage verified: ${usedIcons.size}/${usedIcons.size} app icons mapped in iconRegistry.js + fallback image URI ready`)

  // 10. 0% Insurance Co-Pay Bug Fix (BUG-04 / CHG-14)
  console.log('\nTest 10: Verify 0% Insurance Co-Pay Credits 0.00 SAR (Not 100%) to Treasury')
  const treasuryBeforeIns = (await api.getTreasuryData()).balance
  const zeroCopaySale = await api.createSale({
    pharmacist: 'د. أحمد العلي',
    customerName: 'مريض تأمين شامل 100%',
    paymentMethod: 'تأمين صحي',
    subtotal: 86.96,
    vat: 13.04,
    total: 100.00,
    paidAmount: 0,
    changeDue: 0,
    items: [{
      medicineId: targetMed.id,
      name: targetMed.name,
      barcode: targetMed.barcode,
      price: 100.00,
      quantity: 1,
      total: 100.00
    }]
  })
  assert.strictEqual(zeroCopaySale.paidAmount, 0, '0% co-pay sale must preserve paidAmount === 0')
  const treasuryAfterIns = (await api.getTreasuryData()).balance
  assert.strictEqual(treasuryAfterIns, treasuryBeforeIns, '0% co-pay insurance sale MUST NOT credit full total to treasury')
  assert(!receiptSrc.includes('sale.paidAmount || sale.total'), 'ReceiptModal must not use truthy || fallback on paidAmount')
  console.log(`✓ 0% insurance co-pay verified: total=100.00 SAR, paidAmount=0.00 SAR, treasury unchanged (${treasuryAfterIns} SAR)`)

  // 11. Negative Input Clamping (BUG-03) & Cashbox Overdraft Guard (CHG-19)
  console.log('\nTest 11: Verify Negative Input Clamping & Treasury Cashbox Overdraft Prevention')
  const clampedMed = await api.addMedicine({
    name: 'دواء اختبار السالب',
    purchasePrice: -25,
    sellingPrice: -40,
    stock: -10,
    minStock: -5
  })
  assert.strictEqual(clampedMed.purchasePrice, 0, 'Negative purchasePrice must clamp to 0')
  assert.strictEqual(clampedMed.sellingPrice, 0, 'Negative sellingPrice must clamp to 0')
  assert.strictEqual(clampedMed.stock, 0, 'Negative stock must clamp to 0')
  assert.strictEqual(clampedMed.minStock, 0, 'Negative minStock must clamp to 0')
  await api.deleteMedicine(clampedMed.id)

  const clampedSup = await api.addSupplier({ name: 'مورد اختبار السالب', balance: '-500.00 ر.س' })
  assert.strictEqual(clampedSup.balance, '0.00 ر.س', 'Negative supplier balance must clamp to 0.00 ر.س')
  await api.deleteSuppliers([clampedSup.id])

  const currentCash = (await api.getTreasuryData()).balance
  let overdraftBlocked = false
  try {
    await api.addPaymentVoucher({ supplierId: created.id, amount: currentCash + 50000, note: 'اختبار تجاوز الرصيد' })
  } catch (err) {
    overdraftBlocked = true
  }
  assert.strictEqual(overdraftBlocked, true, 'addPaymentVoucher MUST reject amounts exceeding available treasury balance')
  assert.strictEqual((await api.getTreasuryData()).balance, currentCash, 'Failed overdraft voucher must not alter treasury balance')
  console.log('✓ Negative input clamping & cashbox overdraft protection verified')

  // 12. Completed Return Amount Edit Delta & Deletion Reversal (BUG-08 / CHG-21)
  console.log('\nTest 12: Verify Completed Return Edit Delta Adjustments & Deletion Treasury Reversal')
  const stockBeforeDelta = (await api.getMedicines())[0].stock
  const balAt100 = (await api.getTreasuryData()).balance // currently -100 from approvedRet (#RET-TEST-100)

  // 12a. Increase completed return from 100 -> 150 (must deduct extra 50)
  const incRet = await api.updateReturn({ ...approvedRet, amount: '150.00 ر.س', status: 'مكتمل' })
  assert.strictEqual(incRet.deductedAmount, 150, 'deductedAmount should track 150')
  assert.strictEqual((await api.getTreasuryData()).balance, Number((balAt100 - 50).toFixed(2)), 'Increasing completed return by 50 must deduct 50 more')

  // 12b. Decrease completed return from 150 -> 120 (must restore 30)
  const decRet = await api.updateReturn({ ...incRet, amount: '120.00 ر.س', status: 'مكتمل' })
  assert.strictEqual(decRet.deductedAmount, 120, 'deductedAmount should track 120')
  assert.strictEqual((await api.getTreasuryData()).balance, Number((balAt100 - 20).toFixed(2)), 'Decreasing completed return by 30 must restore 30')

  // 12c. Revert status to pending (must restore full 120)
  const revRet = await api.updateReturn({ ...decRet, status: 'قيد المراجعة' })
  assert.strictEqual(revRet.deductedAmount, 0, 'Reverting to pending must clear deductedAmount')
  assert.strictEqual(revRet.treasuryDeducted, false, 'Reverting to pending must set treasuryDeducted=false')
  assert.strictEqual((await api.getTreasuryData()).balance, Number((balAt100 + 100).toFixed(2)), 'Reverting must restore full previously deducted amount')

  // 12d. Re-approve (deduct 120) then delete (must reverse 120 back to treasury!)
  const reApproved = await api.updateReturn({ ...revRet, status: 'مكتمل' })
  assert.strictEqual((await api.getTreasuryData()).balance, Number((balAt100 - 20).toFixed(2)), 'Re-approving must deduct 120')
  await api.deleteReturns([reApproved.id])
  assert.strictEqual((await api.getTreasuryData()).balance, Number((balAt100 + 100).toFixed(2)), 'Deleting completed return must reverse deducted amount back to treasury')
  assert.strictEqual((await api.getMedicines())[0].stock, stockBeforeDelta, 'Return edits/deletes must NEVER mutate inventory stock')
  console.log('✓ Completed return delta reconciliation (+50 / -30 / revert / delete reversal) verified with zero inventory mutation')

  // 13. Dashboard Date Range Filtering & Active Cashier Persistence
  console.log('\nTest 13: Verify Dashboard Date Range Filter & Active Cashier Persistence')
  const todayStats = await api.getLiveDashboardStats('اليوم')
  const allStats = await api.getLiveDashboardStats('الكل')
  assert(allStats.totalSalesRevenue >= todayStats.totalSalesRevenue, 'All-time revenue must be >= Today revenue')
  assert(typeof allStats.profitMarginPct === 'number', 'Dashboard stats must compute profitMarginPct')
  assert(typeof allStats.healthyStockPct === 'number', 'Dashboard stats must compute healthyStockPct')
  api.setActiveCashier('سارة محمود')
  assert.strictEqual(api.getActiveCashier(), 'سارة محمود', 'Active cashier must persist in localStorage')
  api.setActiveCashier('د. أحمد العلي')
  console.log(`✓ Dashboard ranges (اليوم vs الكل) & Active Cashier persistence verified (margin=${allStats.profitMarginPct}%, stockHealth=${allStats.healthyStockPct}%)`)

  // 14. CSV UTF-8 BOM & Formula-Injection Protection
  console.log('\nTest 14: Verify CSV UTF-8 BOM & Spreadsheet Formula-Injection Sanitization')
  assert.strictEqual(formatCsvCell('=SUM(A1:A5)'), `"'=SUM(A1:A5)"`, 'Leading = must be neutralized with single quote')
  assert.strictEqual(formatCsvCell('+cmd|calc'), `"'+cmd|calc"`, 'Leading + must be neutralized')
  assert.strictEqual(formatCsvCell('@HYPERLINK("x")'), `"'@HYPERLINK(""x"")"`, 'Leading @ must be neutralized and quotes escaped')
  assert.strictEqual(formatCsvCell('-2500.00'), `"-2500.00"`, 'Valid negative numbers must NOT be mangled')
  const csvOut = buildCsvContent(['الاسم', 'القيمة'], [['=1+1', -45.5]])
  assert(csvOut.startsWith('\uFEFF'), 'CSV output must start with UTF-8 BOM for Arabic Excel compatibility')
  // Verify exportToCsvFile supports options-object call signature used by all pages
  const origDoc = global.document
  const origUrl = global.URL
  let downloadedName = ''
  global.document = {
    createElement: () => ({ click() {}, set download(v) { downloadedName = v }, set href(_) {} })
  }
  global.URL = { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} }
  try {
    const exported = exportToCsvFile({ filename: 'test_report.csv', headers: ['عمود'], rows: [['=SUM(1,2)']] })
    assert(exported.startsWith('\uFEFF'), 'exportToCsvFile must return BOM-prefixed CSV')
    assert.strictEqual(downloadedName, 'test_report.csv', 'exportToCsvFile must set download filename')
  } finally {
    global.document = origDoc
    global.URL = origUrl
  }
  console.log('✓ CSV UTF-8 BOM, options-object exportToCsvFile, and formula-injection escaping verified')

  // 15. Full JSON System Backup & Restore Round-Trip
  console.log('\nTest 15: Verify Full System JSON Backup & Restore Round-Trip')
  const snapshot = api.exportFullBackup()
  assert(snapshot.app === 'PharmaCare React NC' && snapshot.data && Array.isArray(snapshot.data.medicines), 'Backup snapshot must contain full app data')
  const origSupCount = snapshot.data.suppliers.length
  await api.addSupplier({ name: 'مورد مؤقت قبل الاستعادة', balance: '100.00 ر.س' })
  assert.strictEqual((await api.getSuppliers()).items.length, origSupCount + 1, 'Temporary supplier added before restore')
  api.importFullBackup(snapshot)
  assert.strictEqual((await api.getSuppliers()).items.length, origSupCount, 'Restoring backup must restore exact supplier snapshot')
  let invalidRejected = false
  try {
    api.importFullBackup({ bad: true })
  } catch {
    invalidRejected = true
  }
  assert.strictEqual(invalidRejected, true, 'Invalid backup payloads must be rejected')
  console.log('✓ JSON Backup & Restore round-trip and malformed payload guard verified')

  // 16. Mocked VITE_USE_API=true REST Branches & Production Hardening Static Checks
  console.log('\nTest 16: Verify Mocked REST API Branches (VITE_USE_API=true) & Production Hardening')
  const originalFetch = global.fetch
  const calledEndpoints = []
  global.fetch = async (url, opts = {}) => {
    const method = opts.method || 'GET'
    calledEndpoints.push(`${method} ${url}`)
    const u = String(url)
    let body = { ok: true }
    if (u.includes('/suppliers') && method === 'GET') body = { items: [], total: 0 }
    else if (u.includes('/suppliers') && method === 'POST') body = { id: 99, name: 'REST Supplier' }
    else if (u.includes('/medicines') && method === 'GET') body = []
    else if (u.includes('/sales') && method === 'POST') body = { id: 77, invoiceNumber: '#INV-REST' }
    else if (u.includes('/treasury') && method === 'GET') body = { balance: 1234, transactions: [] }
    else if (u.includes('/treasury/payout') && method === 'POST') body = { balance: 1000, transactions: [] }
    else if (u.includes('/staff') && method === 'GET') body = []
    else if (u.includes('/returns') && method === 'GET') body = { items: [], total: 0 }
    else if (u.includes('/returns') && method === 'POST') body = { id: 55, ref: '#RET-REST' }
    else if (u.includes('/returns/') && method === 'PUT') body = { id: 55, ref: '#RET-REST', status: 'مكتمل' }
    else if (u.includes('/dashboard/stats')) body = { netProfit: '0.00 ر.س', range: 'اليوم' }
    return { ok: true, json: async () => body }
  }
  globalThis.__PHARMACARE_USE_API__ = true
  globalThis.__PHARMACARE_API_BASE__ = 'https://api.test.local'
  try {
    await api.getSuppliers({ page: 1, perPage: 10 })
    await api.addSupplier({ name: 'REST Supplier' })
    await api.getMedicines()
    await api.createSale({ total: 10 })
    await api.getTreasuryData()
    await api.addPaymentVoucher({ supplierId: 1, amount: 234 })
    await api.getStaff()
    await api.getReturns()
    await api.addReturn({ amount: '10.00 ر.س' })
    await api.updateReturn({ id: 55, status: 'مكتمل' })
    await api.deleteReturns([55])
    await api.getLiveDashboardStats('اليوم')
  } finally {
    globalThis.__PHARMACARE_USE_API__ = undefined
    globalThis.__PHARMACARE_API_BASE__ = undefined
    global.fetch = originalFetch
  }
  assert.strictEqual(calledEndpoints.length, 12, `Expected 12 REST API calls, got ${calledEndpoints.length}`)
  assert(calledEndpoints.some(e => e.startsWith('POST https://api.test.local/sales')), 'REST createSale endpoint verified')
  assert(calledEndpoints.some(e => e.startsWith('DELETE https://api.test.local/returns')), 'REST deleteReturns endpoint verified')
  assert(calledEndpoints.some(e => e.startsWith('GET https://api.test.local/dashboard/stats')), 'REST dashboard stats endpoint verified')

  // Production Hardening Static Assertions
  const indexHtml = fs.readFileSync(path.resolve('./index.html'), 'utf8')
  assert(!indexHtml.includes('cdn.tailwindcss.com'), 'index.html MUST NOT load Tailwind Play CDN in production')
  const mainJsx = fs.readFileSync(path.resolve('./src/main.jsx'), 'utf8')
  assert(mainJsx.includes('ErrorBoundary'), 'main.jsx must wrap App inside ErrorBoundary')
  const appJsx = fs.readFileSync(path.resolve('./src/App.jsx'), 'utf8')
  assert(!appJsx.includes('top-18'), 'App.jsx must not use invalid Tailwind class top-18')
  assert(appJsx.includes('top-[72px]'), 'App.jsx notifications popover must use top-[72px]')
  for (const file of jsxFiles) {
    const src = fs.readFileSync(file, 'utf8')
    assert(!/\balert\s*\(/.test(src), `Blocking browser alert() found in ${path.basename(file)}`)
  }
  console.log(`✓ All 12 mocked REST API endpoints & production hardening checks verified (0 CDN JS, 0 alert(), ErrorBoundary active)`)

  console.log('\n=======================================================')
  console.log('🎉 ALL 16 FORENSIC, SECURITY & PERFORMANCE SUITES PASSED!')
  console.log('=======================================================\n')
}

runTests().catch(err => {
  console.error('❌ Test failed:', err)
  process.exit(1)
})
