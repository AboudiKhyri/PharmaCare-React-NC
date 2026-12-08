import React, { useState, useEffect, useMemo, useDeferredValue } from 'react'
import * as api from '../api'
import MiniChart from '../components/MiniChart'
import Pagination from '../components/Pagination'
import { exportToCsvFile } from '../utils/csv'

export default function ReportsPage({ addToast, globalQuery = '' }){
  const [activeTab, setActiveTab] = useState('sales') // 'sales' | 'products' | 'alerts'
  const [sales, setSales] = useState([])
  const [medicines, setMedicines] = useState([])
  const [page, setPage] = useState(1)
  const perPage = 10
  const [loading, setLoading] = useState(true)

  async function loadData(){
    try{
      setLoading(true)
      const [salesData, medsData] = await Promise.all([
        api.getSales(),
        api.getMedicines()
      ])
      setSales(salesData || [])
      setMedicines(medsData || [])
    }catch(err){
      console.error(err)
      addToast && addToast('فشل تحميل بيانات التقارير', 'error')
    }finally{
      setLoading(false)
    }
  }

  useEffect(()=>{
    loadData()
  },[])

  const deferredQuery = useDeferredValue(globalQuery)

  const filteredSales = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    if (!q) return sales
    return sales.filter(s =>
      s.invoiceNumber?.toLowerCase().includes(q) ||
      s.pharmacist?.toLowerCase().includes(q) ||
      s.customerName?.toLowerCase().includes(q) ||
      s.paymentMethod?.toLowerCase().includes(q)
    )
  }, [sales, deferredQuery])

  const filteredMedicines = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    if (!q) return medicines
    return medicines.filter(m =>
      m.name?.toLowerCase().includes(q) ||
      m.scientificName?.toLowerCase().includes(q) ||
      m.category?.toLowerCase().includes(q) ||
      m.barcode?.includes(q)
    )
  }, [medicines, deferredQuery])

  // حسابات تقرير المبيعات
  const salesSummary = useMemo(()=>{
    const totalRev = filteredSales.reduce((acc, s) => acc + (Number(s.total)||0), 0)
    const totalVat = filteredSales.reduce((acc, s) => acc + (Number(s.vat)||0), 0)
    const totalNet = filteredSales.reduce((acc, s) => acc + (Number(s.subtotal)||0), 0)
    const count = filteredSales.length
    const avg = count > 0 ? (totalRev / count) : 0

    return { totalRev, totalVat, totalNet, count, avg }
  }, [filteredSales])

  // بيانات الرسم البياني الحية (مجمّعة حسب الفواتير وطرق الدفع المسجلة فعلياً)
  const chartData = useMemo(() => {
    if (filteredSales.length === 0) {
      return { values: [0], labels: ['لا توجد مبيعات'] }
    }
    const recent = [...filteredSales].slice(0, 6).reverse()
    return {
      values: recent.map(s => Number(s.total) || 0),
      labels: recent.map(s => s.invoiceNumber || `#${s.id}`)
    }
  }, [filteredSales])

  // حساب تنبيهات النواقص والصلاحيات القريبة مرة واحدة داخل useMemo دون تكرار new Date()
  const criticalAlerts = useMemo(() => {
    const threshold60Days = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000)
    return filteredMedicines
      .map(m => {
        const isLow = m.stock <= m.minStock
        const isExpiring = new Date(m.expiryDate) <= threshold60Days
        return { ...m, isLow, isExpiring }
      })
      .filter(m => m.isLow || m.isExpiring)
  }, [filteredMedicines])

  // إعادة الصفحة إلى 1 عند تغيير التبويب أو نص البحث
  useEffect(() => {
    setPage(1)
  }, [activeTab, deferredQuery])

  const paginatedSales = useMemo(() => {
    const start = (page - 1) * perPage
    return filteredSales.slice(start, start + perPage)
  }, [filteredSales, page])

  const paginatedMedicines = useMemo(() => {
    const start = (page - 1) * perPage
    return filteredMedicines.slice(start, start + perPage)
  }, [filteredMedicines, page])

  const paginatedAlerts = useMemo(() => {
    const start = (page - 1) * perPage
    return criticalAlerts.slice(start, start + perPage)
  }, [criticalAlerts, page])

  // تصدير CSV لنتائج البحث المفلترة حالياً (إصلاح BUG-07 مع UTF-8 BOM وحماية صيغ Excel)
  function downloadReportCSV(){
    let headers = []
    let rows = []
    let filename = 'report.csv'
    const todayStamp = new Date().toISOString().slice(0,10)

    if(activeTab === 'sales'){
      headers = ['رقم الفاتورة', 'التاريخ', 'الصيدلي', 'العميل', 'طريقة الدفع', 'المجموع قبل الضريبة', 'الضريبة 15%', 'الإجمالي النهائي']
      rows = filteredSales.map(s => [s.invoiceNumber, s.timeFormatted || s.date, s.pharmacist, s.customerName, s.paymentMethod, s.subtotal, s.vat, s.total])
      filename = `sales_report_${todayStamp}.csv`
    } else if(activeTab === 'products'){
      headers = ['اسم الصنف', 'التصنيف', 'سعر التكلفة', 'سعر البيع', 'هامش الربح للعلبة', 'الكمية المتوفرة']
      rows = filteredMedicines.map(m => [m.name, m.category, m.purchasePrice, m.sellingPrice, (Number(m.sellingPrice) - Number(m.purchasePrice)).toFixed(2), m.stock])
      filename = `products_profit_report_${todayStamp}.csv`
    } else {
      headers = ['الصنف', 'النوع', 'الكمية الحالية', 'حد الطلب', 'تاريخ الصلاحية', 'الحالة']
      rows = criticalAlerts.map(m => [m.name, m.category, m.stock, m.minStock, m.expiryDate, m.status])
      filename = `critical_stock_report_${todayStamp}.csv`
    }

    exportToCsvFile({ filename, headers, rows })
  }

  return (
    <div className="dir-rtl w-full">
      {/* Title Bar */}
      <div className="flex flex-wrap justify-between items-end mb-8 gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
            <span className="material-symbols-outlined text-blue-600 text-3xl">assessment</span>
            التقارير والإحصائيات التحليلية
          </h2>
          <p className="text-sm text-slate-500">استعراض حركة المبيعات، مؤشرات الربحية، وتقارير النواقص والرواكد.</p>
        </div>
        <button 
          onClick={downloadReportCSV}
          className="px-5 py-2.5 bg-primary text-white font-bold rounded-xl flex items-center gap-2 hover:bg-blue-700 active:scale-95 transition shadow-md shadow-blue-500/20 text-sm"
        >
          <span className="material-symbols-outlined text-lg">download</span>
          تصدير التقرير الحالي (CSV)
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 mb-6 gap-2">
        <button
          onClick={()=>setActiveTab('sales')}
          className={`px-5 py-3 font-bold text-sm border-b-2 flex items-center gap-2 transition ${
            activeTab === 'sales' ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <span className="material-symbols-outlined text-lg">receipt_long</span>
          تقرير المبيعات والفواتير
        </button>
        <button
          onClick={()=>setActiveTab('products')}
          className={`px-5 py-3 font-bold text-sm border-b-2 flex items-center gap-2 transition ${
            activeTab === 'products' ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <span className="material-symbols-outlined text-lg">trending_up</span>
          ربحية الأصناف ومجمل الربح
        </button>
        <button
          onClick={()=>setActiveTab('alerts')}
          className={`px-5 py-3 font-bold text-sm border-b-2 flex items-center gap-2 transition ${
            activeTab === 'alerts' ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <span className="material-symbols-outlined text-lg">warning</span>
          تقرير النواقص والرواكد (طلبيات الموردين)
        </button>
      </div>

      {/* Tab 1: Sales Report */}
      {activeTab === 'sales' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="glass-card p-5 rounded-2xl border border-slate-100">
              <p className="text-xs text-slate-400 mb-1">إجمالي إيراد المبيعات</p>
              <h3 className="text-2xl font-black text-slate-900 font-mono">{salesSummary.totalRev.toFixed(2)} ر.س</h3>
            </div>
            <div className="glass-card p-5 rounded-2xl border border-slate-100">
              <p className="text-xs text-slate-400 mb-1">عدد الفواتير الصادرة</p>
              <h3 className="text-2xl font-black text-blue-600 font-mono">{salesSummary.count} فاتورة</h3>
            </div>
            <div className="glass-card p-5 rounded-2xl border border-slate-100">
              <p className="text-xs text-slate-400 mb-1">ضريبة القيمة المضافة المحصلة</p>
              <h3 className="text-2xl font-black text-emerald-600 font-mono">{salesSummary.totalVat.toFixed(2)} ر.س</h3>
            </div>
            <div className="glass-card p-5 rounded-2xl border border-slate-100">
              <p className="text-xs text-slate-400 mb-1">متوسط قيمة الفاتورة (السلة)</p>
              <h3 className="text-2xl font-black text-indigo-600 font-mono">{salesSummary.avg.toFixed(2)} ر.س</h3>
            </div>
          </div>

          {/* Sales Visual Mini Chart (Live Data) */}
          <div className="glass-card p-6 rounded-2xl border border-slate-200/60 shadow-sm">
            <h4 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-blue-600">bar_chart</span>
              مخطط قيم الفواتير الصادرة الأخيرة (بيانات حية)
            </h4>
            <MiniChart
              values={chartData.values}
              labels={chartData.labels}
              height={140}
            />
          </div>

          {/* Invoices Table */}
          <div className="glass-card rounded-2xl border border-slate-200/60 overflow-hidden shadow-sm">
            <div className="p-4 bg-slate-50/80 border-b border-slate-200/60 flex justify-between items-center">
              <h4 className="font-bold text-slate-800 text-sm">تفاصيل فواتير المبيعات المسجلة</h4>
              <span className="text-xs text-slate-400">{filteredSales.length} فاتورة</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-400 border-b border-slate-100 font-bold uppercase">
                    <th className="px-6 py-3.5">رقم الفاتورة</th>
                    <th className="px-6 py-3.5">التاريخ والوقت</th>
                    <th className="px-6 py-3.5">الصيدلي</th>
                    <th className="px-6 py-3.5">العميل</th>
                    <th className="px-6 py-3.5">طريقة الدفع</th>
                    <th className="px-6 py-3.5">عدد الأصناف</th>
                    <th className="px-6 py-3.5 font-bold">الإجمالي النهائي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan="7" className="py-10 text-center text-slate-400">جارٍ تحميل الفواتير...</td>
                    </tr>
                  ) : paginatedSales.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-10 text-center text-slate-400 font-bold">لا توجد فواتير مطابقة للبحث</td>
                    </tr>
                  ) : (
                    paginatedSales.map((s, idx) => (
                      <tr key={s.id || idx} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4 font-mono font-bold text-primary">{s.invoiceNumber}</td>
                        <td className="px-6 py-4 text-slate-500">{s.timeFormatted || s.date}</td>
                        <td className="px-6 py-4 font-medium text-slate-800">{s.pharmacist}</td>
                        <td className="px-6 py-4 text-slate-600">{s.customerName}</td>
                        <td className="px-6 py-4">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[11px]">{s.paymentMethod}</span>
                        </td>
                        <td className="px-6 py-4 font-mono">{s.items?.length || 0} أصناف</td>
                        <td className="px-6 py-4 font-mono font-bold text-slate-900 text-sm">{Number(s.total).toFixed(2)} ر.س</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              totalItems={filteredSales.length}
              perPage={perPage}
              onPageChange={setPage}
              itemLabel="فاتورة"
            />
          </div>
        </div>
      )}

      {/* Tab 2: Products Profitability */}
      {activeTab === 'products' && (
        <div className="glass-card rounded-2xl border border-slate-200/60 overflow-hidden shadow-sm">
          <div className="p-4 bg-slate-50/80 border-b border-slate-200/60 flex justify-between items-center">
            <h4 className="font-bold text-slate-800 text-sm">معدل ربحية الأصناف وهامش الربح للوحدة</h4>
            <span className="text-xs text-slate-400">{filteredMedicines.length} صنف</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-400 border-b border-slate-100 font-bold">
                  <th className="px-6 py-3.5">الصنف</th>
                  <th className="px-6 py-3.5">التصنيف</th>
                  <th className="px-6 py-3.5">سعر التكلفة</th>
                  <th className="px-6 py-3.5">سعر البيع</th>
                  <th className="px-6 py-3.5 text-emerald-700 font-bold">هامش الربح للعلبة</th>
                  <th className="px-6 py-3.5">نسبة الربح %</th>
                  <th className="px-6 py-3.5">الرصيد بالمخزن</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedMedicines.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-10 text-center text-slate-400 font-bold">لا توجد أصناف مطابقة للبحث</td>
                  </tr>
                ) : (
                  paginatedMedicines.map((m, idx) => {
                    const margin = Number(m.sellingPrice) - Number(m.purchasePrice)
                    const percentage = m.purchasePrice > 0 ? ((margin / m.purchasePrice) * 100).toFixed(1) : 0
                    return (
                      <tr key={m.id || idx} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-800">{m.name}</div>
                          <div className="text-[11px] text-slate-400">{m.scientificName}</div>
                        </td>
                        <td className="px-6 py-4"><span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px]">{m.category}</span></td>
                        <td className="px-6 py-4 font-mono">{Number(m.purchasePrice).toFixed(2)} ر.س</td>
                        <td className="px-6 py-4 font-mono font-bold text-slate-900">{Number(m.sellingPrice).toFixed(2)} ر.س</td>
                        <td className="px-6 py-4 font-mono font-bold text-emerald-600">+{margin.toFixed(2)} ر.س</td>
                        <td className="px-6 py-4 font-mono font-bold text-emerald-700">{percentage}%</td>
                        <td className="px-6 py-4 font-mono">{m.stock} علبة</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalItems={filteredMedicines.length}
            perPage={perPage}
            onPageChange={setPage}
            itemLabel="صنف"
          />
        </div>
      )}

      {/* Tab 3: Alerts & Stagnant Stock */}
      {activeTab === 'alerts' && (
        <div className="glass-card rounded-2xl border border-slate-200/60 overflow-hidden shadow-sm">
          <div className="p-4 bg-slate-50/80 border-b border-slate-200/60 flex justify-between items-center">
            <h4 className="font-bold text-slate-800 text-sm">تقرير الأصناف الحرجة (النواقص والصلاحيات القريبة)</h4>
            <span className="text-xs text-slate-400">{criticalAlerts.length} صنف حرج</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-400 border-b border-slate-100 font-bold">
                  <th className="px-6 py-3.5">الصنف</th>
                  <th className="px-6 py-3.5">الرصيد الحالي</th>
                  <th className="px-6 py-3.5">حد الطلب الأدنى</th>
                  <th className="px-6 py-3.5">تاريخ الصلاحية</th>
                  <th className="px-6 py-3.5">الإجراء المقترح</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedAlerts.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-10 text-center text-slate-400 font-bold">لا توجد تنبيهات حرجة حالياً</td>
                  </tr>
                ) : (
                  paginatedAlerts.map((m, idx) => (
                    <tr key={m.id || idx} className="hover:bg-slate-50/60 transition">
                      <td className="px-6 py-4 font-bold text-slate-800">{m.name}</td>
                      <td className="px-6 py-4 font-mono font-bold text-slate-800">{m.stock} علبة</td>
                      <td className="px-6 py-4 font-mono text-slate-500">{m.minStock}</td>
                      <td className="px-6 py-4 font-mono">
                        <span className={m.isExpiring ? 'text-rose-600 font-bold' : 'text-slate-600'}>{m.expiryDate}</span>
                      </td>
                      <td className="px-6 py-4">
                        {m.isLow && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[11px] ml-2">
                            طلب شراء عاجل من المورد
                          </span>
                        )}
                        {m.isExpiring && (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[11px]">
                            تجهيز مرتجع للمورد
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalItems={criticalAlerts.length}
            perPage={perPage}
            onPageChange={setPage}
            itemLabel="صنف"
          />
        </div>
      )}
    </div>
  )
}
