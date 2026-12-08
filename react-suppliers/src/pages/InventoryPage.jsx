import React, { useState, useEffect, useMemo, useDeferredValue } from 'react'
import * as api from '../api'
import ConfirmDialog from '../components/ConfirmDialog'
import Highlight from '../components/Highlight'
import Pagination from '../components/Pagination'
import { exportToCsvFile } from '../utils/csv'

export default function InventoryPage({ addToast, globalQuery = '' }){
  const [medicines, setMedicines] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('الكل')
  const [specialFilter, setSpecialFilter] = useState('الكل') // 'الكل' | 'lowStock' | 'expiringSoon'
  const [page, setPage] = useState(1)
  const perPage = 10
  const [modal, setModal] = useState(null) // { type: 'add' | 'edit', medicine }
  const [confirmDelete, setConfirmDelete] = useState(null) // medicineId

  async function load(){
    try{
      setLoading(true)
      // لا نمرر query هنا لتجنب تصفية القائمة عند تغيير التبويب مع بقاء نص بحث قديم (إصلاح BUG-05)
      const data = await api.getMedicines({
        category: selectedCategory,
        filterStatus: specialFilter
      })
      setMedicines(data || [])
    }catch(err){
      console.error(err)
      addToast && addToast('فشل تحميل بيانات المخزون', 'error')
    }finally{
      setLoading(false)
    }
  }

  useEffect(()=>{
    load()
  },[selectedCategory, specialFilter])

  // البحث المحلي التفاعلي غير المعطل لواجهة الإدخال (مع دعم البحث الشامل من الهيدر)
  const effectiveQuery = query.trim() ? query : globalQuery
  const deferredQuery = useDeferredValue(effectiveQuery)
  const filteredMedicines = useMemo(()=>{
    if(!deferredQuery.trim()) return medicines
    const q = deferredQuery.trim().toLowerCase()
    return medicines.filter(m => 
      m.name.toLowerCase().includes(q) ||
      m.scientificName.toLowerCase().includes(q) ||
      m.barcode.includes(q) ||
      m.company.toLowerCase().includes(q)
    )
  }, [medicines, deferredQuery])

  useEffect(() => {
    setPage(1)
  }, [selectedCategory, specialFilter, deferredQuery])

  const pageItems = useMemo(() => {
    const start = (page - 1) * perPage
    return filteredMedicines.slice(start, start + perPage)
  }, [filteredMedicines, page])

  // حساب الإحصائيات الحية
  const threshold60Days = useMemo(() => new Date(Date.now() + 60 * 24 * 60 * 60 * 1000), [])
  const stats = useMemo(()=>{
    const totalItems = medicines.length
    const lowStockCount = medicines.filter(m => m.stock <= m.minStock).length
    const expiringCount = medicines.filter(m => new Date(m.expiryDate) <= threshold60Days).length
    const totalValuation = medicines.reduce((acc, m) => acc + (m.stock * m.purchasePrice), 0)

    return { totalItems, lowStockCount, expiringCount, totalValuation }
  }, [medicines, threshold60Days])

  // إضافة دواء جديد
  async function handleAdd(formData){
    try{
      const created = await api.addMedicine(formData)
      setMedicines(prev => [created, ...prev])
      setModal(null)
      addToast && addToast(`تمت إضافة الدواء "${created.name}" بنجاح`, 'success')
    }catch(err){
      console.error(err)
      addToast && addToast('فشل إضافة الدواء', 'error')
    }
  }

  // تعديل بيانات دواء
  async function handleEdit(formData){
    try{
      const updated = await api.updateMedicine(formData)
      setMedicines(prev => prev.map(m => m.id === updated.id ? updated : m))
      setModal(null)
      addToast && addToast(`تم تحديث بيانات "${updated.name}" بنجاح`, 'success')
    }catch(err){
      console.error(err)
      addToast && addToast('فشل تحديث الدواء', 'error')
    }
  }

  // حذف دواء
  async function handleDelete(id){
    try{
      await api.deleteMedicine(id)
      setMedicines(prev => prev.filter(m => m.id !== id))
      setConfirmDelete(null)
      addToast && addToast('تم حذف الدواء من المخزون بنجاح', 'info')
    }catch(err){
      console.error(err)
      addToast && addToast('فشل حذف الدواء', 'error')
    }
  }

  // تصدير كشف الجرد CSV (متوافق مع Excel العربي ومحصّن ضد حقن الصيغ)
  function downloadCSV(){
    const headers = ['المعرف', 'الباركود', 'اسم الدواء', 'الاسم العلمي', 'التصنيف', 'الشركة', 'سعر الشراء', 'سعر البيع', 'الكمية', 'الصلاحية', 'الحالة']
    const rows = filteredMedicines.map(m => [
      m.id,
      m.barcode,
      m.name,
      m.scientificName,
      m.category,
      m.company,
      m.purchasePrice,
      m.sellingPrice,
      m.stock,
      m.expiryDate,
      m.status
    ])
    exportToCsvFile({
      filename: `inventory_report_${new Date().toISOString().slice(0,10)}.csv`,
      headers,
      rows
    })
  }

  return (
    <div className="dir-rtl w-full">
      {/* Title & Action */}
      <div className="flex flex-wrap justify-between items-end mb-8 gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
            <span className="material-symbols-outlined text-blue-600 text-3xl">inventory_2</span>
            إدارة المخزون والأدوية
          </h2>
          <p className="text-sm text-slate-500">متابعة أرصدة الأدوية، تواريخ الصلاحية، الأسعار، وحدود الطلب الحرجة.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={downloadCSV}
            className="px-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-700 font-bold flex items-center gap-2 hover:bg-slate-50 transition shadow-xs text-sm"
          >
            <span className="material-symbols-outlined text-lg">download</span>
            تصدير كشف الجرد (CSV)
          </button>
          <button 
            onClick={()=>setModal({ type: 'add' })}
            className="px-5 py-2.5 bg-primary text-white font-bold rounded-xl flex items-center gap-2 hover:bg-blue-700 active:scale-95 transition shadow-md shadow-blue-500/20 text-sm"
          >
            <span className="material-symbols-outlined text-lg">add_circle</span>
            إضافة دواء جديد
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <div className="glass-card p-5 rounded-2xl flex items-center justify-between border border-slate-100">
          <div>
            <p className="text-xs text-slate-400 font-medium mb-1">إجمالي الأصناف المسجلة</p>
            <h3 className="text-2xl font-black text-slate-800 font-mono">{stats.totalItems} صنف</h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <span className="material-symbols-outlined text-2xl">medication</span>
          </div>
        </div>

        <div 
          onClick={()=>setSpecialFilter(specialFilter==='lowStock'?'الكل':'lowStock')}
          className={`glass-card p-5 rounded-2xl flex items-center justify-between border cursor-pointer transition ${
            specialFilter === 'lowStock' ? 'border-amber-400 bg-amber-50/40' : 'border-slate-100 hover:border-amber-200'
          }`}
        >
          <div>
            <p className="text-xs text-amber-600 font-bold mb-1">نواقص المخزون (تحت الحد)</p>
            <h3 className="text-2xl font-black text-amber-700 font-mono">{stats.lowStockCount} أصناف</h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <span className="material-symbols-outlined text-2xl">warning</span>
          </div>
        </div>

        <div 
          onClick={()=>setSpecialFilter(specialFilter==='expiringSoon'?'الكل':'expiringSoon')}
          className={`glass-card p-5 rounded-2xl flex items-center justify-between border cursor-pointer transition ${
            specialFilter === 'expiringSoon' ? 'border-rose-400 bg-rose-50/40' : 'border-slate-100 hover:border-rose-200'
          }`}
        >
          <div>
            <p className="text-xs text-rose-600 font-bold mb-1">أدوية قاربت على الانتهاء</p>
            <h3 className="text-2xl font-black text-rose-700 font-mono">{stats.expiringCount} أصناف</h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
            <span className="material-symbols-outlined text-2xl">event_busy</span>
          </div>
        </div>

        <div className="glass-card p-5 rounded-2xl flex items-center justify-between border border-slate-100">
          <div>
            <p className="text-xs text-slate-400 font-medium mb-1">القيمة التقديرية للمخزون</p>
            <h3 className="text-2xl font-black text-emerald-700 font-mono">{stats.totalValuation.toLocaleString('en-US', {maximumFractionDigits: 0})} ر.س</h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <span className="material-symbols-outlined text-2xl">account_balance_wallet</span>
          </div>
        </div>
      </div>

      {/* Filter and Table Card */}
      <div className="glass-card rounded-2xl overflow-hidden shadow-sm border border-slate-200/60">
        {/* Controls Bar */}
        <div className="p-4 border-b border-slate-200/60 flex flex-wrap justify-between items-center gap-4 bg-white/40">
          {/* Category Tabs */}
          <div className="flex items-center gap-2">
            {['الكل', 'أدوية', 'مستلزمات', 'تجميل'].map(cat => (
              <button
                key={cat}
                onClick={()=>setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  selectedCategory === cat 
                    ? 'bg-primary text-white shadow-xs' 
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative min-w-[280px]">
            <span className="material-symbols-outlined absolute right-3 top-2.5 text-slate-400 text-lg">search</span>
            <input 
              type="text" 
              value={query}
              onChange={e=>setQuery(e.target.value)}
              placeholder="ابحث بالاسم، الباركود، الشركة..."
              className="w-full bg-white border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* Special Filter Badges Indicator */}
        {specialFilter !== 'الكل' && (
          <div className="px-6 py-2.5 bg-amber-50/70 border-b border-amber-100 flex justify-between items-center text-xs">
            <span className="font-bold text-amber-800 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-base">filter_alt</span>
              تصفية مفعلة: {specialFilter === 'lowStock' ? 'عرض الأصناف التي قاربت على النفاد فقط' : 'عرض الأصناف قريبة الانتهاء (أقل من 60 يوم)'}
            </span>
            <button 
              onClick={()=>setSpecialFilter('الكل')}
              className="text-amber-700 underline font-medium hover:text-amber-900"
            >
              إلغاء التصفية وعرض الكل
            </button>
          </div>
        )}

        {/* Inventory Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="bg-slate-50/80 text-slate-400 border-b border-slate-100 font-bold uppercase tracking-wider">
                <th className="px-6 py-3.5">الباركود</th>
                <th className="px-6 py-3.5">اسم الصنف والاسم العلمي</th>
                <th className="px-6 py-3.5">التصنيف</th>
                <th className="px-6 py-3.5">سعر التكلفة</th>
                <th className="px-6 py-3.5">سعر البيع</th>
                <th className="px-6 py-3.5">المخزون الحالي</th>
                <th className="px-6 py-3.5">تاريخ الصلاحية</th>
                <th className="px-6 py-3.5 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    <span className="material-symbols-outlined text-3xl animate-spin mb-1">progress_activity</span>
                    <p>جارٍ تحميل الأصناف...</p>
                  </td>
                </tr>
              ) : filteredMedicines.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400 font-bold">
                    لا توجد أصناف تطابق معايير البحث
                  </td>
                </tr>
              ) : (
                pageItems.map(m => {
                  const isOutOfStock = m.stock <= 0
                  const isLow = m.stock > 0 && m.stock <= m.minStock
                  const isExpiring = new Date(m.expiryDate) <= threshold60Days

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-6 py-4 font-mono font-bold text-slate-500">
                        <Highlight text={m.barcode} query={effectiveQuery} />
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-800 text-sm">
                          <Highlight text={m.name} query={effectiveQuery} />
                        </div>
                        <div className="text-slate-400 text-[11px]">
                          <Highlight text={m.scientificName} query={effectiveQuery} /> • <span className="text-slate-500">{m.company}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700">
                          {m.category}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-mono text-slate-600">
                        {Number(m.purchasePrice).toFixed(2)} ر.س
                      </td>
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">
                        {Number(m.sellingPrice).toFixed(2)} ر.س
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-800 text-sm">{m.stock}</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isOutOfStock ? 'bg-rose-100 text-rose-700' : (isLow ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700')
                          }`}>
                            {m.status}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`font-mono text-xs px-2 py-1 rounded ${
                          isExpiring ? 'bg-rose-50 text-rose-700 font-bold border border-rose-200' : 'text-slate-600'
                        }`}>
                          {m.expiryDate}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button 
                            onClick={()=>setModal({ type: 'edit', medicine: m })}
                            className="p-1 text-slate-400 hover:text-blue-600 transition" 
                            title="تعديل الدواء"
                          >
                            <span className="material-symbols-outlined text-lg">edit</span>
                          </button>
                          <button 
                            onClick={()=>setConfirmDelete(m.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 transition" 
                            title="حذف من المخزون"
                          >
                            <span className="material-symbols-outlined text-lg">delete</span>
                          </button>
                        </div>
                      </td>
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

      {/* Add / Edit Modal */}
      {modal && (
        <div className="modal-backdrop" onClick={()=>setModal(null)}>
          <div className="modal max-w-xl w-full bg-white rounded-2xl p-6 shadow-2xl" onClick={e=>e.stopPropagation()}>
            <MedicineForm 
              initial={modal.medicine} 
              onCancel={()=>setModal(null)} 
              onSave={modal.type === 'edit' ? handleEdit : handleAdd} 
            />
          </div>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      {confirmDelete && (
        <ConfirmDialog 
          open={!!confirmDelete}
          title="حذف صنف من المخزون"
          message="هل أنت متأكد من رغبتك في حذف هذا الدواء؟ سيؤدي ذلك لحذف سجله نهائياً."
          onConfirm={()=>handleDelete(confirmDelete)}
          onCancel={()=>setConfirmDelete(null)}
          confirmText="حذف الصنف"
        />
      )}
    </div>
  )
}

function MedicineForm({ initial, onCancel, onSave }){
  const [form, setForm] = useState(initial || {
    name: '',
    scientificName: '',
    barcode: `${Math.floor(628100000000 + Math.random()*99999999)}`,
    category: 'أدوية',
    company: '',
    purchasePrice: '',
    sellingPrice: '',
    stock: 50,
    minStock: 15,
    expiryDate: new Date(Date.now() + 365*24*60*60*1000).toISOString().slice(0,10),
    location: 'رف عام'
  })
  const [error, setError] = useState('')

  function submit(e){
    e.preventDefault()
    if(!form.name.trim()){
      setError('يرجى إدخال الاسم التجاري للدواء.')
      return
    }
    const purchase = Number(form.purchasePrice || 0)
    const selling = Number(form.sellingPrice || 0)
    const stock = Number(form.stock || 0)
    const minStock = Number(form.minStock || 0)
    if (purchase < 0 || selling < 0 || stock < 0 || minStock < 0) {
      setError('لا يمكن إدخال قيم سالبة للأسعار أو الكميات.')
      return
    }
    setError('')
    onSave(form)
  }

  function generateBarcode(){
    setForm(prev => ({
      ...prev,
      barcode: `${Math.floor(628100000000 + Math.random()*99999999)}`
    }))
  }

  return (
    <form onSubmit={submit} className="space-y-4 text-xs">
      <div className="flex justify-between items-center pb-3 border-b border-slate-100">
        <h3 className="text-base font-bold text-slate-800">
          {initial ? 'تعديل بيانات دواء' : 'إضافة دواء جديد للمخزون'}
        </h3>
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
        <div className="col-span-2 sm:col-span-1">
          <label className="font-bold text-slate-600 block mb-1">الاسم التجاري للدواء *</label>
          <input 
            type="text" 
            required 
            value={form.name} 
            onChange={e=>setForm({...form, name: e.target.value})}
            placeholder="مثال: بانادول إكسترا"
            className="w-full p-2.5 border rounded-xl outline-none focus:border-primary"
          />
        </div>

        <div className="col-span-2 sm:col-span-1">
          <label className="font-bold text-slate-600 block mb-1">الاسم العلمي والمادة الفعالة</label>
          <input 
            type="text" 
            value={form.scientificName} 
            onChange={e=>setForm({...form, scientificName: e.target.value})}
            placeholder="مثال: Paracetamol"
            className="w-full p-2.5 border rounded-xl outline-none focus:border-primary"
          />
        </div>

        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="font-bold text-slate-600">الباركود الدولي</label>
            <button type="button" onClick={generateBarcode} className="text-[10px] text-primary hover:underline">
              توليد تلقائي
            </button>
          </div>
          <input 
            type="text" 
            value={form.barcode} 
            onChange={e=>setForm({...form, barcode: e.target.value})}
            className="w-full p-2.5 border rounded-xl font-mono outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="font-bold text-slate-600 block mb-1">التصنيف الطبي</label>
          <select 
            value={form.category} 
            onChange={e=>setForm({...form, category: e.target.value})}
            className="w-full p-2.5 border rounded-xl outline-none focus:border-primary bg-white"
          >
            <option>أدوية</option>
            <option>مستلزمات</option>
            <option>تجميل</option>
          </select>
        </div>

        <div>
          <label className="font-bold text-slate-600 block mb-1">سعر الشراء (التكلفة) ر.س</label>
          <input 
            type="number" 
            min="0"
            step="0.01"
            value={form.purchasePrice} 
            onChange={e=>setForm({...form, purchasePrice: e.target.value})}
            placeholder="0.00"
            className="w-full p-2.5 border rounded-xl font-mono outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="font-bold text-slate-600 block mb-1">سعر البيع للجمهور ر.س *</label>
          <input 
            type="number" 
            min="0"
            step="0.01"
            required
            value={form.sellingPrice} 
            onChange={e=>setForm({...form, sellingPrice: e.target.value})}
            placeholder="0.00"
            className="w-full p-2.5 border rounded-xl font-mono outline-none focus:border-primary font-bold text-primary"
          />
        </div>

        <div>
          <label className="font-bold text-slate-600 block mb-1">الكمية الأولية بالمخزون</label>
          <input 
            type="number" 
            min="0"
            value={form.stock} 
            onChange={e=>setForm({...form, stock: e.target.value})}
            className="w-full p-2.5 border rounded-xl font-mono outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="font-bold text-slate-600 block mb-1">حد الطلب الأدنى للتنبيه</label>
          <input 
            type="number" 
            min="0"
            value={form.minStock} 
            onChange={e=>setForm({...form, minStock: e.target.value})}
            className="w-full p-2.5 border rounded-xl font-mono outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="font-bold text-slate-600 block mb-1">تاريخ انتهاء الصلاحية</label>
          <input 
            type="date" 
            value={form.expiryDate} 
            onChange={e=>setForm({...form, expiryDate: e.target.value})}
            className="w-full p-2.5 border rounded-xl font-mono outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="font-bold text-slate-600 block mb-1">الشركة المصنعة / الموزع</label>
          <input 
            type="text" 
            value={form.company} 
            onChange={e=>setForm({...form, company: e.target.value})}
            placeholder="مثال: GSK, Novartis"
            className="w-full p-2.5 border rounded-xl outline-none focus:border-primary"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
        <button 
          type="button" 
          onClick={onCancel}
          className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-medium hover:bg-slate-50 transition"
        >
          إلغاء
        </button>
        <button 
          type="submit"
          className="px-6 py-2 bg-primary text-white font-bold rounded-xl hover:bg-blue-700 transition shadow-sm"
        >
          حفظ الصنف
        </button>
      </div>
    </form>
  )
}
