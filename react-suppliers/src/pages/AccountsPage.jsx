import React, { useState, useEffect, useMemo, useDeferredValue } from 'react'
import * as api from '../api'
import Pagination from '../components/Pagination'
import { exportToCsvFile } from '../utils/csv'

export default function AccountsPage({ addToast, globalQuery = '', activeCashier }){
  const [treasury, setTreasury] = useState({ balance: 0, transactions: [] })
  const [suppliers, setSuppliers] = useState([])
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [txPage, setTxPage] = useState(1)
  const txPerPage = 10
  const [payoutModal, setPayoutModal] = useState(null) // { supplierId, supplierName, currentBalance }

  const cashierName = activeCashier || api.getActiveCashier()

  async function loadData(){
    try{
      setLoading(true)
      const [treasuryData, suppliersData, salesData] = await Promise.all([
        api.getTreasuryData(),
        api.getSuppliers({ perPage: 1000 }),
        api.getSales()
      ])
      setTreasury(treasuryData || { balance: 0, transactions: [] })
      setSuppliers(suppliersData.items || [])
      setSales(salesData || [])
    }catch(err){
      console.error(err)
      addToast && addToast('فشل تحميل البيانات المالية', 'error')
    }finally{
      setLoading(false)
    }
  }

  useEffect(()=>{
    loadData()
  },[])

  // حساب إحصائيات المبيعات النقدية والشبكة والتأمين الصحي ومطالبات شركات التأمين
  const financialStats = useMemo(()=>{
    const totalSupplierDues = suppliers.reduce((acc, s) => acc + api.parseCurrencyAmount(s.balance), 0)

    const cashSales = sales
      .filter(s => s.paymentMethod === 'نقدي')
      .reduce((acc, s) => acc + (Number(s.total) || 0), 0)

    const cardSales = sales
      .filter(s => s.paymentMethod === 'مدى / بطاقة')
      .reduce((acc, s) => acc + (Number(s.total) || 0), 0)

    const insuranceRows = sales.filter(s => s.paymentMethod === 'تأمين صحي')
    const insuranceSales = insuranceRows.reduce((acc, s) => acc + (Number(s.total) || 0), 0)
    const insuranceCopay = insuranceRows.reduce((acc, s) => acc + (Number(s.paidAmount) || 0), 0)
    const insuranceReceivable = Math.max(0, Number((insuranceSales - insuranceCopay).toFixed(2)))

    return {
      treasuryBalance: treasury.balance || 0,
      totalSupplierDues,
      cashSales,
      cardSales,
      insuranceSales,
      insuranceCopay,
      insuranceReceivable
    }
  }, [treasury, suppliers, sales])

  const deferredQuery = useDeferredValue(globalQuery)
  const filteredSuppliers = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    if (!q) return suppliers
    return suppliers.filter(s =>
      s.name?.toLowerCase().includes(q) ||
      s.contact?.toLowerCase().includes(q) ||
      s.city?.toLowerCase().includes(q) ||
      s.category?.toLowerCase().includes(q)
    )
  }, [suppliers, deferredQuery])

  const filteredTransactions = useMemo(() => {
    const txs = treasury.transactions || []
    const q = deferredQuery.trim().toLowerCase()
    if (!q) return txs
    return txs.filter(t =>
      t.type?.toLowerCase().includes(q) ||
      t.ref?.toLowerCase().includes(q) ||
      t.note?.toLowerCase().includes(q) ||
      t.cashier?.toLowerCase().includes(q)
    )
  }, [treasury.transactions, deferredQuery])

  useEffect(() => {
    setTxPage(1)
  }, [deferredQuery])

  const paginatedTransactions = useMemo(() => {
    const start = (txPage - 1) * txPerPage
    return filteredTransactions.slice(start, start + txPerPage)
  }, [filteredTransactions, txPage])

  // تنفيذ سند الصرف
  async function handleCreatePayout(data){
    try{
      await api.addPaymentVoucher({
        supplierId: data.supplierId,
        amount: data.amount,
        note: data.note,
        cashier: cashierName
      })
      setPayoutModal(null)
      loadData()
      addToast && addToast(`تم صرف مبلغ ${Number(data.amount).toFixed(2)} ر.س وسداده للمورد بنجاح`, 'success')
    }catch(err){
      console.error(err)
      addToast && addToast('فشل تسجيل سند الصرف: ' + err.message, 'error')
    }
  }

  // تصدير حركات الخزينة (يطابق نتائج البحث المفلترة مع دعم UTF-8 BOM)
  function exportTreasuryCSV(){
    const headers = ['المعرف', 'نوع المعاملة', 'رقم المرجع', 'التاريخ والوقت', 'المبلغ', 'المسؤول', 'ملاحظات']
    const rows = filteredTransactions.map(t => [
      t.id,
      t.type,
      t.ref,
      t.date,
      t.amount,
      t.cashier,
      t.note
    ])
    exportToCsvFile({
      filename: `treasury_ledger_${new Date().toISOString().slice(0,10)}.csv`,
      headers,
      rows
    })
  }

  return (
    <div className="dir-rtl w-full">
      {/* Title Bar */}
      <div className="flex flex-wrap justify-between items-end mb-8 gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
            <span className="material-symbols-outlined text-blue-600 text-3xl">account_balance_wallet</span>
            الحسابات والخزينة
          </h2>
          <p className="text-sm text-slate-500">متابعة رصيد الصندوق، مستحقات وديون الموردين، وتسجيل سندات الصرف.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={exportTreasuryCSV}
            className="px-4 py-2.5 border border-slate-200 rounded-xl bg-white text-slate-700 font-bold flex items-center gap-2 hover:bg-slate-50 transition shadow-xs text-sm"
          >
            <span className="material-symbols-outlined text-lg">download</span>
            تصدير حركة الخزينة (CSV)
          </button>
          <button 
            onClick={()=>setPayoutModal({ supplierId: suppliers[0]?.id || 1, supplierName: suppliers[0]?.name || '' })}
            className="px-5 py-2.5 bg-rose-600 text-white font-bold rounded-xl flex items-center gap-2 hover:bg-rose-700 active:scale-95 transition shadow-md shadow-rose-500/20 text-sm"
          >
            <span className="material-symbols-outlined text-lg">payments</span>
            سند صرف دفعة لمورد
          </button>
        </div>
      </div>

      {/* Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <div className="glass-card p-5 rounded-2xl flex items-center justify-between border border-slate-100">
          <div>
            <p className="text-xs text-slate-400 font-medium mb-1">الرصيد الفعلي في الخزينة</p>
            <h3 className="text-2xl font-black text-slate-900 font-mono">
              {financialStats.treasuryBalance.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} ر.س
            </h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <span className="material-symbols-outlined text-2xl">account_balance</span>
          </div>
        </div>

        <div className="glass-card p-5 rounded-2xl flex items-center justify-between border border-slate-100">
          <div>
            <p className="text-xs text-slate-400 font-medium mb-1">إجمالي ديون ومستحقات الموردين</p>
            <h3 className="text-2xl font-black text-rose-600 font-mono">
              {financialStats.totalSupplierDues.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} ر.س
            </h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <span className="material-symbols-outlined text-2xl">credit_card_off</span>
          </div>
        </div>

        <div className="glass-card p-5 rounded-2xl flex items-center justify-between border border-slate-100">
          <div>
            <p className="text-xs text-slate-400 font-medium mb-1">مبيعات نقدية (كاش اليوم)</p>
            <h3 className="text-2xl font-black text-blue-600 font-mono">
              {financialStats.cashSales.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} ر.س
            </h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <span className="material-symbols-outlined text-2xl">point_of_sale</span>
          </div>
        </div>

        <div className="glass-card p-5 rounded-2xl flex items-center justify-between border border-slate-100">
          <div>
            <p className="text-xs text-slate-400 font-medium mb-1">مبيعات مدى وشبكة</p>
            <h3 className="text-2xl font-black text-indigo-600 font-mono">
              {financialStats.cardSales.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} ر.س
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">
              التأمين الطبي: <span className="font-mono font-bold text-slate-600">{financialStats.insuranceSales.toFixed(2)}</span> • تحمّل: {financialStats.insuranceCopay.toFixed(2)} • مطالبات شركات التأمين: <span className="font-mono font-bold text-blue-600">{financialStats.insuranceReceivable.toFixed(2)} ر.س</span>
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <span className="material-symbols-outlined text-2xl">contactless</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Left Side: Supplier Accounts & Dues Ledger (Cols: 6) */}
        <div className="col-span-12 lg:col-span-6 glass-card rounded-2xl border border-slate-200/60 overflow-hidden shadow-sm flex flex-col">
          <div className="p-4 bg-slate-50/80 border-b border-slate-200/60 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">local_shipping</span>
              <h3 className="font-bold text-slate-800 text-sm">كشف حسابات الموردين والأرصدة المستحقة</h3>
            </div>
            <span className="text-xs text-slate-400">{filteredSuppliers.length} مورد مسجل</span>
          </div>

          <div className="divide-y divide-slate-100 overflow-y-auto max-h-[460px]">
            {filteredSuppliers.map(sup => (
              <div key={sup.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/60 transition">
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">{sup.name}</h4>
                  <p className="text-xs text-slate-400 mt-0.5">{sup.contact} • {sup.city} • <span className="text-blue-600 font-medium">{sup.category}</span></p>
                  <p className="text-[11px] text-slate-400 mt-0.5">آخر توريد: {sup.last}</p>
                </div>
                <div className="text-left flex flex-col items-end gap-1.5">
                  <span className="font-mono font-black text-slate-900 text-sm">{sup.balance}</span>
                  <button
                    onClick={()=>setPayoutModal({ supplierId: sup.id, supplierName: sup.name, currentBalance: sup.balance })}
                    className="px-3 py-1 bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-xs"
                  >
                    <span className="material-symbols-outlined text-sm">payment</span>
                    سداد دفعة
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Side: Treasury Transactions Log (Cols: 6) */}
        <div className="col-span-12 lg:col-span-6 glass-card rounded-2xl border border-slate-200/60 overflow-hidden shadow-sm flex flex-col">
          <div className="p-4 bg-slate-50/80 border-b border-slate-200/60 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-600">receipt_long</span>
              <h3 className="font-bold text-slate-800 text-sm">سجل حركة الصندوق والخزينة اليومية</h3>
            </div>
            <span className="text-xs text-slate-400">{filteredTransactions.length} عملية</span>
          </div>

          <div className="overflow-x-auto max-h-[460px]">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-400 border-b border-slate-100 font-bold">
                  <th className="px-4 py-3">البيان</th>
                  <th className="px-4 py-3">المرجع</th>
                  <th className="px-4 py-3">التاريخ</th>
                  <th className="px-4 py-3 text-left">المبلغ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedTransactions.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="py-10 text-center text-slate-400 font-bold">
                      لا توجد حركات مالية مطابقة
                    </td>
                  </tr>
                ) : (
                  paginatedTransactions.map((t, idx) => {
                    const isPositive = Number(t.amount) >= 0
                    return (
                      <tr key={t.id || idx} className="hover:bg-slate-50/60 transition">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-800">{t.type}</div>
                          <div className="text-[11px] text-slate-400">{t.note || t.cashier}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-500">{t.ref}</td>
                        <td className="px-4 py-3 text-slate-500">{t.date}</td>
                        <td className={`px-4 py-3 text-left font-mono font-bold text-sm ${isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {isPositive ? `+${Number(t.amount).toFixed(2)}` : Number(t.amount).toFixed(2)} ر.س
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            page={txPage}
            totalItems={filteredTransactions.length}
            perPage={txPerPage}
            onPageChange={setTxPage}
            itemLabel="حركة"
          />
        </div>
      </div>

      {/* Payout Voucher Modal */}
      {payoutModal && (
        <div className="modal-backdrop" onClick={()=>setPayoutModal(null)}>
          <div className="modal max-w-md w-full bg-white rounded-2xl p-6 shadow-2xl" onClick={e=>e.stopPropagation()}>
            <PayoutForm 
              suppliers={suppliers} 
              treasuryBalance={treasury.balance || 0}
              initial={payoutModal} 
              onCancel={()=>setPayoutModal(null)} 
              onSave={handleCreatePayout} 
            />
          </div>
        </div>
      )}
    </div>
  )
}

function PayoutForm({ suppliers, treasuryBalance = 0, initial, onCancel, onSave }){
  const [supplierId, setSupplierId] = useState(initial.supplierId || suppliers[0]?.id || '')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const selectedSupplier = suppliers.find(s => s.id === Number(supplierId))
  const supplierDue = selectedSupplier ? api.parseCurrencyAmount(selectedSupplier.balance) : 0
  const numericAmount = Number(amount) || 0
  const exceedsSupplierDue = selectedSupplier && numericAmount > supplierDue

  function submit(e){
    e.preventDefault()
    const numVal = Number(amount)
    if(!Number.isFinite(numVal) || numVal <= 0){
      setError('يرجى إدخال مبلغ صحيح أكبر من الصفر.')
      return
    }
    if(numVal > treasuryBalance){
      setError(`رصيد الخزينة المتاح (${Number(treasuryBalance).toFixed(2)} ر.س) لا يكفي لصرف مبلغ ${numVal.toFixed(2)} ر.س.`)
      return
    }
    setError('')
    onSave({ supplierId, amount: numVal, note })
  }

  return (
    <form onSubmit={submit} className="space-y-4 text-xs">
      <div className="flex justify-between items-center pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-slate-800">سند صرف دفعة نقدية لمورد</h3>
          <p className="text-[11px] text-slate-400">سيتم خصم المبلغ من الخزينة وتخفيض رصيد ديون المورد تلقائياً</p>
        </div>
        <button type="button" onClick={onCancel} className="text-slate-400 hover:text-slate-600">
          <span className="material-symbols-outlined text-lg">close</span>
        </button>
      </div>

      {error && (
        <div className="p-2.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl font-bold">
          {error}
        </div>
      )}

      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-[11px]">
        <span className="text-slate-500">الرصيد المتاح في الخزينة:</span>
        <span className="font-mono font-bold text-emerald-700">{Number(treasuryBalance).toFixed(2)} ر.س</span>
      </div>

      <div>
        <label className="font-bold text-slate-600 block mb-1">المورد المستفيد *</label>
        <select 
          value={supplierId} 
          onChange={e=>setSupplierId(e.target.value)}
          className="w-full p-2.5 border rounded-xl outline-none focus:border-primary bg-white text-xs font-bold"
        >
          {suppliers.map(s => (
            <option key={s.id} value={s.id}>
              {s.name} (الرصيد المستحق: {s.balance})
            </option>
          ))}
        </select>
        {selectedSupplier && (
          <p className="text-[11px] text-slate-500 mt-1">
            الرصيد القائم حالياً: <span className="font-bold text-rose-600 font-mono">{selectedSupplier.balance}</span>
          </p>
        )}
      </div>

      <div>
        <label className="font-bold text-slate-600 block mb-1">مبلغ الدفعة المسددة (ر.س) *</label>
        <input 
          type="number" 
          min="0.01"
          step="0.01" 
          required 
          value={amount} 
          onChange={e=>{ setAmount(e.target.value); setError('') }} 
          placeholder="0.00"
          className="w-full p-3 border rounded-xl font-mono text-base font-bold text-rose-600 outline-none focus:border-primary"
        />
        {exceedsSupplierDue && (
          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2 mt-1.5 font-medium">
            تنبيه: المبلغ المدخل يتجاوز رصيد المورد المستحق حالياً ({supplierDue.toFixed(2)} ر.س)؛ سيتم تصفير رصيد المورد عند الحفظ.
          </p>
        )}
      </div>

      <div>
        <label className="font-bold text-slate-600 block mb-1">ملاحظات أو رقم شيك / إيصال التحويل</label>
        <textarea 
          value={note} 
          onChange={e=>setNote(e.target.value)} 
          placeholder="مثال: سداد دفعة فاتورة رقم #9822 نقداً من الصندوق..."
          rows="2"
          className="w-full p-2.5 border rounded-xl outline-none focus:border-primary"
        />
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
          className="px-6 py-2 bg-rose-600 text-white font-bold rounded-xl hover:bg-rose-700 transition shadow-sm"
        >
          تأكيد الصرف
        </button>
      </div>
    </form>
  )
}
