import React, { useEffect, useMemo, useState, useCallback, useRef, lazy, Suspense } from 'react'
import * as api from './api'
import ConfirmDialog from './components/ConfirmDialog'
import Highlight from './components/Highlight'
import Pagination from './components/Pagination'
import { exportToCsvFile } from './utils/csv'
import { subscribeOfflineState, setManualOfflineMode } from './utils/offlineFallback'

// Lazy-loaded route components for high performance and minimal initial bundle size
const ReturnsPage = lazy(() => import('./returns/ReturnsPage'))
const DashboardPage = lazy(() => import('./returns/DashboardPage'))
const POSPage = lazy(() => import('./pages/POSPage'))
const InventoryPage = lazy(() => import('./pages/InventoryPage'))
const AccountsPage = lazy(() => import('./pages/AccountsPage'))
const StaffPage = lazy(() => import('./pages/StaffPage'))
const ReportsPage = lazy(() => import('./pages/ReportsPage'))

function PageLoadingFallback() {
  return (
    <div className="flex flex-col items-center justify-center p-12 min-h-[350px] text-slate-400 gap-3">
      <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      <span className="text-xs font-semibold text-slate-500">جاري تحميل الصفحة...</span>
    </div>
  )
}

const SupplierRow = React.memo(function SupplierRow({ s, onEdit, onView, onDelete, selected=false, onToggleSelect, query='' }){
  return (
    <tr className={`table-row transition-colors ${selected? 'bg-blue-50/20':''}`}>
      <td className="px-4 py-4 text-center align-middle">
        <input type="checkbox" checked={!!selected} onChange={() => onToggleSelect(s.id)} aria-label={`تحديد ${s.name}`} className="table-checkbox" />
      </td>
      <td className="px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center text-sm font-semibold text-primary">{s.name?.[0]}</div>
          <div>
            <p className="font-bold text-on-surface"><Highlight text={s.name} query={query} /></p>
            <p className="text-xs text-tertiary"><Highlight text={s.city} query={query} /></p>
          </div>
        </div>
      </td>
      <td className="px-6 py-4"><span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-medium">{s.category}</span></td>
      <td className="px-6 py-4"><p className="text-body-sm"><Highlight text={s.contact} query={query} /></p><p className="text-xs text-tertiary"><Highlight text={s.phone} query={query} /></p></td>
      <td className="px-6 py-4 font-data-mono font-bold text-on-surface">{s.balance}</td>
      <td className="px-6 py-4"><span className={`flex items-center gap-1 text-xs font-bold ${s.status==='نشط'?'text-emerald-600':'text-amber-600'}`}><span className={`w-2 h-2 ${s.status==='نشط'?'bg-emerald-500':'bg-amber-500'} rounded-full`} />{s.status}</span></td>
      <td className="px-6 py-4 text-body-sm text-tertiary">{s.last}</td>
      <td className="px-6 py-4">
        <div className="flex gap-2">
          <button onClick={()=>onEdit(s)} aria-label={`تعديل ${s.name}`} className="p-1 text-tertiary hover:text-primary transition" title="تعديل"><span className="material-symbols-outlined text-lg">edit</span></button>
          <button onClick={()=>onView(s)} aria-label={`عرض ${s.name}`} className="p-1 text-tertiary hover:text-primary transition" title="عرض التفاصيل"><span className="material-symbols-outlined text-lg">visibility</span></button>
          <button onClick={()=>onDelete(s)} aria-label={`حذف ${s.name}`} className="p-1 text-rose-600 hover:text-rose-700 transition" title="حذف"><span className="material-symbols-outlined text-lg">delete</span></button>
        </div>
      </td>
    </tr>
  )
})

export default function App(){
  const [suppliers, setSuppliers] = useState([])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('الكل')
  const [modal, setModal] = useState(null)
  const [page, setPage] = useState(1)
  const perPage = 10
  const [sortBy, setSortBy] = useState(null)
  const [sortDir, setSortDir] = useState('asc')
  const [route, setRoute] = useState('dashboard')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [liveAlerts, setLiveAlerts] = useState([])
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [themeDark, setThemeDark] = useState(()=>localStorage.getItem('theme')==='dark')
  const [offlineState, setOfflineState] = useState({ isOfflineMode: false, manualOffline: false, networkOffline: false, localCssCompiled: true })
  const [staffMembers, setStaffMembers] = useState([])
  const [activeCashier, setActiveCashierState] = useState(() => api.getActiveCashier())
  const [dataVersion, setDataVersion] = useState(0)
  const [toasts, setToasts] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [confirm, setConfirm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const toastTimersRef = useRef(new Set())
  const restoreInputRef = useRef(null)

  const addToast = useCallback((message, type='info') => {
    const id = Date.now() + Math.random()
    setToasts(t=>[...t, {id,message,type}])
    const timer = setTimeout(()=> {
      toastTimersRef.current.delete(timer)
      setToasts(t=>t.filter(x=>x.id!==id))
    }, 4500)
    toastTimersRef.current.add(timer)
  }, [])

  useEffect(() => {
    const timers = toastTimersRef.current
    return () => {
      timers.forEach(clearTimeout)
      timers.clear()
    }
  }, [])

  useEffect(()=>{
    document.documentElement.classList.toggle('dark', themeDark)
    localStorage.setItem('theme', themeDark? 'dark':'light')
  },[themeDark])

  useEffect(() => {
    return subscribeOfflineState((st) => setOfflineState(st))
  }, [])

  const loadSuppliers = useCallback(async () => {
    try{
      setLoading(true)
      const res = await api.getSuppliers({page:1, perPage:10000})
      setSuppliers(res.items||[])
    }
    catch(e){
      console.error(e)
      addToast('فشل تحميل بيانات الموردين','error')
    }
    finally{
      setLoading(false)
    }
  }, [addToast])

  const loadStaff = useCallback(async () => {
    try{
      const list = await api.getStaff()
      setStaffMembers(list || [])
    }
    catch(e){
      console.error(e)
    }
  }, [])

  const loadLiveAlerts = useCallback(async () => {
    try {
      const stats = await api.getLiveDashboardStats('الكل')
      const alerts = []
      ;(stats.lowStockMeds || []).forEach((m) => {
        alerts.push({
          id: `low-${m.id}`,
          severity: 'info',
          title: `نقص مخزون: ${m.name}`,
          detail: `المتبقي ${m.stock} علبة فقط — حد الطلب ${m.minStock}`,
          targetRoute: 'inventory'
        })
      })
      ;(stats.expiringMeds || []).forEach((m) => {
        alerts.push({
          id: `exp-${m.id}`,
          severity: 'warning',
          title: `قريب الانتهاء: ${m.name}`,
          detail: `تاريخ الصلاحية ${m.expiryDate}`,
          targetRoute: 'inventory'
        })
      })
      ;(stats.overdueSuppliers || []).forEach((s) => {
        alerts.push({
          id: `sup-${s.id}`,
          severity: 'neutral',
          title: `مورد بحاجة لمتابعة: ${s.name}`,
          detail: `الرصيد المستحق ${s.balance} (${s.status})`,
          targetRoute: 'suppliers'
        })
      })
      setLiveAlerts(alerts)
    } catch (err) {
      console.error(err)
    }
  }, [])

  useEffect(()=>{
    loadSuppliers()
    loadStaff()
    loadLiveAlerts()
  },[loadSuppliers, loadStaff, loadLiveAlerts])

  // إعادة تحميل الموردين عند فتح تبويب الموردين لمزامنة سندات الصرف المسجلة من صفحة الحسابات (إصلاح BUG-01)
  useEffect(() => {
    if (route === 'suppliers') {
      loadSuppliers()
    }
    loadLiveAlerts()
  }, [route, loadSuppliers, loadLiveAlerts])

  useEffect(() => {
    if (notificationsOpen) {
      loadLiveAlerts()
    }
  }, [notificationsOpen, loadLiveAlerts])

  useEffect(() => {
    if (settingsOpen) {
      loadStaff()
    }
  }, [settingsOpen, loadStaff])

  // حساب إجمالي المستحقات للموردين ديناميكياً
  const totalDues = useMemo(()=>{
    return suppliers.reduce((acc, s) => acc + api.parseCurrencyAmount(s.balance), 0)
  }, [suppliers])

  const filtered = useMemo(()=>{
    let items = suppliers.filter(s=>{
      if(filter!=='الكل' && s.category.indexOf(filter)===-1) return false
      if(!query) return true
      const q = query.trim().toLowerCase()
      return s.name.toLowerCase().includes(q) || s.contact.toLowerCase().includes(q) || s.city.toLowerCase().includes(q) || s.phone.includes(q)
    })
    if(sortBy){
      items = [...items].sort((a,b)=>{
        // فرز رقمي صحيح لحقل الرصيد المستحق
        if(sortBy === 'balance'){
          const numA = api.parseCurrencyAmount(a.balance)
          const numB = api.parseCurrencyAmount(b.balance)
          if(numA === numB) return 0
          return sortDir === 'asc' ? (numA > numB ? 1 : -1) : (numA > numB ? -1 : 1)
        }
        const A = (a[sortBy]||'').toString()
        const B = (b[sortBy]||'').toString()
        if(A===B) return 0
        if(sortDir==='asc') return A>B?1:-1
        return A>B?-1:1
      })
    }
    return items
  },[suppliers,filter,query,sortBy,sortDir])

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage))
  const pageItems = filtered.slice((page-1)*perPage, page*perPage)

  async function handleAdd(data){
    try{
      const created = await api.addSupplier(data)
      setSuppliers(prev=>[created, ...prev])
      setModal(null)
      addToast(`تمت إضافة المورد "${data.name}" بنجاح`, 'success')
    }
    catch(e){
      console.error(e)
      addToast('فشل إضافة المورد','error')
    }
  }

  async function handleEdit(updated){
    try{
      const up = await api.updateSupplier(updated)
      setSuppliers(prev=>prev.map(s=>s.id===up.id?up:s))
      setModal(null)
      addToast(`تم تحديث بيانات المورد "${updated.name}" بنجاح`, 'success')
    }
    catch(e){
      console.error(e)
      addToast('فشل تحديث المورد','error')
    }
  }

  async function performDelete(ids){
    try{
      await api.deleteSuppliers(ids)
      setSuppliers(prev=>prev.filter(s=>!ids.includes(s.id)))
      setSelectedIds(prev=>prev.filter(id=>!ids.includes(id)))
      setConfirm(null)
      addToast('تم حذف الموردين المحددين بنجاح', 'info')
    }
    catch(e){
      console.error(e)
      addToast('فشل الحذف','error')
    }
  }

  function toggleSort(col){ if(sortBy===col) setSortDir(prev=> prev==='asc' ? 'desc' : 'asc'); else { setSortBy(col); setSortDir('asc') } }
  function goToPage(n){ setPage(Math.min(Math.max(1,n), totalPages)) }

  const handleToggleSelect = useCallback((id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x=>x!==id) : [...prev, id])
  }, [])

  const handleEditRow = useCallback((su) => {
    setModal({ type: 'edit', supplier: su })
  }, [])

  const handleViewRow = useCallback((su) => {
    setModal({ type: 'view', supplier: su })
  }, [])

  const handleDeleteRow = useCallback((su) => {
    setConfirm({ type: 'delete', ids: [su.id], title: 'حذف مورد', message: `هل تود حذف المورد "${su.name}"؟` })
  }, [])

  function selectAllPage(){
    const pageIds = pageItems.map(s=>s.id)
    const allSelected = pageIds.every(id=> selectedIds.includes(id))
    if(allSelected){
      setSelectedIds(prev=>prev.filter(id=>!pageIds.includes(id)))
    } else {
      setSelectedIds(prev=>Array.from(new Set([...prev, ...pageIds])))
    }
  }

  function downloadCSV(){
    const headers = ['المعرف','المورد','التصنيف','مسؤول','هاتف','الرصيد','الحالة','آخر توريد']
    const rows = filtered.map(s=>[s.id,s.name,s.category,s.contact,s.phone,s.balance,s.status,s.last])
    exportToCsvFile({
      filename: `suppliers_${new Date().toISOString().slice(0,10)}.csv`,
      headers,
      rows
    })
  }

  function handleChangeActiveCashier(name) {
    const saved = api.setActiveCashier(name)
    setActiveCashierState(saved)
    addToast(`تم تعيين الصيدلي المناوب: ${saved}`, 'success')
  }

  function handleExportBackup() {
    try {
      const snapshot = api.exportFullBackup()
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `pharmacare_backup_${new Date().toISOString().slice(0,10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      addToast('تم تصدير النسخة الاحتياطية الكاملة للنظام بنجاح', 'success')
    } catch (err) {
      console.error(err)
      addToast('فشل تصدير النسخة الاحتياطية', 'error')
    }
  }

  async function handleRestoreBackup(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      api.importFullBackup(parsed)
      await Promise.all([loadSuppliers(), loadStaff(), loadLiveAlerts()])
      setDataVersion(v => v + 1)
      addToast('تمت استعادة النسخة الاحتياطية بنجاح وتحديث كافة الأقسام', 'success')
    } catch (err) {
      console.error(err)
      addToast(`فشل استعادة النسخة: ${err.message || 'ملف غير صالح'}`, 'error')
    }
  }

  async function handleToggleOfflineMode(checked) {
    await setManualOfflineMode(checked)
    addToast(
      checked
        ? 'تم تفعيل الوضع المحلي الاحتياطي (أيقونات SVG محلية بدون إنترنت)'
        : 'تمت العودة للوضع المتصل التلقائي (Online / Auto-Fallback)',
      'info'
    )
  }

  const cashierInitial = (activeCashier || 'أ').replace(/^د\.\s*/, '').trim()[0] || 'أ'
  const activeCashierOptions = useMemo(() => {
    const names = staffMembers.filter(s => s.status === 'نشط').map(s => s.name).filter(Boolean)
    if (activeCashier && !names.includes(activeCashier)) {
      names.unshift(activeCashier)
    }
    return names.length > 0 ? names : ['د. أحمد العلي']
  }, [staffMembers, activeCashier])

  const navItems = [
    { id: 'dashboard', label: 'لوحة التحكم', icon: 'dashboard' },
    { id: 'pos', label: 'نقطة البيع (POS)', icon: 'point_of_sale' },
    { id: 'inventory', label: 'المخزون والأدوية', icon: 'inventory_2' },
    { id: 'returns', label: 'المرتجعات والتسويات', icon: 'assignment_return' },
    { id: 'suppliers', label: 'دليل الموردين', icon: 'local_shipping' },
    { id: 'accounts', label: 'الحسابات والخزينة', icon: 'account_balance_wallet' },
    { id: 'staff', label: 'الموظفين والصلاحيات', icon: 'badge' },
    { id: 'reports', label: 'التقارير التحليلية', icon: 'assessment' },
  ]

  return (
    <div className="dir-rtl min-h-screen bg-background text-on-background font-['Inter']">
      {/* Top Header - Responsive with proper padding and mobile menu toggle */}
      <header className="fixed top-0 left-0 right-0 h-16 border-b border-white/40 bg-white/70 backdrop-blur-md shadow-xs z-40 flex flex-row-reverse justify-between items-center px-4 sm:px-6 lg:mr-[260px] mr-0 lg:w-[calc(100%-260px)] w-full text-right dir-rtl transition-all">
        <div className="flex items-center gap-3">
          <button
            onClick={()=>setMobileMenuOpen(v=>!v)}
            className="lg:hidden p-2 text-slate-600 hover:text-blue-600 rounded-lg hover:bg-slate-100"
            title="القائمة"
          >
            <span className="material-symbols-outlined">menu</span>
          </button>
          <h1 className="text-lg font-black text-blue-600 hidden sm:block">صيدلية الشفاء</h1>
          {offlineState.isOfflineMode && (
            <span
              title="النظام يعمل حالياً بالوضع المحلي الاحتياطي (أيقونات SVG محلية بدون الحاجة للإنترنت)"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold"
            >
              <span className="material-symbols-outlined text-sm">wifi_off</span>
              <span className="hidden md:inline">الوضع المحلي</span>
            </span>
          )}
        </div>

        <div className="flex-1 max-w-md mx-4">
          <div className="relative flex items-center">
            <span className="material-symbols-outlined absolute right-3 text-slate-400 text-lg">search</span>
            <input
              value={query}
              onChange={e=>{setQuery(e.target.value); setPage(1)}}
              className="w-full bg-white/90 border border-outline-variant rounded-xl pr-9 pl-8 py-1.5 text-xs focus:ring-2 focus:ring-primary focus:border-transparent outline-none shadow-xs"
              placeholder="بحث شامل في القسم الحالي..."
            />
            {query && (
              <button
                type="button"
                onClick={() => { setQuery(''); setPage(1) }}
                className="absolute left-2 text-slate-400 hover:text-slate-600 p-0.5"
                title="مسح البحث"
              >
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button title="الإشعارات" onClick={()=>setNotificationsOpen(v=>!v)} className="p-2 text-slate-600 hover:text-blue-500 rounded-lg transition relative">
            <span className="material-symbols-outlined text-xl">notifications</span>
            {liveAlerts.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full" />
            )}
          </button>
          <button title="الإعدادات" onClick={()=>setSettingsOpen(true)} className="p-2 text-slate-600 hover:text-blue-500 rounded-lg transition">
            <span className="material-symbols-outlined text-xl">settings</span>
          </button>
          <button
            type="button"
            onClick={()=>setSettingsOpen(true)}
            className="h-8 w-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs border border-blue-200 hover:bg-blue-200 transition"
            title={`الصيدلي المناوب: ${activeCashier}`}
          >
            {cashierInitial}
          </button>
        </div>
      </header>

      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Right Sidebar - Desktop Fixed & Mobile Drawer */}
      <aside className={`fixed right-0 top-0 h-full w-[260px] border-l border-white/40 bg-white/90 backdrop-blur-md shadow-lg z-50 flex flex-col py-6 text-right dir-rtl transition-transform duration-300 ${
        mobileMenuOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
      }`}>
        <div className="px-6 mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <span className="material-symbols-outlined" style={{fontVariationSettings:`'FILL' 1`}}>medical_services</span>
            </div>
            <div>
              <h2 className="text-base font-bold text-blue-600 leading-tight">صيدلية الشفاء</h2>
              <p className="text-[11px] text-slate-400">نظام الإدارة المتكامل</p>
            </div>
          </div>
          <button onClick={()=>setMobileMenuOpen(false)} className="lg:hidden text-slate-400 hover:text-slate-600">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 overflow-y-auto">
          {navItems.map(item => {
            const isActive = route === item.id
            return (
              <a
                key={item.id}
                onClick={e=>{
                  e.preventDefault()
                  setRoute(item.id)
                  setMobileMenuOpen(false)
                }}
                className={`flex items-center px-4 py-2.5 rounded-xl transition-all duration-200 text-xs ${
                  isActive
                    ? 'text-blue-600 font-bold bg-blue-50/80 shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100/60 font-medium'
                }`}
                href="#"
              >
                <span className={`material-symbols-outlined ml-3 text-xl ${isActive ? 'text-blue-600' : 'text-slate-400'}`}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </a>
            )
          })}
        </nav>

        <div className="px-5 mt-auto">
          <div className="p-3.5 rounded-xl bg-blue-600 text-white relative overflow-hidden shadow-md shadow-blue-600/20">
            <div className="relative z-10">
              <p className="text-[10px] opacity-80 mb-0.5">
                {offlineState.isOfflineMode ? 'وضع الأيقونات المحلي مفعّل' : 'الدعم الفني المباشر'}
              </p>
              <p className="text-xs font-bold">صيدلية الشفاء v2.0</p>
            </div>
            <div className="absolute -bottom-2 -left-2 opacity-10">
              <span className="material-symbols-outlined text-5xl">support_agent</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area with React.Suspense for code-split routes */}
      <main className="lg:mr-[260px] mr-0 pt-20 px-4 sm:px-8 pb-12 transition-all">
        <Suspense fallback={<PageLoadingFallback />}>
          {route === 'dashboard' && <DashboardPage key={`dash-${dataVersion}`} onNavigate={setRoute} globalQuery={query} />}
          {route === 'pos' && <POSPage key={`pos-${dataVersion}`} addToast={addToast} globalQuery={query} activeCashier={activeCashier} />}
          {route === 'inventory' && <InventoryPage key={`inv-${dataVersion}`} addToast={addToast} globalQuery={query} />}
          {route === 'returns' && <ReturnsPage key={`ret-${dataVersion}`} addToast={addToast} globalQuery={query} />}
          {route === 'accounts' && <AccountsPage key={`acc-${dataVersion}`} addToast={addToast} globalQuery={query} activeCashier={activeCashier} />}
          {route === 'staff' && <StaffPage key={`staff-${dataVersion}`} addToast={addToast} globalQuery={query} onStaffChange={loadStaff} />}
          {route === 'reports' && <ReportsPage key={`rep-${dataVersion}`} addToast={addToast} globalQuery={query} />}
        </Suspense>

        {/* Suppliers Route */}
        {route === 'suppliers' && (
          <>
            <div className="flex flex-wrap justify-between items-end mb-8 gap-4">
              <div>
                <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
                  <span className="material-symbols-outlined text-blue-600 text-3xl">local_shipping</span>
                  إدارة الموردين
                </h2>
                <p className="text-sm text-slate-500">عرض وإدارة شركات توريد الأدوية والمستلزمات الطبية والديون القائمة.</p>
              </div>
              <div className="flex items-center gap-3">
                {selectedIds.length > 0 && <div className="text-xs font-bold text-primary bg-blue-50 px-3 py-1.5 rounded-lg">{selectedIds.length} محدد</div>}
                <button
                  onClick={()=>setModal({type:'add'})}
                  className="bg-primary text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-md shadow-blue-500/20 active:scale-95 transition text-xs"
                >
                  <span className="material-symbols-outlined text-lg">add</span>
                  إضافة مورد جديد
                </button>
              </div>
            </div>

            {/* Live Computed KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
              <div className="glass-card p-5 rounded-2xl border border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 mb-1">إجمالي الموردين</p>
                  <h3 className="text-2xl font-black text-slate-900 font-mono">{suppliers.length} شركة</h3>
                </div>
                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
                  <span className="material-symbols-outlined text-2xl">group</span>
                </div>
              </div>

              <div className="glass-card p-5 rounded-2xl border border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 mb-1">إجمالي المستحقات (الديون)</p>
                  <h3 className="text-2xl font-black text-rose-600 font-mono">{totalDues.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} ر.س</h3>
                </div>
                <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center">
                  <span className="material-symbols-outlined text-2xl">receipt</span>
                </div>
              </div>

              <div className="glass-card p-5 rounded-2xl border border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 mb-1">الموردين النشطين</p>
                  <h3 className="text-2xl font-black text-emerald-600 font-mono">{suppliers.filter(s=>s.status==='نشط').length} نشط</h3>
                </div>
                <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                  <span className="material-symbols-outlined text-2xl">verified</span>
                </div>
              </div>

              <div className="glass-card p-5 rounded-2xl border border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 mb-1">طلبات معلقة</p>
                  <h3 className="text-2xl font-black text-amber-600 font-mono">{suppliers.filter(s=>s.status!=='نشط').length} موردين</h3>
                </div>
                <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center">
                  <span className="material-symbols-outlined text-2xl">pending_actions</span>
                </div>
              </div>
            </div>

            {/* Table Card */}
            <div className="glass-card rounded-2xl overflow-hidden shadow-sm border border-slate-200/60">
              <div className="px-6 py-4 border-b border-slate-200/60 flex justify-between items-center bg-white/40">
                <div className="flex gap-2 items-center">
                  {['الكل','أدوية','مستلزمات','تجميل'].map(tab=> (
                    <button
                      key={tab}
                      onClick={()=>{setFilter(tab); setPage(1)}}
                      className={`text-xs font-bold px-3 py-1.5 rounded-lg transition ${filter===tab? 'bg-primary text-white shadow-xs':'text-slate-500 hover:bg-slate-100'}`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button title="تصدير CSV" onClick={downloadCSV} className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 transition">
                    <span className="material-symbols-outlined text-lg">download</span>
                  </button>
                </div>
              </div>

              {selectedIds.length > 0 && (
                <div className="px-6 py-2.5 bg-blue-50/60 border-b border-blue-100 flex items-center justify-between text-xs">
                  <span className="font-bold text-primary">{selectedIds.length} عناصر محددة</span>
                  <div className="flex gap-2">
                    <button onClick={()=>setConfirm({type:'delete', ids:[...selectedIds], title:'حذف الموردين', message:'هل تريد بالتأكيد حذف الموردين المحددين؟'})} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-medium hover:bg-rose-700">حذف المحدد</button>
                    <button onClick={()=>setSelectedIds([])} className="px-3 py-1 border border-slate-200 rounded-lg hover:bg-white">إلغاء</button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="bg-slate-50/80 text-slate-400 border-b border-slate-100 font-bold uppercase">
                      <th className="px-4 py-3.5 text-center"><input type="checkbox" checked={pageItems.length>0 && pageItems.every(si=> selectedIds.includes(si.id))} onChange={selectAllPage} className="table-checkbox" aria-label="تحديد الكل" /></th>
                      <th onClick={()=>toggleSort('name')} className="px-6 py-3.5 cursor-pointer hover:text-slate-600">المورد</th>
                      <th onClick={()=>toggleSort('category')} className="px-6 py-3.5 cursor-pointer hover:text-slate-600">التصنيف</th>
                      <th onClick={()=>toggleSort('contact')} className="px-6 py-3.5 cursor-pointer hover:text-slate-600">مسؤول التواصل</th>
                      <th onClick={()=>toggleSort('balance')} className="px-6 py-3.5 cursor-pointer hover:text-slate-600">الرصيد المستحق</th>
                      <th className="px-6 py-3.5">الحالة</th>
                      <th onClick={()=>toggleSort('last')} className="px-6 py-3.5 cursor-pointer hover:text-slate-600">آخر توريد</th>
                      <th className="px-6 py-3.5 text-center">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pageItems.map(s=> (
                      <SupplierRow
                        key={s.id}
                        s={s}
                        query={query}
                        selected={selectedIds.includes(s.id)}
                        onToggleSelect={handleToggleSelect}
                        onEdit={handleEditRow}
                        onView={handleViewRow}
                        onDelete={handleDeleteRow}
                      />
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <Pagination
                page={page}
                totalItems={filtered.length}
                perPage={perPage}
                onPageChange={goToPage}
                itemLabel="مورد"
              />
            </div>
          </>
        )}

        {/* Supplier Modals */}
        {modal && (
          <div className="modal-backdrop" onClick={()=>setModal(null)}>
            <div className="modal max-w-lg w-full bg-white rounded-2xl p-6 shadow-2xl" onClick={e=>e.stopPropagation()}>
              {modal.type==='view' && modal.supplier && (
                <div className="text-xs space-y-3">
                  <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                    <h3 className="text-base font-bold text-slate-800">{modal.supplier.name}</h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold">{modal.supplier.category}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 py-2">
                    <div><span className="text-slate-400">المدينة:</span> <span className="font-bold text-slate-700">{modal.supplier.city}</span></div>
                    <div><span className="text-slate-400">مسؤول التواصل:</span> <span className="font-bold text-slate-700">{modal.supplier.contact}</span></div>
                    <div><span className="text-slate-400">رقم الهاتف:</span> <span className="font-mono font-bold text-slate-700">{modal.supplier.phone}</span></div>
                    <div><span className="text-slate-400">الرصيد المستحق:</span> <span className="font-mono font-bold text-rose-600">{modal.supplier.balance}</span></div>
                    <div><span className="text-slate-400">حالة التوريد:</span> <span className="font-bold text-emerald-600">{modal.supplier.status}</span></div>
                    <div><span className="text-slate-400">آخر عملية توريد:</span> <span className="font-mono text-slate-700">{modal.supplier.last}</span></div>
                  </div>
                  <div className="mt-4 flex justify-end">
                    <button onClick={()=>setModal(null)} className="px-5 py-2 bg-primary text-white rounded-xl font-bold">إغلاق</button>
                  </div>
                </div>
              )}
              {modal.type==='add' && (
                <AddEditForm onCancel={()=>setModal(null)} onSave={handleAdd} />
              )}
              {modal.type==='edit' && modal.supplier && (
                <AddEditForm initial={modal.supplier} onCancel={()=>setModal(null)} onSave={handleEdit} />
              )}
            </div>
          </div>
        )}

        {confirm && (
          <ConfirmDialog
            open={!!confirm}
            title={confirm.title}
            message={confirm.message}
            onConfirm={()=>performDelete(confirm.ids)}
            onCancel={()=>setConfirm(null)}
            confirmText="حذف"
          />
        )}

        {/* Dynamic Live Notifications Popover */}
        {notificationsOpen && (
          <div className="fixed left-6 top-[72px] w-80 bg-white rounded-2xl shadow-xl border border-slate-100 p-4 z-50 text-xs max-h-96 overflow-y-auto">
            <div className="flex justify-between items-center mb-3 pb-2 border-b">
              <h4 className="font-bold text-slate-800">تنبيهات النظام الحية ({liveAlerts.length})</h4>
              <button onClick={()=>setNotificationsOpen(false)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </div>
            {liveAlerts.length === 0 ? (
              <div className="py-6 text-center text-slate-400">
                لا توجد تنبيهات عاجلة حالياً
              </div>
            ) : (
              <ul className="space-y-2">
                {liveAlerts.map((al) => (
                  <li
                    key={al.id}
                    onClick={() => {
                      setRoute(al.targetRoute)
                      setNotificationsOpen(false)
                    }}
                    className={`p-2.5 rounded-xl border cursor-pointer transition hover:opacity-90 ${
                      al.severity === 'warning'
                        ? 'bg-amber-50/60 text-amber-900 border-amber-100'
                        : al.severity === 'info'
                        ? 'bg-blue-50/60 text-blue-900 border-blue-100'
                        : 'bg-slate-50 text-slate-700 border-slate-100'
                    }`}
                  >
                    <div className="font-bold">{al.title}</div>
                    <div className="text-[10px] opacity-80 mt-0.5">{al.detail}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Settings Modal */}
        {settingsOpen && (
          <div className="modal-backdrop" onClick={()=>setSettingsOpen(false)}>
            <div className="modal max-w-md w-full bg-white rounded-2xl p-6 shadow-2xl text-xs" onClick={e=>e.stopPropagation()}>
              <h3 className="text-base font-bold text-slate-800 mb-4 pb-2 border-b">إعدادات النظام</h3>

              {/* Active Cashier / Pharmacist Selector */}
              <div className="mb-4">
                <label className="font-bold text-slate-800 block mb-1">الصيدلي المناوب (الكاشير النشط)</label>
                <p className="text-[11px] text-slate-400 mb-2">يُستخدم هذا الاسم تلقائياً في فواتير نقطة البيع وسندات الصرف والمرتجعات.</p>
                <select
                  value={activeCashier}
                  onChange={e => handleChangeActiveCashier(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl outline-none focus:border-primary bg-white font-bold text-slate-800"
                >
                  {activeCashierOptions.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between mb-4 pt-3 border-t border-slate-100">
                <div>
                  <p className="font-bold text-slate-800">الوضع الداكن (Dark Mode)</p>
                  <p className="text-[11px] text-slate-400">تفعيل السمة الليلية لراحة العين</p>
                </div>
                <label className="switch">
                  <input type="checkbox" checked={themeDark} onChange={e=>setThemeDark(e.target.checked)} />
                  <span className="slider" />
                </label>
              </div>

              <div className="flex items-center justify-between mb-4 pt-3 border-t border-slate-100">
                <div className="pl-3">
                  <p className="font-bold text-slate-800">وضع الأيقونات المحلي بدون إنترنت (Offline Fallback)</p>
                  <p className="text-[11px] text-slate-400">
                    التصميم مدمج محلياً 100%؛ هذا الخيار يبدّل الأيقونات إلى SVG محلي فوراً (ويعمل تلقائياً عند انقطاع النت).
                  </p>
                </div>
                <label className="switch shrink-0">
                  <input
                    type="checkbox"
                    checked={Boolean(offlineState.manualOffline)}
                    onChange={e=>handleToggleOfflineMode(e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 mb-4 text-[11px] flex items-center justify-between">
                <span className="text-slate-500">حالة الأيقونات والتصميم:</span>
                <span className={`font-bold ${offlineState.isOfflineMode ? 'text-amber-600' : 'text-emerald-600'}`}>
                  {offlineState.isOfflineMode ? 'تصميم محلي + أيقونات SVG محلية' : 'تصميم محلي + خطوط Google'}
                </span>
              </div>

              {/* Full System JSON Backup & Restore */}
              <div className="pt-3 border-t border-slate-100 mb-4">
                <p className="font-bold text-slate-800 mb-1">النسخ الاحتياطي واستعادة البيانات (JSON)</p>
                <p className="text-[11px] text-slate-400 mb-2.5">حفظ أو استعادة كافة بيانات الصيدلية (المخزون، الفواتير، الخزينة، الموردين، المرتجعات، الموظفين).</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="py-2 px-3 bg-blue-50 text-blue-700 border border-blue-200 rounded-xl font-bold hover:bg-blue-100 transition flex items-center justify-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-base">backup</span>
                    تصدير نسخة
                  </button>
                  <button
                    type="button"
                    onClick={() => restoreInputRef.current?.click()}
                    className="py-2 px-3 bg-slate-50 text-slate-700 border border-slate-200 rounded-xl font-bold hover:bg-slate-100 transition flex items-center justify-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-base">restore</span>
                    استعادة نسخة
                  </button>
                  <input
                    ref={restoreInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleRestoreBackup}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t">
                <button onClick={()=>setSettingsOpen(false)} className="px-5 py-2 bg-primary text-white font-bold rounded-xl">حفظ وإغلاق</button>
              </div>
            </div>
          </div>
        )}

        {/* Toasts */}
        <div className="toast-container">
          {toasts.map(t=> (
            <div key={t.id} className={`toast flex items-center gap-2 font-medium shadow-lg ${
              t.type === 'error' ? 'border-r-4 border-rose-500 text-rose-700' : (t.type === 'success' ? 'border-r-4 border-emerald-500 text-emerald-800' : 'border-r-4 border-blue-500 text-slate-800')
            }`}>
              <span className="material-symbols-outlined text-lg">
                {t.type === 'error' ? 'error' : (t.type === 'success' ? 'check_circle' : 'info')}
              </span>
              <span>{t.message}</span>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}

function AddEditForm({initial, onCancel, onSave}){
  const [form, setForm] = useState(initial || {name:'',city:'',contact:'',phone:'',balance:'0.00 ر.س',category:'أدوية',status:'نشط',last:new Date().toISOString().slice(0,10).replace(/-/g,'/')})
  const [error, setError] = useState('')
  useEffect(()=>{ if(initial) setForm(initial); setError('') },[initial])
  function submit(e){
    e.preventDefault()
    if(!form.name.trim()){
      setError('يرجى إدخال اسم شركة التوريد.')
      return
    }
    const parsedBalance = api.parseCurrencyAmount(form.balance)
    if (parsedBalance < 0) {
      setError('لا يمكن أن يكون الرصيد المستحق قيمة سالبة.')
      return
    }
    setError('')
    onSave(form)
  }
  return (
    <form onSubmit={submit} className="space-y-4 text-xs">
      <div className="flex justify-between items-center pb-3 border-b border-slate-100">
        <h3 className="text-base font-bold text-slate-800">{initial? 'تعديل بيانات مورد':'إضافة مورد جديد'}</h3>
        <button type="button" onClick={onCancel} className="text-slate-400 hover:text-slate-600">
          <span className="material-symbols-outlined text-lg">close</span>
        </button>
      </div>
      {error && (
        <div className="p-2.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl font-bold">
          {error}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="font-bold text-slate-600 block mb-1">اسم شركة التوريد *</label>
          <input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="مثال: مستودع أدوية الحياة" className="w-full p-2.5 border rounded-xl outline-none focus:border-primary" />
        </div>
        <div>
          <label className="font-bold text-slate-600 block mb-1">المدينة / المقر</label>
          <input value={form.city} onChange={e=>setForm({...form,city:e.target.value})} placeholder="مثال: الرياض" className="w-full p-2.5 border rounded-xl outline-none focus:border-primary" />
        </div>
        <div>
          <label className="font-bold text-slate-600 block mb-1">مسؤول التواصل</label>
          <input value={form.contact} onChange={e=>setForm({...form,contact:e.target.value})} placeholder="الاسم" className="w-full p-2.5 border rounded-xl outline-none focus:border-primary" />
        </div>
        <div>
          <label className="font-bold text-slate-600 block mb-1">رقم الهاتف</label>
          <input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="05XXXXXXXX" className="w-full p-2.5 border rounded-xl font-mono outline-none focus:border-primary" />
        </div>
        <div>
          <label className="font-bold text-slate-600 block mb-1">التصنيف</label>
          <select value={form.category} onChange={e=>setForm({...form,category:e.target.value})} className="w-full p-2.5 border rounded-xl outline-none focus:border-primary bg-white">
            <option>أدوية</option>
            <option>مستلزمات</option>
            <option>تجميل</option>
          </select>
        </div>
        <div>
          <label className="font-bold text-slate-600 block mb-1">الرصيد المستحق الحالي</label>
          <input value={form.balance} onChange={e=>setForm({...form,balance:e.target.value})} placeholder="0.00 ر.س" className="w-full p-2.5 border rounded-xl font-mono outline-none focus:border-primary font-bold" />
        </div>
      </div>
      <div className="flex gap-2 justify-end pt-3 border-t">
        <button type="button" onClick={onCancel} className="px-4 py-2 border rounded-xl hover:bg-slate-50 font-medium">إلغاء</button>
        <button type="submit" className="px-6 py-2 bg-primary text-white rounded-xl font-bold hover:bg-blue-700 shadow-sm">حفظ</button>
      </div>
    </form>
  )
}
