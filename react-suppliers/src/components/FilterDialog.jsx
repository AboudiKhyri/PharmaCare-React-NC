import React, { useState } from 'react'

export default function FilterDialog({ open, onClose, onApply }){
  const [type, setType] = useState('الكل')
  const [status, setStatus] = useState('الكل')

  if(!open) return null

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e=>e.stopPropagation()}>
        <h3 className="text-h2 mb-3">فلاتر المرتجعات</h3>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <select value={type} onChange={e=>setType(e.target.value)} className="p-2 border rounded">
            <option>الكل</option>
            <option>مرتجع فاتورة</option>
            <option>مرتجع عام</option>
          </select>
          <select value={status} onChange={e=>setStatus(e.target.value)} className="p-2 border rounded">
            <option>الكل</option>
            <option>قيد المراجعة</option>
            <option>مكتمل</option>
          </select>
        </div>
        <div className="flex gap-2 justify-end">
          <button onClick={onClose} className="px-4 py-2 border rounded">إلغاء</button>
          <button onClick={()=>{ onApply && onApply({type,status}); onClose && onClose() }} className="px-4 py-2 bg-primary text-white rounded">تطبيق</button>
        </div>
      </div>
    </div>
  )
}
