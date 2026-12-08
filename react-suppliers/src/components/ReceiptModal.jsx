import React from 'react'
import { escapeHtml } from '../utils/sanitize'

export default function ReceiptModal({ open, sale, onClose }){
  if(!open || !sale) return null

  const saleTotal = Number(sale.total) || 0
  const displaySubtotal = sale.subtotal !== undefined && sale.subtotal !== null
    ? Number(sale.subtotal)
    : Number((saleTotal / 1.15).toFixed(2))
  const displayVat = sale.vat !== undefined && sale.vat !== null
    ? Number(sale.vat)
    : Number((saleTotal - displaySubtotal).toFixed(2))
  const displayPaid = sale.paidAmount !== undefined && sale.paidAmount !== null
    ? Number(sale.paidAmount)
    : saleTotal
  const displayChange = Number(sale.changeDue || 0)
  const insuranceCovered = sale.paymentMethod === 'تأمين صحي'
    ? Math.max(0, Number((saleTotal - displayPaid).toFixed(2)))
    : 0

  function handlePrint(){
    const printWindow = window.open('', '_blank', 'width=450,height=650')
    if(!printWindow) return

    const itemsHtml = (sale.items || []).map(item => `
      <tr>
        <td style="padding: 6px 4px; text-align: right; border-bottom: 1px dashed #ddd;">${escapeHtml(item.name)}</td>
        <td style="padding: 6px 4px; text-align: center; border-bottom: 1px dashed #ddd;">${Number(item.quantity) || 0}</td>
        <td style="padding: 6px 4px; text-align: left; border-bottom: 1px dashed #ddd;">${Number(item.price || 0).toFixed(2)}</td>
        <td style="padding: 6px 4px; text-align: left; border-bottom: 1px dashed #ddd;">${Number(item.total || 0).toFixed(2)}</td>
      </tr>
    `).join('')

    const insuranceHtml = insuranceCovered > 0
      ? `<div class="flex"><span>تغطية شركة التأمين:</span><span>${insuranceCovered.toFixed(2)} ر.س</span></div>`
      : ''

    const docContent = `
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8">
        <title>فاتورة ضريبية مبسطة - ${escapeHtml(sale.invoiceNumber)}</title>
        <style>
          @page { size: 80mm auto; margin: 5mm; }
          body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 12px; line-height: 1.4; color: #111; margin: 0; padding: 10px; }
          .center { text-align: center; }
          .dashed { border-top: 1px dashed #444; margin: 8px 0; }
          .bold { font-weight: bold; }
          .flex { display: flex; justify-content: space-between; margin-bottom: 4px; }
          table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 11px; }
          th { border-bottom: 1px solid #111; padding: 4px; }
        </style>
      </head>
      <body>
        <div class="center">
          <h2 style="margin: 0; font-size: 18px;">صيدلية الشفاء</h2>
          <p style="margin: 2px 0; font-size: 11px;">Al-Shifa Community Pharmacy</p>
          <p style="margin: 2px 0; font-size: 10px;">الرقم الضريبي: 300984712000003</p>
          <p style="margin: 2px 0; font-size: 11px; font-weight: bold;">فاتورة ضريبية مبسطة</p>
        </div>
        <div class="dashed"></div>
        <div class="flex"><span>رقم الفاتورة:</span><span class="bold">${escapeHtml(sale.invoiceNumber)}</span></div>
        <div class="flex"><span>التاريخ:</span><span>${escapeHtml(sale.timeFormatted || sale.date)}</span></div>
        <div class="flex"><span>الصيدلي:</span><span>${escapeHtml(sale.pharmacist || 'د. أحمد العلي')}</span></div>
        <div class="flex"><span>العميل:</span><span>${escapeHtml(sale.customerName || 'عميل نقدي')}</span></div>
        <div class="flex"><span>طريقة الدفع:</span><span class="bold">${escapeHtml(sale.paymentMethod)}</span></div>
        <div class="dashed"></div>
        <table>
          <thead>
            <tr>
              <th style="text-align: right;">الصنف</th>
              <th style="text-align: center;">الكمية</th>
              <th style="text-align: left;">السعر</th>
              <th style="text-align: left;">المجموع</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
        <div class="dashed"></div>
        <div class="flex"><span>المجموع غير شامل الضريبة:</span><span>${displaySubtotal.toFixed(2)} ر.س</span></div>
        <div class="flex"><span>ضريبة القيمة المضافة (15%):</span><span>${displayVat.toFixed(2)} ر.س</span></div>
        <div class="flex bold" style="font-size: 14px; margin-top: 4px;">
          <span>الإجمالي النهائي (شامل الضريبة):</span>
          <span>${saleTotal.toFixed(2)} ر.س</span>
        </div>
        ${insuranceHtml}
        <div class="flex" style="margin-top: 4px;"><span>المبلغ المدفوع:</span><span>${displayPaid.toFixed(2)} ر.س</span></div>
        <div class="flex"><span>المتبقي للعميل:</span><span>${displayChange.toFixed(2)} ر.س</span></div>
        <div class="dashed"></div>
        <div class="center" style="font-size: 10px; margin-top: 10px;">
          <p style="margin: 2px 0;">شكراً لزيارتكم - مع تمنياتنا لكم بالشفاء العاجل</p>
          <p style="margin: 2px 0; color: #666;">المرتجعات مقبولة خلال 3 أيام مع إحضار الفاتورة</p>
        </div>
      </body>
      </html>
    `
    printWindow.document.write(docContent)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => {
      printWindow.print()
    }, 250)
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal max-w-md w-full bg-white rounded-2xl p-6 shadow-2xl dir-rtl" onClick={e=>e.stopPropagation()}>
        {/* Header */}
        <div className="text-center pb-4 border-b border-dashed border-slate-300">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
            <span className="material-symbols-outlined text-2xl">check_circle</span>
          </div>
          <h3 className="text-xl font-bold text-slate-800">صيدلية الشفاء</h3>
          <p className="text-xs text-slate-500">فاتورة ضريبية مبسطة</p>
          <p className="text-sm font-mono font-bold text-primary mt-1">{sale.invoiceNumber}</p>
        </div>

        {/* Invoice Info */}
        <div className="py-3 text-xs text-slate-600 space-y-1.5 border-b border-dashed border-slate-300">
          <div className="flex justify-between">
            <span className="text-slate-400">التاريخ والوقت:</span>
            <span className="font-medium">{sale.timeFormatted || sale.date}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">الكاشير / الصيدلي:</span>
            <span className="font-medium">{sale.pharmacist || 'د. أحمد العلي'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">العميل:</span>
            <span className="font-medium">{sale.customerName || 'عميل نقدي'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">طريقة الدفع:</span>
            <span className="font-bold text-slate-800 px-2 py-0.5 bg-slate-100 rounded">{sale.paymentMethod}</span>
          </div>
        </div>

        {/* Items List */}
        <div className="py-3 max-h-48 overflow-y-auto border-b border-dashed border-slate-300">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-slate-100">
                <th className="pb-1">الصنف</th>
                <th className="pb-1 text-center">الكمية</th>
                <th className="pb-1 text-left">السعر</th>
                <th className="pb-1 text-left">المجموع</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {(sale.items || []).map((item, idx) => (
                <tr key={idx} className="py-1">
                  <td className="py-1.5 font-medium text-slate-800 pr-1">{item.name}</td>
                  <td className="py-1.5 text-center font-mono text-slate-600">{item.quantity}</td>
                  <td className="py-1.5 text-left font-mono text-slate-600">{Number(item.price).toFixed(2)}</td>
                  <td className="py-1.5 text-left font-mono font-bold text-slate-800">{Number(item.total).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals Summary */}
        <div className="py-3 space-y-1.5 text-xs text-slate-600 border-b border-dashed border-slate-300">
          <div className="flex justify-between">
            <span>المجموع قبل الضريبة:</span>
            <span className="font-mono">{displaySubtotal.toFixed(2)} ر.س</span>
          </div>
          <div className="flex justify-between">
            <span>ضريبة القيمة المضافة (15%):</span>
            <span className="font-mono">{displayVat.toFixed(2)} ر.س</span>
          </div>
          <div className="flex justify-between text-base font-bold text-slate-900 pt-1">
            <span>الإجمالي النهائي:</span>
            <span className="text-primary font-mono">{saleTotal.toFixed(2)} ر.س</span>
          </div>
          {insuranceCovered > 0 && (
            <div className="flex justify-between text-blue-700 font-medium">
              <span>تغطية شركة التأمين:</span>
              <span className="font-mono font-bold">{insuranceCovered.toFixed(2)} ر.س</span>
            </div>
          )}
          <div className="flex justify-between pt-1 text-slate-700">
            <span>المدفوع:</span>
            <span className="font-mono font-bold">{displayPaid.toFixed(2)} ر.س</span>
          </div>
          <div className="flex justify-between text-emerald-700 font-medium">
            <span>المتبقي للعميل:</span>
            <span className="font-mono font-bold">{displayChange.toFixed(2)} ر.س</span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex gap-3">
          <button 
            type="button"
            onClick={handlePrint}
            className="flex-1 py-2.5 bg-primary text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 active:scale-95 transition-all shadow-md shadow-blue-500/20"
          >
            <span className="material-symbols-outlined text-lg">print</span>
            طباعة الفاتورة
          </button>
          <button 
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 border border-slate-200 text-slate-600 rounded-xl font-medium hover:bg-slate-50 transition-colors"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  )
}
