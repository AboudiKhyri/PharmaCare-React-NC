import React, { useState, useEffect, useMemo, useDeferredValue, useRef } from 'react'
import * as api from '../api'
import ReceiptModal from '../components/ReceiptModal'
import Pagination from '../components/Pagination'

export default function POSPage({ addToast, globalQuery = '', activeCashier }){
  const [medicines, setMedicines] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('الكل')
  const [page, setPage] = useState(1)
  const perPage = 12
  const [cart, setCart] = useState([])
  const [paymentMethod, setPaymentMethod] = useState('نقدي')
  const [paidAmount, setPaidAmount] = useState('')
  const [customerName, setCustomerName] = useState('عميل نقدي')
  const [insuranceDeductible, setInsuranceDeductible] = useState(20) // 20% نسبة تحمل
  const [completedSale, setCompletedSale] = useState(null)
  const [receiptOpen, setReceiptOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const checkoutRef = useRef(null)

  const cashierName = activeCashier || api.getActiveCashier()

  // تحميل قائمة الأدوية
  async function loadMedicines(){
    try{
      setLoading(true)
      const data = await api.getMedicines()
      setMedicines(data || [])
    }catch(err){
      console.error(err)
      addToast && addToast('فشل تحميل قائمة الأدوية', 'error')
    }finally{
      setLoading(false)
    }
  }

  useEffect(()=>{
    loadMedicines()
  },[])

  // فلترة الأدوية المعروضة بشكل غير معطل للواجهة (مع دعم البحث الشامل من الهيدر)
  const effectiveSearch = searchQuery.trim() ? searchQuery : globalQuery
  const deferredSearch = useDeferredValue(effectiveSearch)
  const filteredMedicines = useMemo(()=>{
    return medicines.filter(m => {
      if(selectedCategory !== 'الكل' && m.category !== selectedCategory) return false
      if(!deferredSearch.trim()) return true
      const q = deferredSearch.trim().toLowerCase()
      return m.name.toLowerCase().includes(q) || 
             m.scientificName.toLowerCase().includes(q) || 
             m.barcode.includes(q)
    })
  }, [medicines, selectedCategory, deferredSearch])

  useEffect(() => {
    setPage(1)
  }, [selectedCategory, deferredSearch])

  const paginatedMedicines = useMemo(() => {
    const start = (page - 1) * perPage
    return filteredMedicines.slice(start, start + perPage)
  }, [filteredMedicines, page])

  // إضافة صنف للسلة
  function addToCart(med){
    if(med.stock <= 0){
      addToast && addToast(`الصنف "${med.name}" نفد من المخزون`, 'error')
      return
    }

    setCart(prev => {
      const existing = prev.find(item => item.id === med.id)
      if(existing){
        if(existing.quantity >= med.stock){
          addToast && addToast(`عفواً، الكمية المطلوبة غير متوفرة بالكامل في المخزون (المتوفر: ${med.stock})`, 'warning')
          return prev
        }
        return prev.map(item => item.id === med.id 
          ? { ...item, quantity: item.quantity + 1, total: (item.quantity + 1) * item.price }
          : item
        )
      } else {
        return [...prev, {
          id: med.id,
          name: med.name,
          scientificName: med.scientificName,
          barcode: med.barcode,
          price: Number(med.sellingPrice),
          quantity: 1,
          total: Number(med.sellingPrice),
          maxStock: med.stock
        }]
      }
    })
  }

  // معالجة إدخال الباركود بالضغط على Enter
  function handleBarcodeKeyDown(e){
    if(e.key === 'Enter' && searchQuery.trim()){
      e.preventDefault()
      const exactMatch = medicines.find(m => m.barcode === searchQuery.trim()) || filteredMedicines[0]
      if(exactMatch){
        addToCart(exactMatch)
        setSearchQuery('')
      } else {
        addToast && addToast('لم يتم العثور على صنف يطابق هذا الباركود', 'warning')
      }
    }
  }

  // تعديل كمية صنف في السلة
  function updateQuantity(id, delta){
    setCart(prev => prev.map(item => {
      if(item.id === id){
        const newQty = item.quantity + delta
        if(newQty <= 0) return null
        if(newQty > item.maxStock){
          addToast && addToast(`الكمية القصوى المتوفرة هي ${item.maxStock}`, 'warning')
          return item
        }
        return { ...item, quantity: newQty, total: newQty * item.price }
      }
      return item
    }).filter(Boolean))
  }

  // حذف صنف من السلة
  function removeFromCart(id){
    setCart(prev => prev.filter(item => item.id !== id))
  }

  // تفريغ السلة
  function clearCart(){
    setCart([])
    setPaidAmount('')
  }

  // الحسابات المالية الدقيقة (ضريبة القيمة المضافة 15% من سعر شامل الضريبة = 15/115)
  const rawSubtotal = cart.reduce((acc, item) => acc + item.total, 0)
  const netSubtotal = rawSubtotal / 1.15
  const vatAmount = rawSubtotal - netSubtotal

  // في حالة التأمين الطبي، يدفع المريض نسبة التحمل فقط (محصورة بين 0% و 100%)
  const clampedDeductible = Math.min(100, Math.max(0, Number.isFinite(Number(insuranceDeductible)) ? Number(insuranceDeductible) : 0))
  const finalPayable = paymentMethod === 'تأمين صحي' 
    ? (rawSubtotal * (clampedDeductible / 100))
    : rawSubtotal

  const numericPaid = Number(paidAmount) || 0
  const changeDue = paymentMethod === 'نقدي' && numericPaid > finalPayable 
    ? (numericPaid - finalPayable) 
    : 0

  // إتمام عملية البيع
  async function handleCheckout(){
    if(cart.length === 0){
      addToast && addToast('السلة فارغة، يرجى اختيار أصناف أولاً', 'warning')
      return
    }

    if(paymentMethod === 'نقدي' && paidAmount !== ''){
      const entered = Number(paidAmount)
      if(!Number.isFinite(entered) || entered < 0){
        addToast && addToast('يرجى إدخال مبلغ مستلم صحيح غير سالب', 'error')
        return
      }
      if(entered < Number(finalPayable.toFixed(2))){
        addToast && addToast('المبلغ المستلم أقل من الإجمالي المطلوب', 'error')
        return
      }
    }

    const computedPaid = paymentMethod === 'نقدي'
      ? (paidAmount !== '' ? Number(numericPaid.toFixed(2)) : Number(finalPayable.toFixed(2)))
      : Number(finalPayable.toFixed(2))

    const salePayload = {
      pharmacist: cashierName,
      customerName: customerName.trim() || 'عميل نقدي',
      paymentMethod,
      subtotal: Number(netSubtotal.toFixed(2)),
      vat: Number(vatAmount.toFixed(2)),
      total: Number(rawSubtotal.toFixed(2)),
      paidAmount: computedPaid,
      changeDue: Number(changeDue.toFixed(2)),
      items: cart.map(item => ({
        medicineId: item.id,
        name: item.name,
        barcode: item.barcode,
        quantity: item.quantity,
        price: item.price,
        total: item.total
      }))
    }

    try{
      const created = await api.createSale(salePayload)
      setCompletedSale(created)
      setReceiptOpen(true)
      clearCart()
      loadMedicines() // تحديث الكميات في المخزون
      addToast && addToast(`تم تسجيل الفاتورة ${created.invoiceNumber} بنجاح`, 'success')
    }catch(err){
      console.error(err)
      addToast && addToast('فشل تسجيل الفاتورة، يرجى المحاولة ثانية', 'error')
    }
  }

  // تفعيل اختصار لوحة المفاتيح F9 لإتمام الفاتورة فوراً
  checkoutRef.current = handleCheckout
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'F9') {
        e.preventDefault()
        if (!receiptOpen && checkoutRef.current) {
          checkoutRef.current()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [receiptOpen])

  return (
    <div className="dir-rtl w-full">
      {/* Header Bar */}
      <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
            <span className="material-symbols-outlined text-blue-600 text-3xl">point_of_sale</span>
            نقطة البيع والكاشير
          </h2>
          <p className="text-sm text-slate-500">إصدار الفواتير الفورية، قارئ الباركود، وإدارة السلة السريعة.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-blue-50 text-blue-700 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border border-blue-100">
            <span className="material-symbols-outlined text-lg">account_circle</span>
            <span>الصيدلي المناوب: {cashierName}</span>
          </div>
          <button 
            onClick={loadMedicines} 
            className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 transition" 
            title="تحديث الأصناف والمخزون"
          >
            <span className="material-symbols-outlined text-xl">refresh</span>
          </button>
        </div>
      </div>

      {/* Main POS Layout */}
      <div className="grid grid-cols-12 gap-6 items-start">
        {/* Left Side: Product Catalog & Search (Cols: 7) */}
        <div className="col-span-12 lg:col-span-7 space-y-4">
          {/* Barcode & Search Input */}
          <div className="glass-card p-4 rounded-2xl shadow-sm">
            <div className="relative">
              <span className="material-symbols-outlined absolute right-3.5 top-3 text-slate-400">barcode_scanner</span>
              <input 
                type="text"
                value={searchQuery}
                onChange={e=>setSearchQuery(e.target.value)}
                onKeyDown={handleBarcodeKeyDown}
                placeholder="امسح الباركود أو اكتب اسم الدواء / الاسم العلمي واضغط Enter..."
                className="w-full bg-slate-50/80 border border-slate-200 rounded-xl pr-11 pl-4 py-3 text-sm focus:bg-white focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
                autoFocus
              />
              {searchQuery && (
                <button 
                  onClick={()=>setSearchQuery('')}
                  className="absolute left-3 top-3 text-slate-400 hover:text-slate-600"
                >
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              )}
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 mt-3 overflow-x-auto pb-1">
              {['الكل', 'أدوية', 'مستلزمات', 'تجميل'].map(cat => (
                <button
                  key={cat}
                  onClick={()=>setSelectedCategory(cat)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                    selectedCategory === cat 
                      ? 'bg-primary text-white shadow-sm' 
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
              <span className="text-xs text-slate-400 mr-auto">({filteredMedicines.length} صنف متوفر)</span>
            </div>
          </div>

          {/* Medicines Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
            {loading ? (
              <div className="col-span-2 py-12 text-center text-slate-400">
                <span className="material-symbols-outlined text-4xl animate-spin mb-2">progress_activity</span>
                <p>جارٍ تحميل الأصناف...</p>
              </div>
            ) : filteredMedicines.length === 0 ? (
              <div className="col-span-2 py-12 text-center glass-card rounded-2xl text-slate-400">
                <span className="material-symbols-outlined text-5xl text-slate-300 mb-2">medication</span>
                <p className="font-bold text-slate-600">لا توجد أصناف تطابق البحث</p>
                <p className="text-xs text-slate-400 mt-1">تأكد من كتابة الاسم أو رقم الباركود بدقة</p>
              </div>
            ) : (
              paginatedMedicines.map(med => {
                const isOutOfStock = med.stock <= 0
                const isLowStock = med.stock > 0 && med.stock <= med.minStock
                return (
                  <div 
                    key={med.id}
                    onClick={()=>!isOutOfStock && addToCart(med)}
                    className={`glass-card p-4 rounded-xl border border-slate-100 transition-all flex flex-col justify-between cursor-pointer group ${
                      isOutOfStock 
                        ? 'opacity-50 cursor-not-allowed bg-slate-100' 
                        : 'hover:border-primary/50 hover:shadow-md active:scale-[0.99]'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start mb-1">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-500">{med.barcode}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isOutOfStock ? 'bg-rose-100 text-rose-700' : (isLowStock ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700')
                        }`}>
                          {isOutOfStock ? 'نفد' : `متبقي: ${med.stock}`}
                        </span>
                      </div>
                      <h4 className="font-bold text-slate-800 text-sm leading-snug group-hover:text-primary transition-colors">{med.name}</h4>
                      <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">{med.scientificName}</p>
                    </div>

                    <div className="flex justify-between items-center mt-3 pt-2 border-t border-slate-100">
                      <div>
                        <span className="text-base font-black text-slate-900 font-mono">{Number(med.sellingPrice).toFixed(2)}</span>
                        <span className="text-[10px] text-slate-500 mr-1">ر.س</span>
                      </div>
                      <button 
                        type="button"
                        disabled={isOutOfStock}
                        className="w-8 h-8 rounded-lg bg-blue-50 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all shadow-sm"
                        title="إضافة للسلة"
                      >
                        <span className="material-symbols-outlined text-lg">add_shopping_cart</span>
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {filteredMedicines.length > perPage && (
            <div className="glass-card rounded-2xl overflow-hidden border border-slate-200/60">
              <Pagination
                page={page}
                totalItems={filteredMedicines.length}
                perPage={perPage}
                onPageChange={setPage}
                itemLabel="صنف"
              />
            </div>
          )}
        </div>

        {/* Right Side: Active Cart & Billing (Cols: 5) */}
        <div className="col-span-12 lg:col-span-5 space-y-4">
          <div className="glass-card rounded-2xl shadow-sm border border-slate-200/60 overflow-hidden flex flex-col h-[calc(100vh-140px)]">
            {/* Cart Header */}
            <div className="p-4 bg-slate-50/80 border-b border-slate-200/60 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">shopping_basket</span>
                <h3 className="font-bold text-slate-800 text-sm">سلة الفاتورة الحالية</h3>
                <span className="bg-primary/10 text-primary px-2 py-0.5 rounded-full text-xs font-bold">{cart.length}</span>
              </div>
              {cart.length > 0 && (
                <button 
                  onClick={clearCart} 
                  className="text-xs text-rose-600 hover:text-rose-700 flex items-center gap-1 font-medium"
                >
                  <span className="material-symbols-outlined text-sm">delete_sweep</span>
                  إفراغ السلة
                </button>
              )}
            </div>

            {/* Customer & Patient Info */}
            <div className="p-3 bg-white border-b border-slate-100 flex items-center gap-3">
              <span className="material-symbols-outlined text-slate-400 text-lg">person</span>
              <input 
                type="text" 
                value={customerName} 
                onChange={e=>setCustomerName(e.target.value)} 
                placeholder="اسم العميل (اختياري)..."
                className="w-full text-xs bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 outline-none focus:bg-white focus:border-primary"
              />
            </div>

            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                  <span className="material-symbols-outlined text-5xl text-slate-300 mb-2">add_shopping_cart</span>
                  <p className="font-bold text-slate-600 text-sm">السلة فارغة</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-[200px]">اختر الأدوية من القائمة أو امسح الباركود لإضافتها مباشرة للفاتورة</p>
                </div>
              ) : (
                cart.map(item => (
                  <div key={item.id} className="p-3 rounded-xl bg-white border border-slate-100 hover:border-slate-200 transition-all flex items-center justify-between gap-3 shadow-xs">
                    <div className="flex-1 min-w-0">
                      <h5 className="font-bold text-slate-800 text-xs truncate">{item.name}</h5>
                      <span className="text-[11px] font-mono text-slate-400">{item.price.toFixed(2)} ر.س / للوحدة</span>
                    </div>

                    {/* Quantity Controls */}
                    <div className="flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded-lg">
                      <button 
                        onClick={()=>updateQuantity(item.id, -1)}
                        className="w-6 h-6 rounded bg-white text-slate-700 flex items-center justify-center font-bold hover:bg-slate-200 active:scale-95 text-xs shadow-xs"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-mono font-bold text-xs">{item.quantity}</span>
                      <button 
                        onClick={()=>updateQuantity(item.id, 1)}
                        className="w-6 h-6 rounded bg-white text-slate-700 flex items-center justify-center font-bold hover:bg-slate-200 active:scale-95 text-xs shadow-xs"
                      >
                        +
                      </button>
                    </div>

                    {/* Total & Delete */}
                    <div className="text-left min-w-[70px]">
                      <div className="font-bold font-mono text-slate-900 text-xs">{item.total.toFixed(2)} ر.س</div>
                      <button 
                        onClick={()=>removeFromCart(item.id)}
                        className="text-[10px] text-rose-500 hover:text-rose-700 hover:underline mt-0.5"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Payment & Checkout Panel */}
            <div className="p-4 bg-slate-50/90 border-t border-slate-200 space-y-3">
              {/* Payment Method Selector */}
              <div>
                <label className="text-[11px] font-bold text-slate-500 mb-1.5 block">طريقة الدفع:</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'نقدي', label: 'نقدي', icon: 'payments' },
                    { id: 'مدى / بطاقة', label: 'مدى / شبكة', icon: 'credit_card' },
                    { id: 'تأمين صحي', label: 'تأمين طبي', icon: 'health_and_safety' }
                  ].map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={()=>setPaymentMethod(m.id)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold flex flex-col items-center gap-1 border transition-all ${
                        paymentMethod === m.id 
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm' 
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span className="material-symbols-outlined text-lg">{m.icon}</span>
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cash Paid Amount / Change */}
              {paymentMethod === 'نقدي' && (
                <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-600">المبلغ المستلم من العميل:</span>
                    <input 
                      type="number" 
                      min="0"
                      step="0.01"
                      value={paidAmount} 
                      onChange={e=>setPaidAmount(e.target.value)}
                      placeholder={finalPayable.toFixed(2)}
                      className="w-24 text-left font-mono font-bold text-xs p-1.5 bg-slate-50 border rounded-lg outline-none focus:border-primary"
                    />
                  </div>
                  {numericPaid > finalPayable && (
                    <div className="flex justify-between items-center text-xs font-bold text-emerald-700 pt-1 border-t border-dashed">
                      <span>المتبقي للعميل (الفكة):</span>
                      <span className="font-mono">{changeDue.toFixed(2)} ر.س</span>
                    </div>
                  )}
                </div>
              )}

              {/* Insurance Deductible */}
              {paymentMethod === 'تأمين صحي' && (
                <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-between text-xs">
                  <span className="text-blue-800 font-medium">نسبة تحمل المريض (0 - 100%):</span>
                  <div className="flex items-center gap-1">
                    <input 
                      type="number" 
                      min="0"
                      max="100"
                      value={insuranceDeductible} 
                      onChange={e=>{
                        const v = Number(e.target.value)
                        setInsuranceDeductible(Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0)
                      }}
                      className="w-16 text-center font-bold p-1 bg-white border rounded" 
                    />
                    <span className="font-bold text-blue-800">%</span>
                  </div>
                </div>
              )}

              {/* Totals Breakdown */}
              <div className="space-y-1 text-xs text-slate-500 pt-1">
                <div className="flex justify-between">
                  <span>المجموع الفرعي:</span>
                  <span className="font-mono">{netSubtotal.toFixed(2)} ر.س</span>
                </div>
                <div className="flex justify-between">
                  <span>ضريبة القيمة المضافة (15%):</span>
                  <span className="font-mono">{vatAmount.toFixed(2)} ر.س</span>
                </div>
                <div className="flex justify-between text-base font-black text-slate-900 pt-1 border-t border-slate-200">
                  <span>الإجمالي المطلوب:</span>
                  <span className="text-primary font-mono">{finalPayable.toFixed(2)} ر.س</span>
                </div>
              </div>

              {/* Complete & Print Checkout Button */}
              <button
                type="button"
                onClick={handleCheckout}
                disabled={cart.length === 0}
                className="w-full py-3.5 bg-primary text-white font-bold rounded-xl flex items-center justify-center gap-2 hover:bg-blue-700 active:scale-98 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-500/20"
              >
                <span className="material-symbols-outlined text-xl">receipt_long</span>
                إتمام الفاتورة والطباعة (F9)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Thermal Receipt Print Modal */}
      {receiptOpen && completedSale && (
        <ReceiptModal 
          open={receiptOpen} 
          sale={completedSale} 
          onClose={()=>setReceiptOpen(false)} 
        />
      )}
    </div>
  )
}
