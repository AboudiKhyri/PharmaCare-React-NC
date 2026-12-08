import React from 'react'

export default function ReturnDetails({ entry, onClose, onPrint }){
  if(!entry) return null
  return (
    <div>
      <h3 className="text-h2 mb-2">تفاصيل {entry.ref}</h3>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div><div className="text-xs text-tertiary">النوع</div><div className="font-bold">{entry.type}</div></div>
        <div><div className="text-xs text-tertiary">التاريخ</div><div className="font-bold">{entry.date}</div></div>
        <div><div className="text-xs text-tertiary">المبلغ</div><div className="font-bold">{entry.amount}</div></div>
        <div><div className="text-xs text-tertiary">الحالة</div><div className="font-bold">{entry.status}</div></div>
      </div>
      <div className="mb-4"><div className="text-xs text-tertiary">ملاحظة</div><div className="whitespace-pre-wrap">{entry.note || '-'}</div></div>
      <div className="flex gap-2 justify-end">
        <button onClick={onClose} className="px-4 py-2 border rounded">إغلاق</button>
        <button onClick={onPrint} className="px-4 py-2 bg-primary text-white rounded">طباعة</button>
      </div>
    </div>
  )
}
