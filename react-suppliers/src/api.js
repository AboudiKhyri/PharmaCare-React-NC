function isNetworkMode() {
  if (typeof globalThis !== 'undefined' && typeof globalThis.__PHARMACARE_USE_API__ === 'boolean') {
    return globalThis.__PHARMACARE_USE_API__
  }
  return Boolean(typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_USE_API === 'true')
}

function getApiBase() {
  if (typeof globalThis !== 'undefined' && typeof globalThis.__PHARMACARE_API_BASE__ === 'string') {
    return globalThis.__PHARMACARE_API_BASE__
  }
  return (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE) || ''
}

/* =========================================================================
   طبقة التخزين المؤقت بالذاكرة (High-Performance In-Memory Cache)
   تقلل من استدعاءات localStorage المتزامنة وعمليات JSON.parse بنسبة 95%+
   ========================================================================= */
const memoryCache = {
  suppliers: null,
  medicines: null,
  sales: null,
  treasury: null,
  staff: null,
  returns: null
}

/**
 * استخلاص القيمة العددية من النصوص المالية مثل "15,400.00 ر.س"
 */
export function parseCurrencyAmount(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0
  const cleaned = String(val ?? '').replace(/[^0-9.-]+/g, '')
  const num = parseFloat(cleaned)
  return Number.isFinite(num) ? num : 0
}

/**
 * مقارنة قيم الفرز مع دعم الفرز الرقمي للأعمدة المالية
 */
function compareSortValues(a, b, sortBy, sortDir) {
  if (sortBy === 'balance' || sortBy === 'amount' || sortBy === 'stock' || sortBy === 'sellingPrice' || sortBy === 'purchasePrice') {
    const numA = parseCurrencyAmount(a[sortBy])
    const numB = parseCurrencyAmount(b[sortBy])
    if (numA === numB) return 0
    return sortDir === 'asc' ? (numA > numB ? 1 : -1) : (numA > numB ? -1 : 1)
  }
  const strA = (a[sortBy] ?? '').toString()
  const strB = (b[sortBy] ?? '').toString()
  if (strA === strB) return 0
  if (sortDir === 'asc') return strA > strB ? 1 : -1
  return strA > strB ? -1 : 1
}

/* =========================================================================
   0. الصيدلي / الكاشير النشط (Active Cashier Session Preference)
   ========================================================================= */
export function getActiveCashier() {
  try {
    const saved = localStorage.getItem('active_cashier')
    if (saved && saved.trim()) return saved.trim()
  } catch {
    // Ignore storage access errors
  }
  const staff = readLocalStaff()
  const active = staff.find(s => s.status === 'نشط') || staff[0]
  return active ? active.name : 'د. أحمد العلي'
}

export function setActiveCashier(name) {
  const clean = String(name || '').trim()
  if (!clean) return
  try {
    localStorage.setItem('active_cashier', clean)
  } catch {
    // Ignore storage access errors
  }
}

/* =========================================================================
   1. الموردين (Suppliers API)
   ========================================================================= */
const defaultSuppliers = [
  { id: 1, name: 'مجموعة فارما الطبية', city: 'الرياض', contact: 'أحمد خالد', phone: '0501234567', balance: '15,400.00 ر.س', category: 'أدوية', status: 'نشط', last: '2026/10/24' },
  { id: 2, name: 'شركة توريد الأجهزة الطبية', city: 'جدة', contact: 'سارة منصور', phone: '0559876543', balance: '8,200.00 ر.س', category: 'مستلزمات', status: 'نشط', last: '2026/10/15' },
  { id: 3, name: 'لجمالك لمستحضرات التجميل', city: 'الدمام', contact: 'فهد العتيبي', phone: '0564567890', balance: '42,000.00 ر.س', category: 'تجميل', status: 'متأخر', last: '2026/09/12' },
  { id: 4, name: 'مستودع أدوية الشفاء الحديث', city: 'الرياض', contact: 'عمر باوزير', phone: '0543219876', balance: '24,500.00 ر.س', category: 'أدوية', status: 'نشط', last: '2026/10/28' }
]

function readLocalSuppliers(){
  if (memoryCache.suppliers) return memoryCache.suppliers
  try{
    const raw = localStorage.getItem('suppliers_v1')
    if(!raw){
      memoryCache.suppliers = [...defaultSuppliers]
      localStorage.setItem('suppliers_v1', JSON.stringify(defaultSuppliers))
      return memoryCache.suppliers
    }
    memoryCache.suppliers = JSON.parse(raw)
    return memoryCache.suppliers
  }catch(e){
    memoryCache.suppliers = [...defaultSuppliers]
    return memoryCache.suppliers
  }
}

function writeLocalSuppliers(arr){
  memoryCache.suppliers = arr
  localStorage.setItem('suppliers_v1', JSON.stringify(arr))
}

export async function getSuppliers({page=1, perPage=10000, query='', filter='الكل', sortBy, sortDir='asc'} = {}){
  if(isNetworkMode()){
    const params = new URLSearchParams({page, perPage, query, filter, sortBy: sortBy || '', sortDir})
    const res = await fetch(`${getApiBase()}/suppliers?${params.toString()}`)
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  let items = [...readLocalSuppliers()]
  if(filter && filter !== 'الكل') items = items.filter(s => s.category.indexOf(filter) !== -1)
  if(query){
    const q = query.trim().toLowerCase()
    items = items.filter(s => s.name?.toLowerCase().includes(q) || s.contact?.toLowerCase().includes(q) || s.city?.toLowerCase().includes(q) || s.phone?.includes(q))
  }
  if(sortBy){
    items.sort((a, b) => compareSortValues(a, b, sortBy, sortDir))
  }
  const total = items.length
  const start = (page-1)*perPage
  return { items: items.slice(start, start+perPage), total }
}

export async function addSupplier(data){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/suppliers`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)})
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  const items = [...readLocalSuppliers()]
  const id = items.length ? Math.max(...items.map(s=>Number(s.id)||0))+1 : 1
  const balNum = Math.max(0, parseCurrencyAmount(data.balance))
  const formattedBal = `${balNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ر.س`
  const created = { ...data, id, balance: formattedBal }
  items.unshift(created)
  writeLocalSuppliers(items)
  return created
}

export async function updateSupplier(updated){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/suppliers/${updated.id}`, {method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(updated)})
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  const balNum = Math.max(0, parseCurrencyAmount(updated.balance))
  const formatted = {
    ...updated,
    balance: `${balNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ر.س`
  }
  let items = readLocalSuppliers()
  items = items.map(s => s.id === formatted.id ? formatted : s)
  writeLocalSuppliers(items)
  return formatted
}

export async function deleteSuppliers(ids){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/suppliers`, {method:'DELETE', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ids})})
    if(!res.ok) throw new Error('API error')
    return true
  }
  let items = readLocalSuppliers()
  items = items.filter(s => !ids.includes(s.id))
  writeLocalSuppliers(items)
  return true
}

/* =========================================================================
   2. كتالوج الأدوية والمخزون (Medicines & Inventory API)
   ========================================================================= */
const defaultMedicines = [
  {
    id: 1,
    name: 'بانادول إكسترا - 500 ملغ',
    scientificName: 'Paracetamol + Caffeine',
    barcode: '628100100101',
    category: 'أدوية',
    company: 'GSK',
    purchasePrice: 9.50,
    sellingPrice: 14.00,
    stock: 420,
    minStock: 50,
    expiryDate: '2027-12-31',
    status: 'متوفر',
    location: 'رف A-12'
  },
  {
    id: 2,
    name: 'أوجمنتين مضاد حيوي - 1جم',
    scientificName: 'Amoxicillin + Clavulanic acid',
    barcode: '628100100102',
    category: 'أدوية',
    company: 'GlaxoSmithKline',
    purchasePrice: 42.00,
    sellingPrice: 58.00,
    stock: 85,
    minStock: 30,
    expiryDate: '2026-12-20',
    status: 'متوفر',
    location: 'رف B-04'
  },
  {
    id: 3,
    name: 'نكسيوم 40 ملغ',
    scientificName: 'Esomeprazole',
    barcode: '628100100103',
    category: 'أدوية',
    company: 'AstraZeneca',
    purchasePrice: 60.00,
    sellingPrice: 82.00,
    stock: 12,
    minStock: 20,
    expiryDate: '2027-06-30',
    status: 'قارب على النفاد',
    location: 'رف C-01'
  },
  {
    id: 4,
    name: 'كونكور 5 ملغ',
    scientificName: 'Bisoprolol Fumarate',
    barcode: '628100100104',
    category: 'أدوية',
    company: 'Merck',
    purchasePrice: 21.00,
    sellingPrice: 31.50,
    stock: 140,
    minStock: 25,
    expiryDate: '2027-08-15',
    status: 'متوفر',
    location: 'رف A-08'
  },
  {
    id: 5,
    name: 'كتافلام 50 ملغ مسكن',
    scientificName: 'Diclofenac Potassium',
    barcode: '628100100105',
    category: 'أدوية',
    company: 'Novartis',
    purchasePrice: 16.00,
    sellingPrice: 24.00,
    stock: 90,
    minStock: 30,
    expiryDate: '2027-04-10',
    status: 'متوفر',
    location: 'رف A-03'
  },
  {
    id: 6,
    name: 'جهاز قياس السكر أكوا تشيك إنستانت',
    scientificName: 'Accu-Chek Instant Blood Glucose Meter',
    barcode: '628100100201',
    category: 'مستلزمات',
    company: 'Roche',
    purchasePrice: 85.00,
    sellingPrice: 120.00,
    stock: 25,
    minStock: 10,
    expiryDate: '2029-01-01',
    status: 'متوفر',
    location: 'خزانة D-02'
  },
  {
    id: 7,
    name: 'كمامات طبية 3 طبقات (علبة 50 حبة)',
    scientificName: 'Surgical Face Mask 3-Ply',
    barcode: '628100100202',
    category: 'مستلزمات',
    company: 'الشركة الطبية الوطنية',
    purchasePrice: 8.00,
    sellingPrice: 15.00,
    stock: 210,
    minStock: 40,
    expiryDate: '2028-05-20',
    status: 'متوفر',
    location: 'مستودع 1'
  },
  {
    id: 8,
    name: 'واقي شمس بيوديرما فوتوديرم 50+',
    scientificName: 'Bioderma Photoderm Max SPF50+',
    barcode: '628100100301',
    category: 'تجميل',
    company: 'NAOS Bioderma',
    purchasePrice: 75.00,
    sellingPrice: 115.00,
    stock: 8,
    minStock: 15,
    expiryDate: '2026-12-15',
    status: 'قارب على النفاد',
    location: 'قسم العناية B'
  }
]

function readLocalMedicines(){
  if (memoryCache.medicines) return memoryCache.medicines
  try{
    const raw = localStorage.getItem('medicines_v1')
    if(!raw){
      memoryCache.medicines = [...defaultMedicines]
      localStorage.setItem('medicines_v1', JSON.stringify(defaultMedicines))
      return memoryCache.medicines
    }
    memoryCache.medicines = JSON.parse(raw)
    return memoryCache.medicines
  }catch(e){
    memoryCache.medicines = [...defaultMedicines]
    return memoryCache.medicines
  }
}

function writeLocalMedicines(arr){
  memoryCache.medicines = arr
  localStorage.setItem('medicines_v1', JSON.stringify(arr))
}

export async function getMedicines({query='', category='الكل', filterStatus='الكل'} = {}){
  if(isNetworkMode()){
    const params = new URLSearchParams({query, category, filterStatus})
    const res = await fetch(`${getApiBase()}/medicines?${params.toString()}`)
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  let items = [...readLocalMedicines()]
  if(category && category !== 'الكل'){
    items = items.filter(m => m.category === category)
  }
  if(filterStatus === 'lowStock'){
    items = items.filter(m => m.stock <= m.minStock)
  } else if(filterStatus === 'expiringSoon'){
    const now = new Date()
    const threshold = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000)
    items = items.filter(m => {
      const exp = new Date(m.expiryDate)
      return exp <= threshold
    })
  }
  if(query){
    const q = query.trim().toLowerCase()
    items = items.filter(m =>
      m.name?.toLowerCase().includes(q) ||
      m.scientificName?.toLowerCase().includes(q) ||
      m.barcode?.includes(q) ||
      m.company?.toLowerCase().includes(q)
    )
  }
  return items
}

export async function addMedicine(data){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/medicines`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)})
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  const items = [...readLocalMedicines()]
  const id = items.length ? Math.max(...items.map(m=>Number(m.id)||0)) + 1 : 1
  const stock = Math.max(0, Number(data.stock) || 0)
  const minStock = Math.max(0, Number(data.minStock) || 0)
  const purchasePrice = Math.max(0, Number(data.purchasePrice) || 0)
  const sellingPrice = Math.max(0, Number(data.sellingPrice) || 0)
  const status = stock <= 0 ? 'نفد' : (stock <= minStock ? 'قارب على النفاد' : 'متوفر')
  const created = {
    ...data,
    id,
    stock,
    minStock,
    purchasePrice,
    sellingPrice,
    status
  }
  items.unshift(created)
  writeLocalMedicines(items)
  return created
}

export async function updateMedicine(updated){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/medicines/${updated.id}`, {method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(updated)})
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  let items = readLocalMedicines()
  const stock = Math.max(0, Number(updated.stock) || 0)
  const minStock = Math.max(0, Number(updated.minStock) || 0)
  const purchasePrice = Math.max(0, Number(updated.purchasePrice) || 0)
  const sellingPrice = Math.max(0, Number(updated.sellingPrice) || 0)
  const status = stock <= 0 ? 'نفد' : (stock <= minStock ? 'قارب على النفاد' : 'متوفر')
  const formatted = {
    ...updated,
    stock,
    minStock,
    purchasePrice,
    sellingPrice,
    status
  }
  items = items.map(m => m.id === updated.id ? formatted : m)
  writeLocalMedicines(items)
  return formatted
}

export async function deleteMedicine(id){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/medicines/${id}`, {method:'DELETE'})
    if(!res.ok) throw new Error('API error')
    return true
  }
  let items = readLocalMedicines()
  items = items.filter(m => m.id !== id)
  writeLocalMedicines(items)
  return true
}

/* =========================================================================
   3. فواتير ونقطة البيع (Sales & POS API)
   ========================================================================= */
const defaultSales = [
  {
    id: 1,
    invoiceNumber: '#INV-98234',
    date: new Date().toISOString(),
    timeFormatted: 'اليوم، 10:45 ص',
    pharmacist: 'د. أحمد العلي',
    customerName: 'فهد العبدالله',
    paymentMethod: 'مدى / بطاقة',
    subtotal: 126.09,
    vat: 18.91,
    total: 145.00,
    paidAmount: 145.00,
    changeDue: 0.00,
    status: 'مكتمل',
    items: [
      { medicineId: 1, name: 'بانادول إكسترا - 500 ملغ', quantity: 2, price: 14.00, total: 28.00 },
      { medicineId: 8, name: 'واقي شمس بيوديرما فوتوديرم 50+', quantity: 1, price: 115.00, total: 115.00 }
    ]
  },
  {
    id: 2,
    invoiceNumber: '#INV-98235',
    date: new Date().toISOString(),
    timeFormatted: 'اليوم، 09:12 ص',
    pharmacist: 'سارة محمود',
    customerName: 'عميل نقدي',
    paymentMethod: 'نقدي',
    subtotal: 71.57,
    vat: 10.73,
    total: 82.30,
    paidAmount: 100.00,
    changeDue: 17.70,
    status: 'مكتمل',
    items: [
      { medicineId: 2, name: 'أوجمنتين مضاد حيوي - 1جم', quantity: 1, price: 58.00, total: 58.00 },
      { medicineId: 5, name: 'كتافلام 50 ملغ مسكن', quantity: 1, price: 24.00, total: 24.00 }
    ]
  },
  {
    id: 3,
    invoiceNumber: '#INV-98236',
    date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    timeFormatted: 'أمس، 11:30 م',
    pharmacist: 'د. أحمد العلي',
    customerName: 'خالد السعيد',
    paymentMethod: 'تأمين صحي',
    subtotal: 365.22,
    vat: 54.78,
    total: 420.00,
    paidAmount: 84.00,
    changeDue: 0.00,
    status: 'مكتمل',
    items: [
      { medicineId: 3, name: 'نكسيوم 40 ملغ', quantity: 2, price: 82.00, total: 164.00 },
      { medicineId: 4, name: 'كونكور 5 ملغ', quantity: 3, price: 31.50, total: 94.50 },
      { medicineId: 1, name: 'بانادول إكسترا - 500 ملغ', quantity: 2, price: 14.00, total: 28.00 }
    ]
  }
]

function readLocalSales(){
  if (memoryCache.sales) return memoryCache.sales
  try{
    const raw = localStorage.getItem('sales_v1')
    if(!raw){
      memoryCache.sales = [...defaultSales]
      localStorage.setItem('sales_v1', JSON.stringify(defaultSales))
      return memoryCache.sales
    }
    memoryCache.sales = JSON.parse(raw)
    return memoryCache.sales
  }catch(e){
    memoryCache.sales = [...defaultSales]
    return memoryCache.sales
  }
}

function writeLocalSales(arr){
  memoryCache.sales = arr
  localStorage.setItem('sales_v1', JSON.stringify(arr))
}

export async function getSales(){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/sales`)
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  return [...readLocalSales()]
}

/**
 * إنشاء فاتورة بيع جديدة:
 * 1. التحقق من صحة القيم المالية (منع الأرقام السالبة)
 * 2. تسجيل الفاتورة في sales_v1
 * 3. خصم كميات الأدوية تلقائياً من medicines_v1
 * 4. إضافة المبلغ المحصل فعلياً لحركة الخزينة treasury_v1 (مع دعم التحمل 0% للتأمين)
 */
export async function createSale(saleData){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/sales`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(saleData)})
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  const safeTotal = Math.max(0, Number(saleData.total) || 0)
  const safePaid = Math.max(0, Number(saleData.paidAmount ?? safeTotal) || 0)
  const safeChange = Math.max(0, Number(saleData.changeDue) || 0)

  const sales = [...readLocalSales()]
  const id = sales.length ? Math.max(...sales.map(s=>Number(s.id)||0)) + 1 : 1
  const invoiceNumber = `#INV-${Math.floor(98200 + id * 3 + Math.random() * 10)}`
  const now = new Date()
  const timeFormatted = `اليوم، ${now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`
  const pharmacist = saleData.pharmacist || getActiveCashier()

  const newSale = {
    ...saleData,
    pharmacist,
    total: safeTotal,
    paidAmount: safePaid,
    changeDue: safeChange,
    id,
    invoiceNumber,
    date: now.toISOString(),
    timeFormatted,
    status: 'مكتمل'
  }

  // 1. حفظ الفاتورة
  sales.unshift(newSale)
  writeLocalSales(sales)

  // 2. خصم الكميات من المخزون
  let medicines = readLocalMedicines()
  ;(saleData.items || []).forEach(saleItem => {
    const qty = Math.max(0, Number(saleItem.quantity) || 0)
    medicines = medicines.map(med => {
      if(med.id === saleItem.medicineId || (saleItem.barcode && med.barcode === saleItem.barcode)){
        const newStock = Math.max(0, med.stock - qty)
        const status = newStock <= 0 ? 'نفد' : (newStock <= med.minStock ? 'قارب على النفاد' : 'متوفر')
        return { ...med, stock: newStock, status }
      }
      return med
    })
  })
  writeLocalMedicines(medicines)

  // 3. قيد المبلغ المحصل فعلياً في الخزينة (استخدام ?? يحفظ قيمة 0% تحمّل تأمين صحي بدقة!)
  const treasury = readLocalTreasury()
  const collectedAmount =
    saleData.paymentMethod === 'نقدي'
      ? safeTotal
      : saleData.paymentMethod === 'مدى / بطاقة'
      ? safeTotal
      : saleData.paymentMethod === 'تأمين صحي'
      ? Math.min(safeTotal, Math.max(0, Number(saleData.paidAmount ?? safeTotal) || 0))
      : 0

  const updatedTreasury = {
    balance: Number((treasury.balance + collectedAmount).toFixed(2)),
    transactions: [
      {
        id: Date.now(),
        type: `مبيعات (${saleData.paymentMethod})`,
        ref: invoiceNumber,
        date: timeFormatted,
        amount: collectedAmount,
        cashier: pharmacist,
        note:
          saleData.paymentMethod === 'تأمين صحي'
            ? `تحصيل نسبة التحمل (إجمالي الفاتورة ${safeTotal.toFixed(2)} ر.س) — العميل: ${saleData.customerName || 'عميل تأمين'}`
            : `فاتورة مبيعات العميل: ${saleData.customerName || 'عميل نقدي'}`
      },
      ...treasury.transactions
    ]
  }
  writeLocalTreasury(updatedTreasury)

  return newSale
}

/* =========================================================================
   4. الخزينة والحسابات (Treasury & Accounts API)
   ========================================================================= */
const defaultTreasury = {
  balance: 14850.00,
  transactions: [
    { id: 101, type: 'رصيد افتتاحي', ref: '#TR-1001', date: 'اليوم، 08:00 ص', amount: 10000.00, cashier: 'د. أحمد العلي', note: 'عهدة بداية اليوم في الصندوق' },
    { id: 102, type: 'مبيعات (نقدي)', ref: '#INV-98235', date: 'اليوم، 09:12 ص', amount: 82.30, cashier: 'سارة محمود', note: 'فاتورة نقدية' },
    { id: 103, type: 'مبيعات (مدى / بطاقة)', ref: '#INV-98234', date: 'اليوم، 10:45 ص', amount: 145.00, cashier: 'د. أحمد العلي', note: 'فاتورة شبكة' },
    { id: 104, type: 'سند صرف مورد', ref: '#PAY-501', date: 'اليوم، 11:30 ص', amount: -2500.00, cashier: 'د. عبدالله القحطاني', note: 'سداد دفعة نقدية لشركة توريد الأجهزة' }
  ]
}

function readLocalTreasury(){
  if (memoryCache.treasury) return memoryCache.treasury
  try{
    const raw = localStorage.getItem('treasury_v1')
    if(!raw){
      memoryCache.treasury = JSON.parse(JSON.stringify(defaultTreasury))
      localStorage.setItem('treasury_v1', JSON.stringify(defaultTreasury))
      return memoryCache.treasury
    }
    memoryCache.treasury = JSON.parse(raw)
    return memoryCache.treasury
  }catch(e){
    memoryCache.treasury = JSON.parse(JSON.stringify(defaultTreasury))
    return memoryCache.treasury
  }
}

function writeLocalTreasury(obj){
  memoryCache.treasury = obj
  localStorage.setItem('treasury_v1', JSON.stringify(obj))
}

export async function getTreasuryData(){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/treasury`)
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  const t = readLocalTreasury()
  return { balance: t.balance, transactions: [...t.transactions] }
}

/**
 * تسجيل سند صرف دفعة لمورد:
 * 1. يتحقق من كفاية رصيد الخزينة (منع السحب على المكشوف)
 * 2. يخصم المبلغ من رصيد الخزينة ويسجل معاملة سالبة
 * 3. يخفض رصيد ديون المورد في suppliers_v1
 */
export async function addPaymentVoucher({ supplierId, amount, note, cashier }){
  const activeCashier = cashier || getActiveCashier()
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/treasury/vouchers`, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ supplierId, amount, note, cashier: activeCashier })
    })
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  const numAmount = Number(amount)
  if(!numAmount || !Number.isFinite(numAmount) || numAmount <= 0) {
    throw new Error('المبلغ غير صحيح')
  }

  // 1. التحقق من كفاية رصيد الخزينة
  const treasury = readLocalTreasury()
  if (numAmount > treasury.balance) {
    throw new Error(`رصيد الخزينة الحالي (${treasury.balance.toFixed(2)} ر.س) لا يكفي لصرف مبلغ ${numAmount.toFixed(2)} ر.س`)
  }

  const ref = `#PAY-${Math.floor(1000 + Math.random()*9000)}`
  const now = new Date()
  const timeFormatted = `اليوم، ${now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`

  const updatedTreasury = {
    balance: Number((treasury.balance - numAmount).toFixed(2)),
    transactions: [
      {
        id: Date.now(),
        type: 'سند صرف مورد',
        ref,
        date: timeFormatted,
        amount: -numAmount,
        cashier: activeCashier,
        note: note || 'سداد دفعة مستحقة لمورد'
      },
      ...treasury.transactions
    ]
  }
  writeLocalTreasury(updatedTreasury)

  // 2. تحديث رصيد المورد
  let suppliers = readLocalSuppliers()
  suppliers = suppliers.map(s => {
    if(s.id === Number(supplierId)){
      const currentNumeric = parseCurrencyAmount(s.balance)
      const newBal = Math.max(0, Number((currentNumeric - numAmount).toFixed(2)))
      return { ...s, balance: `${newBal.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} ر.س`, last: now.toISOString().slice(0,10).replace(/-/g,'/') }
    }
    return s
  })
  writeLocalSuppliers(suppliers)

  return { success: true, ref, newTreasuryBalance: updatedTreasury.balance }
}

/* =========================================================================
   5. إدارة الموظفين (Staff Management API)
   ========================================================================= */
const defaultStaff = [
  { id: 1, name: 'د. أحمد العلي', role: 'صيدلي مسؤول', phone: '0501112233', status: 'نشط', shift: 'صباحي (8 ص - 4 م)', joined: '2023/01/15' },
  { id: 2, name: 'سارة محمود', role: 'كاشير / فني صيدلة', phone: '0552223344', status: 'نشط', shift: 'مسائي (4 م - 12 ص)', joined: '2023/06/10' },
  { id: 3, name: 'د. عبدالله القحطاني', role: 'مدير الصيدلية', phone: '0563334455', status: 'نشط', shift: 'كامل', joined: '2022/03/01' },
  { id: 4, name: 'محمد الشمري', role: 'أمين مخزن', phone: '0544445566', status: 'معطل', shift: 'صباحي (8 ص - 4 م)', joined: '2023/09/01' }
]

function readLocalStaff(){
  if (memoryCache.staff) return memoryCache.staff
  try{
    const raw = localStorage.getItem('staff_v1')
    if(!raw){
      memoryCache.staff = [...defaultStaff]
      localStorage.setItem('staff_v1', JSON.stringify(defaultStaff))
      return memoryCache.staff
    }
    memoryCache.staff = JSON.parse(raw)
    return memoryCache.staff
  }catch(e){
    memoryCache.staff = [...defaultStaff]
    return memoryCache.staff
  }
}

function writeLocalStaff(arr){
  memoryCache.staff = arr
  localStorage.setItem('staff_v1', JSON.stringify(arr))
}

export async function getStaff(){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/staff`)
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  return [...readLocalStaff()]
}

export async function addStaff(data){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/staff`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)})
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  const items = [...readLocalStaff()]
  const id = items.length ? Math.max(...items.map(s=>Number(s.id)||0)) + 1 : 1
  const created = { ...data, id, status: data.status || 'نشط', joined: new Date().toISOString().slice(0,10).replace(/-/g,'/') }
  items.unshift(created)
  writeLocalStaff(items)
  return created
}

export async function updateStaff(updated){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/staff/${updated.id}`, {method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(updated)})
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  let items = readLocalStaff()
  items = items.map(s => s.id === updated.id ? updated : s)
  writeLocalStaff(items)
  return updated
}

export async function deleteStaff(id){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/staff/${id}`, {method:'DELETE'})
    if(!res.ok) throw new Error('API error')
    return true
  }
  let items = readLocalStaff()
  items = items.filter(s => s.id !== id)
  writeLocalStaff(items)
  return true
}

export async function toggleStaffStatus(id){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/staff/${id}/status`, {method:'PATCH'})
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  let items = readLocalStaff()
  items = items.map(s => {
    if(s.id === id){
      return { ...s, status: s.status === 'نشط' ? 'معطل' : 'نشط' }
    }
    return s
  })
  writeLocalStaff(items)
  return items.find(s => s.id === id)
}

/* =========================================================================
   6. مركز المرتجعات (Returns API — مع تسوية الخزينة فقط + معالجة الفروقات والعكس)
   ========================================================================= */
const defaultReturns = [
  { id: 1, ref: '#RET-8921', type: 'مرتجع فاتورة', date: '2026/10/24 14:20', amount: '145.00 ر.س', status: 'مكتمل', note: 'مرتجع بسبب تلف العبوة الخارجية', treasuryDeducted: true, deductedAmount: 145.00 },
  { id: 2, ref: '#RET-8920', type: 'مرتجع عام', date: '2026/10/24 11:15', amount: '52.40 ر.س', status: 'قيد المراجعة', note: 'طلب استبدال منتج', treasuryDeducted: false, deductedAmount: 0 },
  { id: 3, ref: '#RET-8919', type: 'مرتجع فاتورة', date: '2026/10/23 18:45', amount: '310.00 ر.س', status: 'مكتمل', note: 'إرجاع جهاز ضغط بضمان', treasuryDeducted: true, deductedAmount: 310.00 }
]

function readLocalReturns(){
  if (memoryCache.returns) return memoryCache.returns
  try{
    const raw = localStorage.getItem('returns_v1')
    if(!raw){
      memoryCache.returns = [...defaultReturns]
      localStorage.setItem('returns_v1', JSON.stringify(defaultReturns))
      return memoryCache.returns
    }
    memoryCache.returns = JSON.parse(raw)
    return memoryCache.returns
  }catch(e){
    memoryCache.returns = [...defaultReturns]
    return memoryCache.returns
  }
}

function writeLocalReturns(arr){
  memoryCache.returns = arr
  localStorage.setItem('returns_v1', JSON.stringify(arr))
}

/**
 * تعديل رصيد الخزينة بقيمة الفرق (delta):
 * - delta > 0: خصم إضافي من الخزينة (صرف مرتجع أو زيادة قيمته)
 * - delta < 0: عكس وإرجاع للخزينة (تخفيض قيمة مرتجع مكتمل، إلغاء اعتماده، أو حذفه)
 */
function adjustTreasuryForReturnDelta({ ref, type, delta, note, reasonType }) {
  const cleanDelta = Number(Number(delta).toFixed(2))
  if (!cleanDelta) return false

  const treasury = readLocalTreasury()
  const now = new Date()
  const timeFormatted = `اليوم، ${now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`
  const isDeduction = cleanDelta > 0

  const updatedTreasury = {
    balance: Number((treasury.balance - cleanDelta).toFixed(2)),
    transactions: [
      {
        id: Date.now() + Math.floor(Math.random() * 10000),
        type: reasonType || (isDeduction ? `صرف مرتجع (${type || 'مرتجع'})` : `عكس / تسوية مرتجع (${type || 'مرتجع'})`),
        ref,
        date: timeFormatted,
        amount: -cleanDelta,
        cashier: getActiveCashier(),
        note: note || (isDeduction ? 'رد مبلغ مالي لمرتجع معتمد' : 'عكس مبلغ مرتجع معدل أو محذوف')
      },
      ...treasury.transactions
    ]
  }
  writeLocalTreasury(updatedTreasury)
  return true
}

export async function getReturns({page=1, perPage=10000, query='', filter='الكل', typeFilter='الكل', statusFilter='الكل', sortBy, sortDir='asc'} = {}){
  if(isNetworkMode()){
    const params = new URLSearchParams({page, perPage, query, filter, typeFilter, statusFilter, sortBy: sortBy || '', sortDir})
    const res = await fetch(`${getApiBase()}/returns?${params.toString()}`)
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  let items = [...readLocalReturns()]

  if(typeFilter && typeFilter !== 'الكل'){
    items = items.filter(r => r.type === typeFilter)
  }
  if(statusFilter && statusFilter !== 'الكل'){
    items = items.filter(r => r.status === statusFilter)
  }
  if(filter && filter !== 'الكل'){
    items = items.filter(r => r.type?.indexOf(filter) !== -1 || r.status?.indexOf(filter) !== -1)
  }
  if(query){
    const q = query.trim().toLowerCase()
    items = items.filter(r => r.ref?.toLowerCase().includes(q) || r.type?.toLowerCase().includes(q) || r.note?.toLowerCase().includes(q))
  }
  if(sortBy){
    items.sort((a, b) => compareSortValues(a, b, sortBy, sortDir))
  }
  const total = items.length
  const start = (page-1)*perPage
  return { items: items.slice(start, start+perPage), total }
}

export async function addReturn(data){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/returns`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)})
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  const items = [...readLocalReturns()]
  const id = items.length ? Math.max(...items.map(r=>Number(r.id)||0))+1 : 1
  const numericAmount = Math.max(0, parseCurrencyAmount(data.amount))
  const created = {
    ...data,
    id,
    ref: data.ref || `#RET-${Math.floor(8000 + Math.random()*2000)}`,
    amount: `${numericAmount.toFixed(2)} ر.س`,
    status: data.status || 'قيد المراجعة',
    treasuryDeducted: false,
    deductedAmount: 0
  }

  if (created.status === 'مكتمل' && numericAmount > 0) {
    adjustTreasuryForReturnDelta({
      ref: created.ref,
      type: created.type,
      delta: numericAmount,
      note: created.note
    })
    created.treasuryDeducted = true
    created.deductedAmount = numericAmount
  }

  items.unshift(created)
  writeLocalReturns(items)
  return created
}

export async function updateReturn(updated){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/returns/${updated.id}`, {method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(updated)})
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  let items = readLocalReturns()
  const existing = items.find(r => r.id === updated.id)
  const prevDeducted =
    typeof existing?.deductedAmount === 'number'
      ? existing.deductedAmount
      : existing?.treasuryDeducted
      ? Math.max(0, parseCurrencyAmount(existing.amount))
      : 0

  const nextAmount = Math.max(0, parseCurrencyAmount(updated.amount ?? existing?.amount))
  const targetDeducted = updated.status === 'مكتمل' ? nextAmount : 0
  const delta = Number((targetDeducted - prevDeducted).toFixed(2))

  if (delta !== 0) {
    adjustTreasuryForReturnDelta({
      ref: updated.ref || existing?.ref,
      type: updated.type || existing?.type,
      delta,
      note: updated.note || existing?.note
    })
  }

  const saved = {
    ...existing,
    ...updated,
    amount: `${nextAmount.toFixed(2)} ر.س`,
    treasuryDeducted: targetDeducted > 0,
    deductedAmount: targetDeducted
  }
  items = items.map(r => r.id === updated.id ? saved : r)
  writeLocalReturns(items)
  return saved
}

export async function deleteReturns(ids){
  if(isNetworkMode()){
    const res = await fetch(`${getApiBase()}/returns`, {method:'DELETE', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ids})})
    if(!res.ok) throw new Error('API error')
    return true
  }
  const items = readLocalReturns()
  const toDelete = items.filter(r => ids.includes(r.id))
  toDelete.forEach(ret => {
    const prevDeducted =
      typeof ret.deductedAmount === 'number'
        ? ret.deductedAmount
        : ret.treasuryDeducted
        ? Math.max(0, parseCurrencyAmount(ret.amount))
        : 0
    if (prevDeducted > 0) {
      adjustTreasuryForReturnDelta({
        ref: ret.ref,
        type: ret.type,
        delta: -prevDeducted,
        reasonType: 'عكس مرتجع محذوف',
        note: `إرجاع مبلغ المرتجع المحذوف ${ret.ref} إلى رصيد الخزينة`
      })
    }
  })
  const remaining = items.filter(r => !ids.includes(r.id))
  writeLocalReturns(remaining)
  return true
}

/* =========================================================================
   7. إحصائيات لوحة التحكم الحية (Live Dashboard Aggregations with Date Range)
   ========================================================================= */
function filterSalesByRange(sales, range) {
  if (!range || range === 'الكل') return sales
  const now = Date.now()
  const dayMs = 24 * 60 * 60 * 1000
  const cutoffMs =
    range === 'اليوم'
      ? now - dayMs
      : range === 'آخر 7 أيام'
      ? now - 7 * dayMs
      : range === 'آخر 30 يوم'
      ? now - 30 * dayMs
      : 0

  return sales.filter(s => {
    if (range === 'اليوم' && typeof s.timeFormatted === 'string' && s.timeFormatted.startsWith('اليوم')) {
      return true
    }
    const ts = Date.parse(s.date)
    if (Number.isNaN(ts)) return true
    return ts >= cutoffMs
  })
}

export async function getLiveDashboardStats(range = 'الكل'){
  if(isNetworkMode()){
    const params = new URLSearchParams({ range })
    const res = await fetch(`${getApiBase()}/dashboard/stats?${params.toString()}`)
    if(!res.ok) throw new Error('API error')
    return res.json()
  }
  const allSales = readLocalSales()
  const sales = filterSalesByRange(allSales, range)
  const medicines = readLocalMedicines()
  const suppliers = readLocalSuppliers()

  const medById = new Map()
  const medByBarcode = new Map()
  medicines.forEach(m => {
    medById.set(m.id, m)
    if (m.barcode) medByBarcode.set(m.barcode, m)
  })

  let totalSalesRevenue = 0
  let totalActualProfit = 0
  const productSalesMap = new Map()

  sales.forEach(sale => {
    const saleTotal = Number(sale.total) || 0
    totalSalesRevenue += saleTotal

    if (Array.isArray(sale.items) && sale.items.length > 0) {
      sale.items.forEach(item => {
        const qty = Number(item.quantity) || 0
        const itemPrice = Number(item.price) || 0
        const itemTotal = Number(item.total) || (itemPrice * qty)
        const matchedMed = medById.get(item.medicineId) || (item.barcode ? medByBarcode.get(item.barcode) : null)

        if (matchedMed) {
          const unitMargin = itemPrice - (Number(matchedMed.purchasePrice) || 0)
          totalActualProfit += unitMargin * qty

          const prev = productSalesMap.get(matchedMed.id) || { qty: 0, revenue: 0 }
          productSalesMap.set(matchedMed.id, {
            qty: prev.qty + qty,
            revenue: prev.revenue + itemTotal
          })
        } else {
          totalActualProfit += itemTotal * 0.32
        }
      })
    } else {
      totalActualProfit += saleTotal * 0.32
    }
  })

  const salesCount = sales.length
  const avgBasket = salesCount > 0 ? (totalSalesRevenue / salesCount) : 0
  const profitMarginPct = totalSalesRevenue > 0 ? Number(((totalActualProfit / totalSalesRevenue) * 100).toFixed(1)) : 0

  const lowStockMeds = medicines.filter(m => m.stock <= m.minStock)
  const now = new Date()
  const threshold60Days = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000)
  const expiringMeds = medicines.filter(m => new Date(m.expiryDate) <= threshold60Days)
  const overdueSuppliers = suppliers.filter(s => s.status !== 'نشط')
  const healthyStockPct = medicines.length > 0 ? Number((((medicines.length - lowStockMeds.length) / medicines.length) * 100).toFixed(1)) : 100

  const topProducts = [...medicines]
    .map(m => {
      const stats = productSalesMap.get(m.id) || { qty: 0, revenue: 0 }
      return { med: m, soldQty: stats.qty, soldRevenue: stats.revenue }
    })
    .sort((a, b) => {
      if (b.soldQty !== a.soldQty) return b.soldQty - a.soldQty
      return (b.med.stock * b.med.sellingPrice) - (a.med.stock * a.med.sellingPrice)
    })
    .slice(0, 4)
    .map(({ med, soldQty, soldRevenue }) => ({
      id: `P${med.id}`,
      medicineId: med.id,
      name: med.name,
      stock: `${med.stock} علبة${med.stock <= med.minStock ? ' (منخفض)' : ''}`,
      value: `${(soldRevenue > 0 ? soldRevenue : med.stock * med.sellingPrice).toLocaleString('en-US', {maximumFractionDigits: 2})} ر.س`,
      salesCount: soldQty,
      sales: `${soldQty} مبيعات`
    }))

  return {
    range,
    netProfit: `${totalActualProfit.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} ر.س`,
    netProfitNumeric: Number(totalActualProfit.toFixed(2)),
    profitMarginPct,
    healthyStockPct,
    totalSales: `${salesCount} عملية`,
    totalSalesRevenue: Number(totalSalesRevenue.toFixed(2)),
    avgBasket: `${avgBasket.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} ر.س`,
    lowStockCount: lowStockMeds.length,
    expiringCount: expiringMeds.length,
    lowStockMeds,
    expiringMeds,
    overdueSuppliers,
    topProducts,
    recentSales: sales.slice(0, 5)
  }
}

/* =========================================================================
   8. النسخ الاحتياطي واستعادة البيانات الكاملة (JSON Backup & Restore)
   ========================================================================= */
export function exportFullBackup() {
  return {
    app: 'PharmaCare React NC',
    version: '2.0',
    exportedAt: new Date().toISOString(),
    data: {
      suppliers: readLocalSuppliers(),
      medicines: readLocalMedicines(),
      sales: readLocalSales(),
      treasury: readLocalTreasury(),
      staff: readLocalStaff(),
      returns: readLocalReturns()
    }
  }
}

export function importFullBackup(payload) {
  if (!payload || typeof payload !== 'object' || !payload.data || typeof payload.data !== 'object') {
    throw new Error('ملف النسخة الاحتياطية غير صالح أو تالف')
  }
  const { suppliers, medicines, sales, treasury, staff, returns } = payload.data
  if (!Array.isArray(suppliers) || !Array.isArray(medicines) || !Array.isArray(sales) || !Array.isArray(staff) || !Array.isArray(returns)) {
    throw new Error('هيكل بيانات النسخة الاحتياطية غير مكتمل')
  }
  if (!treasury || typeof treasury.balance !== 'number' || !Array.isArray(treasury.transactions)) {
    throw new Error('بيانات الخزينة في النسخة الاحتياطية غير صالحة')
  }
  writeLocalSuppliers(suppliers)
  writeLocalMedicines(medicines)
  writeLocalSales(sales)
  writeLocalTreasury(treasury)
  writeLocalStaff(staff)
  writeLocalReturns(returns)
  return true
}
