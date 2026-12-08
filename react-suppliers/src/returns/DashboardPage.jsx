import React, { useState, useEffect, useMemo, useDeferredValue } from 'react'
import * as api from '../api'

const RANGE_OPTIONS = ['اليوم', 'آخر 7 أيام', 'آخر 30 يوم', 'الكل']

export default function DashboardPage({ onNavigate, globalQuery = '' }) {
  const [selectedRange, setSelectedRange] = useState('الكل')
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  async function loadStats(range){
    try{
      setLoading(true)
      const data = await api.getLiveDashboardStats(range)
      setStats(data)
    }catch(err){
      console.error(err)
    }finally{
      setLoading(false)
    }
  }

  useEffect(()=>{
    loadStats(selectedRange)
  },[selectedRange])

  const deferredQuery = useDeferredValue(globalQuery)

  const profitMargin = stats?.profitMarginPct ?? 0
  const healthyStockPct = stats?.healthyStockPct ?? 100

  const metrics = [
    {
      title: 'صافي الربح التقديري',
      value: stats?.netProfit || '0.00 ر.س',
      icon: 'payments',
      badge: `هامش ${profitMargin}%`,
      positive: profitMargin > 0,
      badgeIcon: profitMargin > 0 ? 'trending_up' : 'trending_down',
      color: 'bg-emerald-50 text-emerald-600'
    },
    {
      title: 'إجمالي المبيعات والفواتير',
      value: stats?.totalSales || '0 عملية',
      icon: 'shopping_cart',
      badge: `النطاق: ${selectedRange}`,
      positive: true,
      badgeIcon: 'calendar_month',
      color: 'bg-blue-50 text-blue-600'
    },
    {
      title: 'متوسط قيمة الفاتورة',
      value: stats?.avgBasket || '0.00 ر.س',
      icon: 'analytics',
      badge: `سلامة المخزون ${healthyStockPct}%`,
      positive: healthyStockPct >= 75,
      badgeIcon: healthyStockPct >= 75 ? 'verified' : 'warning',
      color: 'bg-indigo-50 text-indigo-600'
    }
  ]

  const products = useMemo(() => {
    const list = stats?.topProducts || []
    const q = deferredQuery.trim().toLowerCase()
    if (!q) return list
    return list.filter(p =>
      p.name?.toLowerCase().includes(q) ||
      p.id?.toLowerCase().includes(q) ||
      p.stock?.toLowerCase().includes(q)
    )
  }, [stats?.topProducts, deferredQuery])

  const alerts = [
    {
      type: 'error',
      icon: 'warning',
      title: 'نقص في المخزون (تحت حد الطلب)',
      message: `هناك ${stats?.lowStockCount || 0} أصناف وصلت للحد الأدنى من المخزون أو قاربت على النفاد.`,
      target: 'inventory'
    },
    {
      type: 'secondary',
      icon: 'hourglass_empty',
      title: 'أدوية قاربت على الانتهاء',
      message: `هناك ${stats?.expiringCount || 0} أصناف ستنتهي صلاحيتها خلال 60 يوماً.`,
      target: 'inventory'
    }
  ]

  const transactions = useMemo(() => {
    const list = stats?.recentSales || []
    const q = deferredQuery.trim().toLowerCase()
    if (!q) return list
    return list.filter(tx =>
      tx.invoiceNumber?.toLowerCase().includes(q) ||
      tx.pharmacist?.toLowerCase().includes(q) ||
      tx.customerName?.toLowerCase().includes(q) ||
      tx.paymentMethod?.toLowerCase().includes(q)
    )
  }, [stats?.recentSales, deferredQuery])

  return (
    <div className="dir-rtl w-full">
      {/* Header Section */}
      <div className="flex flex-wrap justify-between items-end mb-8 gap-4">
        <div>
          <h2 className="text-3xl font-black text-slate-800 mb-1">نظرة تشغيلية عامة</h2>
          <p className="text-sm text-slate-500">متابعة أداء الصيدلية والتحليلات المالية والتشغيلية في الوقت الفعلي.</p>
        </div>
        <div className="flex gap-3 items-center">
          <div className="bg-white px-3 py-1.5 rounded-xl border border-slate-200 flex items-center gap-2 shadow-xs text-xs font-bold text-slate-700">
            <span className="material-symbols-outlined text-base text-slate-400">calendar_month</span>
            <select
              aria-label="نطاق الفترة الزمنية"
              value={selectedRange}
              onChange={e => setSelectedRange(e.target.value)}
              className="bg-transparent border-none text-xs font-bold text-slate-700 focus:ring-0 outline-none py-0.5 pl-6 pr-1 cursor-pointer"
            >
              {RANGE_OPTIONS.map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
          {onNavigate && (
            <button 
              onClick={()=>onNavigate('pos')}
              className="bg-primary text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-blue-700 transition shadow-md shadow-blue-500/20 active:scale-95 text-xs"
            >
              <span className="material-symbols-outlined text-base">point_of_sale</span>
              <span>فاتورة جديدة (POS)</span>
            </button>
          )}
        </div>
      </div>

      {/* Bento Grid Layout */}
      <div className="grid grid-cols-12 gap-6">
        {/* Key Metrics */}
        {metrics.map((metric, idx) => (
          <div key={idx} className="col-span-12 md:col-span-4 glass-card p-6 rounded-2xl flex flex-col justify-between h-[170px] border border-slate-100 shadow-sm">
            <div className="flex justify-between items-start gap-2">
              <div className={`w-12 h-12 ${metric.color} rounded-2xl flex items-center justify-center shrink-0`}>
                <span className="material-symbols-outlined text-2xl">{metric.icon}</span>
              </div>
              <span className={`${metric.positive ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'} px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1`}>
                {metric.badge} <span className="material-symbols-outlined text-sm">{metric.badgeIcon}</span>
              </span>
            </div>
            <div>
              <div className="text-xs text-slate-400 mb-1">{metric.title}</div>
              <div className="text-2xl font-black text-slate-900 font-mono">
                {loading ? '...' : metric.value}
              </div>
            </div>
          </div>
        ))}

        {/* Inventory Analytics */}
        <div className="col-span-12 md:col-span-8 glass-card p-6 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-slate-800 text-base">أداء المخزون والأصناف الأكثر طلباً</h3>
            {onNavigate && (
              <button 
                onClick={()=>onNavigate('inventory')}
                className="text-primary text-xs font-bold hover:underline flex items-center gap-1"
              >
                إدارة المخزون
                <span className="material-symbols-outlined text-sm">arrow_left</span>
              </button>
            )}
          </div>
          <div className="space-y-3">
            {products.map((product) => (
              <div key={product.id} className="flex items-center gap-4 bg-white/60 p-3.5 rounded-xl hover:bg-white transition border border-slate-100">
                <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center font-bold text-xs">{product.id}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-slate-800 truncate">{product.name}</div>
                  <div className="text-xs text-slate-400">المخزون الحالي: {product.stock}</div>
                </div>
                <div className="text-left font-mono">
                  <div className="text-sm font-bold text-primary">{product.value}</div>
                  <div className="text-[11px] text-emerald-600 font-medium">{product.sales}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Alerts & Quick Actions */}
        <div className="col-span-12 md:col-span-4 glass-card p-6 rounded-2xl flex flex-col justify-between h-full border border-slate-100 shadow-sm">
          <div>
            <h3 className="font-bold text-slate-800 text-base mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-500">notifications_active</span>
              تنبيهات عاجلة
            </h3>
            <div className="space-y-3">
              {alerts.map((alert, idx) => (
                <div 
                  key={idx} 
                  onClick={()=>onNavigate && onNavigate(alert.target)}
                  className={`p-4 rounded-xl border-r-4 cursor-pointer hover:shadow-xs transition ${
                    alert.type === 'error' ? 'bg-rose-50/70 border-rose-500 text-rose-900' : 'bg-amber-50/70 border-amber-500 text-amber-900'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-lg mt-0.5">{alert.icon}</span>
                    <div>
                      <div className="text-xs font-bold">{alert.title}</div>
                      <div className="text-[11px] opacity-80 mt-1">{alert.message}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          {onNavigate && (
            <div className="mt-6">
              <button 
                onClick={()=>onNavigate('inventory')}
                className="w-full py-2.5 bg-white border border-primary text-primary font-bold rounded-xl text-xs hover:bg-blue-50 transition"
              >
                فحص ومعالجة التنبيهات في المخزون
              </button>
            </div>
          )}
        </div>

        {/* Recent Transactions Table */}
        <div className="col-span-12 glass-card rounded-2xl overflow-hidden border border-slate-200/60 shadow-sm">
          <div className="p-5 border-b border-slate-200/60 flex justify-between items-center bg-white/40">
            <h3 className="font-bold text-slate-800 text-sm">آخر فواتير المبيعات الصادرة</h3>
            {onNavigate && (
              <button 
                onClick={()=>onNavigate('reports')}
                className="text-primary font-bold flex items-center gap-1 text-xs hover:underline"
              >
                عرض كافة الفواتير 
                <span className="material-symbols-outlined text-base">chevron_left</span>
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-400 font-bold uppercase">
                  <th className="px-6 py-3.5">رقم العملية</th>
                  <th className="px-6 py-3.5">الوقت والتاريخ</th>
                  <th className="px-6 py-3.5">الصيدلي</th>
                  <th className="px-6 py-3.5">العميل</th>
                  <th className="px-6 py-3.5">نوع الدفع</th>
                  <th className="px-6 py-3.5">القيمة</th>
                  <th className="px-6 py-3.5">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-slate-400">لا توجد عمليات مبيعات حديثة</td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-4 font-mono font-bold text-primary">{tx.invoiceNumber}</td>
                      <td className="px-6 py-4 text-slate-500">{tx.timeFormatted || tx.date}</td>
                      <td className="px-6 py-4 font-medium text-slate-800">{tx.pharmacist}</td>
                      <td className="px-6 py-4 text-slate-600">{tx.customerName || 'عميل نقدي'}</td>
                      <td className="px-6 py-4 text-slate-700">{tx.paymentMethod}</td>
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">{Number(tx.total).toFixed(2)} ر.س</td>
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 bg-emerald-100 text-emerald-700 text-[10px] rounded-full font-bold">
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
