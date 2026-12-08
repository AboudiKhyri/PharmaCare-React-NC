import React, { memo } from 'react'

function ConfirmDialog({ open, title = 'تأكيد', message = 'هل أنت متأكد؟', onConfirm, onCancel, confirmText = 'حذف' }){
  if (!open) return null
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h3 className="text-h2 mb-2">{title}</h3>
        <p className="text-body-sm text-tertiary">{message}</p>
        <div className="mt-4 flex gap-2 justify-end">
          <button onClick={onCancel} className="px-4 py-2 border rounded">إلغاء</button>
          <button onClick={onConfirm} className="px-4 py-2 bg-rose-600 text-white rounded">{confirmText}</button>
        </div>
      </div>
    </div>
  )
}

export default memo(ConfirmDialog)
