import React, { useEffect, useState, useMemo, useDeferredValue } from 'react'
import * as api from '../api'
import ReturnForm from '../components/ReturnForm'
import ReturnDetails from '../components/ReturnDetails'
import FilterDialog from '../components/FilterDialog'
import ConfirmDialog from '../components/ConfirmDialog'
import Pagination from '../components/Pagination'
import { escapeHtml } from '../utils/sanitize'
import { exportToCsvFile } from '../utils/csv'

export default function ReturnsPage({ addToast, globalQuery = '' }){
  const [list, setList] = useState([])
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const perPage = 10
  const [filterOpen, setFilterOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [formInitial, setFormInitial] = useState(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [detailsEntry, setDetailsEntry] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [selectedIds, setSelectedIds] = useState([])

  async function load(){
    try{
      setLoading(true)
      const [res, salesData] = await Promise.all([
        api.getReturns({page:1, perPage:10000}),
        api.getSales()
      ])
      setList(res.items || [])
      setSales(salesData || [])
    }catch(e){
      console.error(e)
      addToast && addToast('فشل تحميل المرتجعات','error')
    }finally{
      setLoading(false)
    }
  }

  useEffect(()=>{ load() },[])

  // تصفية المرتجعات عند استخدام شريط البحث الشامل في الهيدر
  const deferredGlobalQuery = useDeferredValue(globalQuery)
  const displayedList = useMemo(() => {
    const q = deferredGlobalQuery.trim().toLowerCase()
    if (!q) return list
    return list.filter(r =>
      r.ref?.toLowerCase().includes(q) ||
      r.type?.toLowerCase().includes(q) ||
      r.status?.toLowerCase().includes(q) ||
      r.note?.toLowerCase().includes(q) ||
      String(r.amount || '').toLowerCase().includes(q)
    )
  }, [list, deferredGlobalQuery])

  useEffect(() => {
    setPage(1)
  }, [deferredGlobalQuery, list.length])

  const pageItems = useMemo(() => {
    const start = (page - 1) * perPage
    return displayedList.slice(start, start + perPage)
  }, [displayedList, page])

  // حساب الإحصائيات الحية
  const stats = useMemo(()=>{
    const totalAmount = displayedList.reduce((acc, r) => {
      const num = api.parseCurrencyAmount(r.amount)
      return acc + num
    }, 0)

    const pendingCount = displayedList.filter(r => r.status === 'قيد المراجعة').length
    const completedCount = displayedList.filter(r => r.status === 'مكتمل').length
    const acceptanceRate = displayedList.length > 0 ? ((completedCount / displayedList.length) * 100).toFixed(1) : 100

    return { totalAmount, pendingCount, acceptanceRate }
  }, [displayedList])

  function openAdd(type){
    setFormInitial({ type, amount: '0.00 ر.س', status: 'قيد المراجعة', date: new Date().toLocaleString('ar-SA'), note: '' })
    setFormOpen(true)
  }

  function openEdit(entry){
    setFormInitial(entry)
    setFormOpen(true)
  }

  async function handleSave(data){
    try{
      if (data.id) {
        const prev = list.find(r => r.id === data.id)
        const prevDeducted = typeof prev?.deductedAmount === 'number'
          ? prev.deductedAmount
          : (prev?.treasuryDeducted ? api.parseCurrencyAmount(prev.amount) : 0)
        const updated = await api.updateReturn(data)
        const nextDeducted = typeof updated.deductedAmount === 'number' ? updated.deductedAmount : 0
        setList(current => current.map(r => r.id === updated.id ? updated : r))
        setFormOpen(false)
        if (prevDeducted === 0 && nextDeducted > 0) {
          addToast && addToast(`تم تحديث واعتماد المرتجع ${updated.ref} وخصم ${updated.amount} من رصيد الخزينة`, 'success')
        } else if (prevDeducted !== nextDeducted) {
          addToast && addToast(`تم تحديث المرتجع ${updated.ref} وتسوية فرق رصيد الخزينة تلقائياً`, 'success')
        } else {
          addToast && addToast(`تم تحديث بيانات المرتجع ${updated.ref} بنجاح`, 'success')
        }
      } else {
        const created = await api.addReturn(data)
        setList(prev => [created, ...prev])
        setFormOpen(false)
        if (created.treasuryDeducted) {
          addToast && addToast(`تم تسجيل المرتجع ${created.ref} وخصم ${created.amount} من رصيد الخزينة`, 'success')
        } else {
          addToast && addToast(`تم إضافة المرتجع ${created.ref} بنجاح (قيد المراجعة)`, 'success')
        }
      }
    }catch(e){
      console.error(e)
      addToast && addToast('فشل حفظ بيانات المرتجع','error')
    }
  }

  async function handleApproveReturn(entry){
    try{
      const updated = await api.updateReturn({ ...entry, status: 'مكتمل' })
      setList(prev => prev.map(r => r.id === updated.id ? updated : r))
      addToast && addToast(`تم اعتماد المرتجع ${updated.ref} وخصم ${updated.amount} من رصيد الخزينة`, 'success')
    }catch(e){
      console.error(e)
      addToast && addToast('فشل اعتماد المرتجع', 'error')
    }
  }

  async function handleDelete(ids){
    try{
      const hadDeducted = list.some(r => ids.includes(r.id) && (r.deductedAmount > 0 || r.treasuryDeducted))
      await api.deleteReturns(ids)
      setList(prev=>prev.filter(r=>!ids.includes(r.id)))
      setSelectedIds(prev=>prev.filter(id=>!ids.includes(id)))
      setConfirm(null)
      addToast && addToast(
        hadDeducted
          ? 'تم حذف السجلات المحددة وعكس مبالغ المرتجعات المكتملة إلى رصيد الخزينة تلقائياً'
          : 'تم حذف السجلات بنجاح',
        'info'
      )
    }catch(e){
      console.error(e)
      addToast && addToast('فشل الحذف','error')
    }
  }

  function toggleSelect(id){
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x=>x!==id) : [...prev, id])
  }

  function selectAll(){
    const ids = pageItems.map(r=>r.id)
    const all = ids.length > 0 && ids.every(id=> selectedIds.includes(id))
    if(all) setSelectedIds(prev => prev.filter(id => !ids.includes(id)))
    else setSelectedIds(prev => Array.from(new Set([...prev, ...ids])))
  }

  // تفعيل الفلتر الحقيقي
  async function handleApplyFilter(filterData){
    try{
      setLoading(true)
      const res = await api.getReturns({
        page: 1,
        perPage: 10000,
        typeFilter: filterData.type,
        statusFilter: filterData.status
      })
      setList(res.items || [])
      setPage(1)
      setFilterOpen(false)
      addToast && addToast('تم تطبيق الفلترة على سجلات المرتجعات', 'info')
    }catch(err){
      console.error(err)
      addToast && addToast('فشل تطبيق الفلتر', 'error')
    }finally{
      setLoading(false)
    }
  }

  function downloadReturnsCSV(ids){
    const targetRows = ids && ids.length > 0 ? displayedList.filter(r => ids.includes(r.id)) : displayedList
    const rows = targetRows.map(r => [r.id, r.ref, r.type, r.date, r.amount, r.status, r.note])
    const headers = ['المعرف','رقم المرتجع','النوع','التاريخ','المبلغ','الحالة','ملاحظة']
    exportToCsvFile({
      filename: `returns_${new Date().toISOString().slice(0,10)}.csv`,
      headers,
      rows
    })
  }

  function openDetails(entry){
    setDetailsEntry(entry)
    setDetailsOpen(true)
  }

  // طباعة آمنة ضد هجمات XSS باستخدام أداة escapeHtml المشتركة
  function printEntry(entry){
    const w = window.open('', '_blank', 'width=450,height=550')
    if(!w) return

    const html = `
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8">
        <title>إيصال مرتجع - ${escapeHtml(entry.ref)}</title>
        <style>
          body { font-family: sans-serif; font-size: 13px; line-height: 1.5; padding: 20px; color: #111; }
          .center { text-align: center; }
          .dashed { border-top: 1px dashed #ccc; margin: 12px 0; }
          .bold { font-weight: bold; }
          .row { display: flex; justify-content: space-between; margin-bottom: 6px; }
        </style>
      </head>
      <body>
        <div class="center">
          <h2 style="margin: 0;">صيدلية الشفاء</h2>
          <p style="margin: 4px 0; color: #555;">إيصال استرجاع معتمد</p>
          <h3 style="margin: 4px 0; color: #0059bb;">${escapeHtml(entry.ref)}</h3>
        </div>
        <div class="dashed"></div>
        <div class="row"><span>نوع المرتجع:</span><span class="bold">${escapeHtml(entry.type)}</span></div>
        <div class="row"><span>تاريخ الاسترجاع:</span><span>${escapeHtml(entry.date)}</span></div>
        <div class="row"><span>حالة الطلب:</span><span class="bold">${escapeHtml(entry.status)}</span></div>
        <div class="dashed"></div>
        <div class="row bold" style="font-size: 15px;">
          <span>المبلغ المرتجع:</span>
          <span>${escapeHtml(entry.amount)}</span>
        </div>
        <div class="dashed"></div>
        <div>
          <span style="color: #666;">ملاحظات الفحص:</span>
          <p style="background: #f9f9f9; padding: 8px; border-radius: 6px; margin-top: 4px;">${escapeHtml(entry.note || 'لا توجد ملاحظات')}</p>
        </div>
      </body>
      </html>
    `
    w.document.write(html)
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 250)
  }

  return (
    <div className="w-full dir-rtl">
      {/* Header Bar */}
      <div className="flex flex-wrap justify-between items-end mb-8 gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
            <span className="material-symbols-outlined text-blue-600 text-3xl">assignment_return</span>
            مركز المرتجعات والتسويات
          </h2>
          <p className="text-sm text-slate-500">إدارة عمليات الاسترجاع المالي وتسوية المبالغ المستردة تلقائياً من رصيد الخزينة.</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={()=>downloadReturnsCSV()}
            className="bg-white border border-slate-200 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-bold hover:bg-slate-50 transition-all flex items-center gap-2 shadow-xs"
          >
            <span className="material-symbols-outlined text-lg">download</span>
            تصدير السجل (CSV)
          </button>
          <button
            onClick={()=>setFilterOpen(true)}
            className="bg-white border border-slate-200 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-bold hover:bg-slate-50 transition-all flex items-center gap-2 shadow-xs"
          >
            <span className="material-symbols-outlined text-lg">filter_list</span>
            تصفية السجلات
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Card 1: Bill Return */}
        <div className="col-span-12 md:col-span-6 group">
          <div
            onClick={()=>openAdd('مرتجع فاتورة')}
            className="glass-card p-6 rounded-2xl h-full flex flex-col justify-between hover:shadow-lg transition-all duration-300 cursor-pointer border-r-4 border-r-primary overflow-hidden"
          >
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
                <span className="material-symbols-outlined text-2xl" style={{fontVariationSettings:`'FILL' 1`}}>receipt_long</span>
              </div>
              <span className="bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-xs font-bold">الأكثر استخداماً</span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-primary mb-1">مرتجع فاتورة</h3>
              <p className="text-xs text-slate-500 mb-4">إرجاع مالي مرتبط برقم فاتورة بيع محددة مع خصم تلقائي للمبلغ المسترد من رصيد الخزينة عند الاعتماد.</p>
              <div className="flex items-center text-primary font-bold text-xs group-hover:gap-2 transition-all">
                <span>بدء العملية</span>
                <span className="material-symbols-outlined mr-1 text-sm">arrow_back</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: General Return */}
        <div className="col-span-12 md:col-span-6 group">
          <div
            onClick={()=>openAdd('مرتجع عام')}
            className="glass-card p-6 rounded-2xl h-full flex flex-col justify-between hover:shadow-lg transition-all duration-300 cursor-pointer border-r-4 border-r-secondary overflow-hidden"
          >
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 bg-secondary/10 text-secondary rounded-xl flex items-center justify-center">
                <span className="material-symbols-outlined text-2xl" style={{fontVariationSettings:`'FILL' 1`}}>inventory</span>
              </div>
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-700 mb-1">مرتجع عام</h3>
              <p className="text-xs text-slate-500 mb-4">تسجيل تسوية أو مرتجع مالي عام بدون فاتورة محددة، مع خصم القيمة المعتمدة من صندوق الخزينة.</p>
              <div className="flex items-center text-secondary font-bold text-xs group-hover:gap-2 transition-all">
                <span>بدء العملية</span>
                <span className="material-symbols-outlined mr-1 text-sm">arrow_back</span>
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic KPI Stats */}
        <div className="col-span-12 sm:col-span-6 lg:col-span-4">
          <div className="glass-card p-5 rounded-2xl flex items-center gap-4 border border-slate-100">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">trending_down</span>
            </div>
            <div>
              <p className="text-slate-400 text-xs">إجمالي المرتجعات المسجلة</p>
              <h4 className="text-xl font-bold text-slate-900 font-mono">{stats.totalAmount.toFixed(2)} ر.س</h4>
            </div>
          </div>
        </div>

        <div className="col-span-12 sm:col-span-6 lg:col-span-4">
          <div className="glass-card p-5 rounded-2xl flex items-center gap-4 border border-slate-100">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">history</span>
            </div>
            <div>
              <p className="text-slate-400 text-xs">عمليات قيد المراجعة</p>
              <h4 className="text-xl font-bold text-slate-900 font-mono">{stats.pendingCount} عملية</h4>
            </div>
          </div>
        </div>

        <div className="col-span-12 sm:col-span-6 lg:col-span-4">
          <div className="glass-card p-5 rounded-2xl flex items-center gap-4 border border-slate-100">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">check_circle</span>
            </div>
            <div>
              <p className="text-slate-400 text-xs">نسبة القبول والاعتماد</p>
              <h4 className="text-xl font-bold text-slate-900 font-mono">{stats.acceptanceRate}%</h4>
            </div>
          </div>
        </div>

        {/* Returns Table Card */}
        <div className="col-span-12">
          <div className="glass-card rounded-2xl overflow-hidden border border-slate-200/60 shadow-sm">
            <div className="px-6 py-4 flex justify-between items-center border-b border-slate-200/60 bg-white/40">
              <h3 className="font-bold text-slate-800 text-sm">سجل عمليات المرتجعات</h3>
              <div className="flex items-center gap-3">
                {selectedIds.length > 0 ? (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500 font-medium">{selectedIds.length} محدد</span>
                    <button
                      onClick={()=>setConfirm({type:'delete', ids:[...selectedIds], title:'حذف المحدد', message:'هل تريد حذف المرتجعات المحددة؟ سيتم عكس أي مبالغ مخصومة للمرتجعات المكتملة وإعادتها لرصيد الخزينة تلقائياً.'})}
                      className="px-3 py-1 bg-rose-600 text-white rounded-lg text-xs font-medium hover:bg-rose-700 transition"
                    >
                      حذف
                    </button>
                    <button
                      onClick={()=>downloadReturnsCSV(selectedIds)}
                      className="px-3 py-1 border border-slate-200 rounded-lg text-xs font-medium hover:bg-slate-50 transition"
                    >
                      تصدير CSV
                    </button>
                    <button
                      onClick={()=>setSelectedIds([])}
                      className="px-3 py-1 border border-slate-200 rounded-lg text-xs font-medium hover:bg-slate-50 transition"
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={load}
                    className="text-primary font-bold text-xs hover:underline flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-sm">refresh</span>
                    عرض الكل / إعادة التحميل
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-100 text-slate-400 font-bold uppercase">
                    <th className="px-4 py-3.5 text-center">
                      <input
                        type="checkbox"
                        className="table-checkbox"
                        checked={pageItems.length > 0 && pageItems.every(r => selectedIds.includes(r.id))}
                        onChange={selectAll}
                        aria-label="تحديد الكل"
                      />
                    </th>
                    <th className="px-6 py-3.5">رقم المرتجع</th>
                    <th className="px-6 py-3.5">النوع</th>
                    <th className="px-6 py-3.5">التاريخ والوقت</th>
                    <th className="px-6 py-3.5">المبلغ</th>
                    <th className="px-6 py-3.5">الحالة</th>
                    <th className="px-6 py-3.5 text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-400">
                        <span className="material-symbols-outlined text-3xl animate-spin mb-1">progress_activity</span>
                        <p>جارٍ تحميل المرتجعات...</p>
                      </td>
                    </tr>
                  ) : displayedList.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-400 font-bold">
                        لا توجد سجلات مرتجعات مطابقة حالياً
                      </td>
                    </tr>
                  ) : (
                    pageItems.map(r => (
                      <tr key={r.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-4 text-center align-middle">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(r.id)}
                            onChange={()=>toggleSelect(r.id)}
                            className="table-checkbox"
                            aria-label={`تحديد ${r.ref}`}
                          />
                        </td>
                        <td className="px-6 py-4 font-mono font-bold text-primary">{r.ref}</td>
                        <td className="px-6 py-4 font-medium text-slate-800">{r.type}</td>
                        <td className="px-6 py-4 text-slate-500">{r.date}</td>
                        <td className="px-6 py-4 font-mono font-bold text-slate-900">{r.amount}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${
                            r.status === 'مكتمل' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                          }`}>
                            <span className={`w-1.5 h-1.5 ${r.status === 'مكتمل' ? 'bg-emerald-500' : 'bg-amber-500'} rounded-full`} />
                            {r.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {r.status !== 'مكتمل' && (
                              <button
                                onClick={()=>handleApproveReturn(r)}
                                className="text-emerald-600 hover:text-emerald-700 transition-colors p-1"
                                title="اعتماد المرتجع وخصم المبلغ من الخزينة"
                              >
                                <span className="material-symbols-outlined text-lg">task_alt</span>
                              </button>
                            )}
                            <button
                              onClick={()=>openEdit(r)}
                              className="text-slate-400 hover:text-primary transition-colors p-1"
                              title="تعديل المرتجع"
                            >
                              <span className="material-symbols-outlined text-lg">edit</span>
                            </button>
                            <button
                              onClick={()=>printEntry(r)}
                              className="text-slate-400 hover:text-primary transition-colors p-1"
                              title="طباعة الإيصال الآمن"
                            >
                              <span className="material-symbols-outlined text-lg">print</span>
                            </button>
                            <button
                              onClick={()=>openDetails(r)}
                              className="text-slate-400 hover:text-primary transition-colors p-1"
                              title="عرض التفاصيل"
                            >
                              <span className="material-symbols-outlined text-lg">visibility</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <Pagination
              page={page}
              totalItems={displayedList.length}
              perPage={perPage}
              onPageChange={setPage}
              itemLabel="مرتجع"
            />
          </div>
        </div>
      </div>

      {/* Forms & Dialogs */}
      {formOpen && (
        <div className="modal-backdrop" onClick={()=>setFormOpen(false)}>
          <div className="modal max-w-lg w-full bg-white rounded-2xl p-6 shadow-2xl" onClick={e=>e.stopPropagation()}>
            <ReturnForm initial={formInitial} sales={sales} onCancel={()=>setFormOpen(false)} onSave={handleSave} />
          </div>
        </div>
      )}

      {detailsOpen && detailsEntry && (
        <div className="modal-backdrop" onClick={()=>setDetailsOpen(false)}>
          <div className="modal max-w-md w-full bg-white rounded-2xl p-6 shadow-2xl" onClick={e=>e.stopPropagation()}>
            <ReturnDetails entry={detailsEntry} onClose={()=>setDetailsOpen(false)} onPrint={()=>printEntry(detailsEntry)} />
          </div>
        </div>
      )}

      {filterOpen && (
        <FilterDialog
          open={filterOpen}
          onClose={()=>setFilterOpen(false)}
          onApply={handleApplyFilter}
        />
      )}

      {confirm && (
        <ConfirmDialog
          open={!!confirm}
          title={confirm.title}
          message={confirm.message}
          onConfirm={()=>handleDelete(confirm.ids)}
          onCancel={()=>setConfirm(null)}
          confirmText={confirm.confirmText || 'حذف'}
        />
      )}
    </div>
  )
}
