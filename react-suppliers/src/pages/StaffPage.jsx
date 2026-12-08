import React, { useState, useEffect, useMemo, useDeferredValue } from 'react'
import * as api from '../api'
import ConfirmDialog from '../components/ConfirmDialog'

export default function StaffPage({ addToast, globalQuery = '', onStaffChange }){
  const [staffList, setStaffList] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null) // { type: 'add' | 'edit', staff }
  const [confirmDelete, setConfirmDelete] = useState(null) // staffId

  async function load(){
    try{
      setLoading(true)
      const data = await api.getStaff()
      setStaffList(data || [])
    }catch(err){
      console.error(err)
      addToast && addToast('فشل تحميل قائمة الموظفين', 'error')
    }finally{
      setLoading(false)
    }
  }

  useEffect(()=>{
    load()
  },[])

  const deferredQuery = useDeferredValue(globalQuery)
  const filteredStaff = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    if (!q) return staffList
    return staffList.filter(emp =>
      emp.name?.toLowerCase().includes(q) ||
      emp.role?.toLowerCase().includes(q) ||
      emp.phone?.includes(q) ||
      emp.shift?.toLowerCase().includes(q) ||
      emp.status?.toLowerCase().includes(q)
    )
  }, [staffList, deferredQuery])

  async function handleAdd(formData){
    try{
      const created = await api.addStaff(formData)
      setStaffList(prev => [created, ...prev])
      setModal(null)
      onStaffChange && onStaffChange()
      addToast && addToast(`تم إضافة الموظف "${created.name}" بنجاح`, 'success')
    }catch(err){
      console.error(err)
      addToast && addToast('فشل إضافة الموظف', 'error')
    }
  }

  async function handleEdit(formData){
    try{
      const updated = await api.updateStaff(formData)
      setStaffList(prev => prev.map(s => s.id === updated.id ? updated : s))
      setModal(null)
      onStaffChange && onStaffChange()
      addToast && addToast(`تم تحديث بيانات "${updated.name}" بنجاح`, 'success')
    }catch(err){
      console.error(err)
      addToast && addToast('فشل تحديث بيانات الموظف', 'error')
    }
  }

  async function handleDelete(id){
    try{
      await api.deleteStaff(id)
      setStaffList(prev => prev.filter(s => s.id !== id))
      setConfirmDelete(null)
      onStaffChange && onStaffChange()
      addToast && addToast('تم حذف الموظف بنجاح', 'info')
    }catch(err){
      console.error(err)
      addToast && addToast('فشل حذف الموظف', 'error')
    }
  }

  async function handleToggleStatus(id){
    try{
      const updated = await api.toggleStaffStatus(id)
      setStaffList(prev => prev.map(s => s.id === id ? updated : s))
      onStaffChange && onStaffChange()
      addToast && addToast(`تم تغيير حالة "${updated.name}" إلى: ${updated.status}`, 'info')
    }catch(err){
      console.error(err)
      addToast && addToast('فشل تغيير الحالة', 'error')
    }
  }

  return (
    <div className="dir-rtl w-full">
      {/* Title Bar */}
      <div className="flex flex-wrap justify-between items-end mb-8 gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
            <span className="material-symbols-outlined text-blue-600 text-3xl">badge</span>
            شؤون الموظفين والصلاحيات
          </h2>
          <p className="text-sm text-slate-500">إدارة حسابات الصيادلة، الكاشيرات، الصلاحيات، ونوبات العمل اليومية.</p>
        </div>
        <button 
          onClick={()=>setModal({ type: 'add' })}
          className="px-5 py-2.5 bg-primary text-white font-bold rounded-xl flex items-center gap-2 hover:bg-blue-700 active:scale-95 transition shadow-md shadow-blue-500/20 text-sm"
        >
          <span className="material-symbols-outlined text-lg">person_add</span>
          إضافة موظف جديد
        </button>
      </div>

      {/* Staff Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {loading ? (
          <div className="col-span-4 py-12 text-center text-slate-400">
            <span className="material-symbols-outlined text-3xl animate-spin mb-1">progress_activity</span>
            <p>جارٍ تحميل بيانات الموظفين...</p>
          </div>
        ) : filteredStaff.length === 0 ? (
          <div className="col-span-4 py-12 text-center text-slate-400 font-bold">
            لا يوجد موظفون مطابقون حالياً
          </div>
        ) : (
          filteredStaff.map(emp => {
            const isActive = emp.status === 'نشط'
            return (
              <div key={emp.id} className="glass-card p-5 rounded-2xl border border-slate-100 flex flex-col justify-between hover:shadow-md transition">
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <div className="w-12 h-12 rounded-xl bg-blue-100 text-primary font-black flex items-center justify-center text-lg">
                      {emp.name?.[0] || 'م'}
                    </div>
                    <button
                      onClick={()=>handleToggleStatus(emp.id)}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold transition flex items-center gap-1 ${
                        isActive ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                      title="اضغط للتبديل بين نشط ومعطل"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                      {emp.status}
                    </button>
                  </div>

                  <h4 className="font-bold text-slate-800 text-base">{emp.name}</h4>
                  <p className="text-xs text-primary font-bold mt-0.5">{emp.role}</p>

                  <div className="mt-4 space-y-1.5 text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-sm text-slate-400">call</span>
                      <span className="font-mono">{emp.phone}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-sm text-slate-400">schedule</span>
                      <span>نوبة العمل: {emp.shift}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-sm text-slate-400">calendar_today</span>
                      <span>تاريخ الانضمام: {emp.joined}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end gap-2">
                  <button 
                    onClick={()=>setModal({ type: 'edit', staff: emp })}
                    className="p-1.5 text-slate-400 hover:text-blue-600 transition" 
                    title="تعديل البيانات"
                  >
                    <span className="material-symbols-outlined text-lg">edit</span>
                  </button>
                  <button 
                    onClick={()=>setConfirmDelete(emp.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 transition" 
                    title="حذف الموظف"
                  >
                    <span className="material-symbols-outlined text-lg">delete</span>
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Add / Edit Modal */}
      {modal && (
        <div className="modal-backdrop" onClick={()=>setModal(null)}>
          <div className="modal max-w-md w-full bg-white rounded-2xl p-6 shadow-2xl" onClick={e=>e.stopPropagation()}>
            <StaffForm 
              initial={modal.staff} 
              onCancel={()=>setModal(null)} 
              onSave={modal.type === 'edit' ? handleEdit : handleAdd} 
            />
          </div>
        </div>
      )}

      {/* Confirm Delete */}
      {confirmDelete && (
        <ConfirmDialog 
          open={!!confirmDelete}
          title="حذف موظف"
          message="هل أنت متأكد من حذف هذا الموظف من سجلات النظام؟"
          onConfirm={()=>handleDelete(confirmDelete)}
          onCancel={()=>setConfirmDelete(null)}
          confirmText="حذف الموظف"
        />
      )}
    </div>
  )
}

function StaffForm({ initial, onCancel, onSave }){
  const [form, setForm] = useState(initial || {
    name: '',
    role: 'صيدلي مسؤول',
    phone: '',
    shift: 'صباحي (8 ص - 4 م)',
    status: 'نشط'
  })
  const [error, setError] = useState('')

  function submit(e){
    e.preventDefault()
    if(!form.name.trim()){
      setError('يرجى إدخال اسم الموظف الكامل.')
      return
    }
    setError('')
    onSave(form)
  }

  return (
    <form onSubmit={submit} className="space-y-4 text-xs">
      <div className="flex justify-between items-center pb-3 border-b border-slate-100">
        <h3 className="text-base font-bold text-slate-800">
          {initial ? 'تعديل بيانات موظف' : 'إضافة موظف جديد'}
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

      <div>
        <label className="font-bold text-slate-600 block mb-1">الاسم الكامل *</label>
        <input 
          type="text" 
          required 
          value={form.name} 
          onChange={e=>setForm({...form, name: e.target.value})}
          placeholder="مثال: د. ماجد الشريف"
          className="w-full p-2.5 border rounded-xl outline-none focus:border-primary"
        />
      </div>

      <div>
        <label className="font-bold text-slate-600 block mb-1">المسمى الوظيفي والدور</label>
        <select 
          value={form.role} 
          onChange={e=>setForm({...form, role: e.target.value})}
          className="w-full p-2.5 border rounded-xl outline-none focus:border-primary bg-white"
        >
          <option>مدير الصيدلية</option>
          <option>صيدلي مسؤول</option>
          <option>كاشير / فني صيدلة</option>
          <option>أمين مخزن</option>
          <option>محاسب</option>
        </select>
      </div>

      <div>
        <label className="font-bold text-slate-600 block mb-1">رقم الهاتف الجوال</label>
        <input 
          type="tel" 
          value={form.phone} 
          onChange={e=>setForm({...form, phone: e.target.value})}
          placeholder="05XXXXXXXX"
          className="w-full p-2.5 border rounded-xl font-mono outline-none focus:border-primary"
        />
      </div>

      <div>
        <label className="font-bold text-slate-600 block mb-1">نوبة العمل (Shift)</label>
        <select 
          value={form.shift} 
          onChange={e=>setForm({...form, shift: e.target.value})}
          className="w-full p-2.5 border rounded-xl outline-none focus:border-primary bg-white"
        >
          <option>صباحي (8 ص - 4 م)</option>
          <option>مسائي (4 م - 12 ص)</option>
          <option>ليلي (12 ص - 8 ص)</option>
          <option>كامل</option>
        </select>
      </div>

      <div>
        <label className="font-bold text-slate-600 block mb-1">حالة الحساب</label>
        <select 
          value={form.status} 
          onChange={e=>setForm({...form, status: e.target.value})}
          className="w-full p-2.5 border rounded-xl outline-none focus:border-primary bg-white"
        >
          <option value="نشط">نشط (مسموح بالدخول والعمل)</option>
          <option value="معطل">معطل (موقوف مؤقتاً)</option>
        </select>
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
          حفظ الموظف
        </button>
      </div>
    </form>
  )
}
