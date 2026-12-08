import React, { useEffect, useState } from 'react'

function getDefaultForm(initial) {
  return {
    ref: '',
    type: 'مرتجع فاتورة',
    date: new Date().toLocaleString('ar-SA'),
    amount: '0.00 ر.س',
    status: 'قيد المراجعة',
    note: '',
    ...(initial || {})
  }
}

export default function ReturnForm({ initial, sales = [], onCancel, onSave }){
  const [form, setForm] = useState(() => getDefaultForm(initial))
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setForm(getDefaultForm(initial))
    setSelectedInvoiceId('')
    setError('')
  }, [initial])

  function handleSelectInvoice(saleId) {
    setSelectedInvoiceId(saleId)
    if (!saleId) return
    const matched = sales.find(s => String(s.id) === String(saleId))
    if (!matched) return
    const refundDefault = matched.paidAmount !== undefined && matched.paidAmount !== null
      ? Number(matched.paidAmount)
      : Number(matched.total || 0)
    const digits = String(matched.invoiceNumber || '').replace(/[^0-9]/g, '')
    setForm(prev => ({
      ...prev,
      ref: prev.ref || (digits ? `#RET-${digits}` : ''),
      amount: `${Math.max(0, refundDefault).toFixed(2)} ر.س`,
      note: prev.note
        ? prev.note
        : `مرتجع مرتبط بالفاتورة ${matched.invoiceNumber} — العميل: ${matched.customerName || 'عميل نقدي'}`
    }))
  }

  function submit(e){
    e.preventDefault()
    const numVal = parseFloat(String(form.amount || '').replace(/[^0-9.-]+/g, ''))
    if (!Number.isFinite(numVal) || numVal < 0) {
      setError('يرجى إدخال مبلغ مالي صحيح (رقم موجب أو صفر).')
      return
    }
    const formattedAmount = `${numVal.toFixed(2)} ر.س`
    setError('')
    onSave && onSave({ ...form, amount: formattedAmount })
  }

  const isEditing = Boolean(initial && initial.id)

  return (
    <form onSubmit={submit} className="space-y-4 text-xs">
      <h3 className="text-h2 mb-2">{isEditing ? 'تعديل المرتجع' : 'إضافة مرتجع جديد'}</h3>
      {error && (
        <div className="p-2.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl font-bold">
          {error}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        {form.type === 'مرتجع فاتورة' && sales.length > 0 && (
          <div className="col-span-2">
            <label className="font-bold text-slate-600 block mb-1">ربط بفاتورة مبيعات (اختياري)</label>
            <select
              value={selectedInvoiceId}
              onChange={e => handleSelectInvoice(e.target.value)}
              className="w-full p-2.5 border rounded-xl outline-none focus:border-primary bg-white"
            >
              <option value="">-- اختر فاتورة لتعبئة البيانات تلقائياً أو أدخل يدوياً --</option>
              {sales.map(s => (
                <option key={s.id} value={s.id}>
                  {s.invoiceNumber} — {s.customerName || 'عميل نقدي'} ({Number(s.total || 0).toFixed(2)} ر.س | {s.paymentMethod})
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="font-bold text-slate-600 block mb-1">رقم المرجع (اختياري)</label>
          <input value={form.ref} onChange={e=>setForm({...form,ref:e.target.value})} placeholder="مثال: #RET-8925" className="w-full p-2.5 border rounded-xl outline-none focus:border-primary" />
        </div>
        <div>
          <label className="font-bold text-slate-600 block mb-1">نوع المرتجع</label>
          <select value={form.type} onChange={e=>setForm({...form,type:e.target.value})} className="w-full p-2.5 border rounded-xl outline-none focus:border-primary bg-white">
            <option>مرتجع فاتورة</option>
            <option>مرتجع عام</option>
          </select>
        </div>
        <div>
          <label className="font-bold text-slate-600 block mb-1">التاريخ والوقت</label>
          <input value={form.date} onChange={e=>setForm({...form,date:e.target.value})} placeholder="التاريخ" className="w-full p-2.5 border rounded-xl outline-none focus:border-primary" />
        </div>
        <div>
          <label className="font-bold text-slate-600 block mb-1">المبلغ المسترد (ر.س) *</label>
          <input required value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})} placeholder="0.00 ر.س" className="w-full p-2.5 border rounded-xl font-mono font-bold outline-none focus:border-primary" />
        </div>
        <div className="col-span-2">
          <label className="font-bold text-slate-600 block mb-1">حالة المرتجع</label>
          <select value={form.status} onChange={e=>setForm({...form,status:e.target.value})} className="w-full p-2.5 border rounded-xl outline-none focus:border-primary bg-white">
            <option>قيد المراجعة</option>
            <option>مكتمل</option>
          </select>
          <p className="text-[11px] text-slate-400 mt-1">
            ملاحظة: عند اعتماد الحالة «مكتمل» يُخصم المبلغ من الخزينة فقط (دون تعديل المخزون)، وعند تعديل المبلغ أو التراجع تُسوّى الخزينة تلقائياً.
          </p>
        </div>
        <div className="col-span-2">
          <label className="font-bold text-slate-600 block mb-1">ملاحظات الفحص</label>
          <textarea value={form.note} onChange={e=>setForm({...form,note:e.target.value})} placeholder="سبب المرتجع أو رقم الفاتورة المرتبطة" rows={3} className="w-full p-2.5 border rounded-xl outline-none focus:border-primary" />
        </div>
      </div>
      <div className="flex gap-2 justify-end pt-3 border-t">
        <button type="button" onClick={onCancel} className="px-4 py-2 border rounded-xl hover:bg-slate-50">إلغاء</button>
        <button type="submit" className="px-5 py-2 bg-primary text-white font-bold rounded-xl hover:bg-blue-700">حفظ</button>
      </div>
    </form>
  )
}
