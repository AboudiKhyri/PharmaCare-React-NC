/**
 * Shared CSV Export Utility
 * - Prepends UTF-8 BOM (\uFEFF) so Arabic text renders properly in Microsoft Excel.
 * - Neutralizes CSV spreadsheet formula injection (=, @, \t, \r prefixes) while preserving
 *   legitimate negative numbers (e.g. -2500.00).
 */
export function formatCsvCell(value) {
  let str = String(value ?? '')
  // Prevent formula injection for non-numeric formula prefixes
  if (/^[=@\t\r]/.test(str) || (/^[+-]/.test(str) && Number.isNaN(Number(str)))) {
    str = `'${str}`
  }
  return `"${str.replace(/"/g, '""')}"`
}

export function buildCsvContent(headers = [], rows = []) {
  const safeHeaders = Array.isArray(headers) ? headers : []
  const safeRows = Array.isArray(rows) ? rows : []
  const lines = [safeHeaders, ...safeRows].map(row => (Array.isArray(row) ? row : []).map(formatCsvCell).join(','))
  return '\uFEFF' + lines.join('\n')
}

export function exportToCsvFile(headersOrOptions, rowsArg, filenameArg) {
  let headers
  let rows
  let filename

  if (headersOrOptions && !Array.isArray(headersOrOptions) && typeof headersOrOptions === 'object') {
    headers = headersOrOptions.headers || []
    rows = headersOrOptions.rows || []
    filename = headersOrOptions.filename || 'export.csv'
  } else {
    headers = headersOrOptions || []
    rows = rowsArg || []
    filename = filenameArg || 'export.csv'
  }

  const csv = buildCsvContent(headers, rows)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
  return csv
}
