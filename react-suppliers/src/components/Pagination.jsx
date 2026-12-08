import React, { memo } from 'react'

/**
 * Reusable Arabic RTL Pagination Component
 * Prevents DOM bloat on large inventories, sales logs, returns, and reports.
 */
function Pagination({ page, totalItems, perPage, onPageChange, itemLabel = 'عنصر' }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const startIdx = totalItems === 0 ? 0 : (safePage - 1) * perPage + 1
  const endIdx = Math.min(safePage * perPage, totalItems)

  // Compact page window when totalPages > 7
  const pageNumbers = []
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pageNumbers.push(i)
  } else {
    pageNumbers.push(1)
    if (safePage > 3) pageNumbers.push('...')
    const from = Math.max(2, safePage - 1)
    const to = Math.min(totalPages - 1, safePage + 1)
    for (let i = from; i <= to; i++) pageNumbers.push(i)
    if (safePage < totalPages - 2) pageNumbers.push('...')
    pageNumbers.push(totalPages)
  }

  return (
    <div className="px-6 py-3 bg-white/40 border-t border-slate-200/60 flex flex-wrap justify-between items-center gap-3 text-xs">
      <span className="text-slate-400">
        عرض {startIdx}-{endIdx} من أصل {totalItems} {itemLabel}
      </span>
      {totalPages > 1 && (
        <div className="flex gap-1.5 items-center">
          <button
            type="button"
            onClick={() => onPageChange(safePage - 1)}
            disabled={safePage <= 1}
            className="px-3 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition"
          >
            السابق
          </button>
          {pageNumbers.map((num, idx) =>
            num === '...' ? (
              <span key={`ellipsis-${idx}`} className="px-1.5 text-slate-400">...</span>
            ) : (
              <button
                key={num}
                type="button"
                onClick={() => onPageChange(num)}
                className={`w-7 h-7 rounded-lg text-xs font-bold transition ${
                  safePage === num ? 'bg-primary text-white shadow-xs' : 'border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {num}
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => onPageChange(safePage + 1)}
            disabled={safePage >= totalPages}
            className="px-3 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition"
          >
            التالي
          </button>
        </div>
      )}
    </div>
  )
}

export default memo(Pagination)
