/**
 * HTML Entity Escaping Utility
 * Prevents DOM-based Cross-Site Scripting (XSS) when interpolating user-supplied strings
 * into dynamically generated HTML documents (e.g. thermal receipts and print previews).
 */
const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}

export function escapeHtml(value) {
  if (value === null || value === undefined) return ''
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch])
}
