/**
 * Local Offline SVG Icon Registry & Fallback Image Placeholder
 * Loaded automatically when internet access or Google Fonts (Material Symbols Outlined)
 * fails to load, or when the user enables Offline Fallback Mode manually.
 *
 * Every icon uses a clean 24x24 viewBox inheriting `currentColor` so Tailwind/CSS
 * text color and font-size classes apply seamlessly.
 */

export const ICON_PATHS = {
  account_balance: '<path d="M3 10h18M5 10v8M9 10v8M15 10v8M19 10v8M2 21h20M12 3L2 8v2h20V8l-10-5z"/>',
  account_balance_wallet: '<path d="M21 7H5a2 2 0 0 1 0-4h14v4zm0 0v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5"/><circle cx="16.5" cy="13.5" r="1.5" fill="black" stroke="none"/>',
  account_circle: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="9.5" r="3"/><path d="M6.8 18.6a6 6 0 0 1 10.4 0"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  add_circle: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  add_shopping_cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11l2-7H7M14 5h4M16 3v4"/>',
  analytics: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 17v-5M12 17V7M16 17v-3"/>',
  arrow_back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  arrow_left: '<path d="M15 18l-6-6 6-6"/>',
  assessment: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 17v-6M12 17V9M16 17v-3"/>',
  assignment_return: '<path d="M19 4h-4.2A3 3 0 0 0 9.2 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><path d="M12 11H8m0 0l3-3m-3 3l3 3m1-3h4v4"/>',
  backup: '<path d="M12 16V8M8.5 11.5L12 8l3.5 3.5"/><path d="M6.5 19h11a4.5 4.5 0 0 0 .9-8.9A6 6 0 0 0 6.7 8.4 4 4 0 0 0 6.5 19z"/>',
  badge: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16a3 3 0 0 1 6 0M14 10h4M14 14h3"/>',
  bar_chart: '<path d="M4 20h16M7 20v-7M12 20V6M17 20v-10"/>',
  barcode_scanner: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M14 8v8M17 8v8"/>',
  calendar_month: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
  calendar_today: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.4 2.1L9.1 11a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.8.7a2 2 0 0 1 1.7 1.9z"/>',
  check_circle: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
  chevron_left: '<path d="M15 18l-6-6 6-6"/>',
  close: '<path d="M18 6L6 18M6 6l12 12"/>',
  cloud_done: '<path d="M6.5 19h11a4.5 4.5 0 0 0 .9-8.9A6 6 0 0 0 6.7 8.4 4 4 0 0 0 6.5 19z"/><path d="M9.5 13.5l2 2 3.5-4"/>',
  cloud_off: '<path d="M2 2l20 20M17.5 19H6.5a4 4 0 0 1-.6-8M9.3 5.5A6 6 0 0 1 18.4 10a4.5 4.5 0 0 1 2.7 6.8"/>',
  contactless: '<circle cx="12" cy="12" r="9"/><path d="M8.5 15a5 5 0 0 0 0-6M11.5 16.5a8 8 0 0 0 0-9M14.5 18a11 11 0 0 0 0-12"/>',
  credit_card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  credit_card_off: '<path d="M2 2l20 20M2 10h8M15.5 10H22M4 5h16a2 2 0 0 1 2 2v10M2 7v10a2 2 0 0 0 2 2h13"/>',
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  delete: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14M10 11v6M14 11v6"/>',
  delete_sweep: '<path d="M3 6h12M6 6V4h6v2M5 6l1 13a1.5 1.5 0 0 0 1.5 1.5h3A1.5 1.5 0 0 0 12 19l1-13M15 10h6M15 14h5M15 18h3"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
  error: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
  event_busy: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9.5 14.5l5 5M14.5 14.5l-5 5"/>',
  filter_alt: '<path d="M3 4h18l-7 8.5V19l-4 2v-8.5L3 4z"/>',
  filter_list: '<path d="M3 6h18M6 12h12M10 18h4"/>',
  group: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14a5.5 5.5 0 0 1 5.5 6"/>',
  health_and_safety: '<path d="M12 2l8 3.5V11c0 5.2-3.4 9.7-8 11-4.6-1.3-8-5.8-8-11V5.5L12 2z"/><path d="M12 8v8M8 12h8"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  hourglass_empty: '<path d="M6 2h12M6 22h12M7 2v4l5 6-5 6v4M17 2v4l-5 6 5 6v4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  inventory: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 14h6"/>',
  inventory_2: '<path d="M21 8v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8M2 4h20v4H2zM10 13h4"/>',
  local_shipping: '<path d="M1 4h14v11H1zM15 8h4l3 4v3h-7V8z"/><circle cx="5.5" cy="18" r="2"/><circle cx="18.5" cy="18" r="2"/>',
  medical_services: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M12 10v7M8.5 13.5h7"/>',
  medication: '<rect x="6" y="6" width="12" height="15" rx="2"/><path d="M8 3h8M12 10v7M8.5 13.5h7"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  notifications: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  notifications_active: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0M2 8a9.5 9.5 0 0 1 2-4M22 8a9.5 9.5 0 0 0-2-4"/>',
  payment: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  payments: '<rect x="2" y="6" width="16" height="11" rx="2"/><circle cx="10" cy="11.5" r="2"/><path d="M6 19h14a2 2 0 0 0 2-2V9"/>',
  pending_actions: '<path d="M16 4h2a2 2 0 0 1 2 2v5M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6"/><rect x="8" y="2" width="8" height="4" rx="1"/><circle cx="17" cy="17" r="4"/><path d="M17 15v2l1.5 1"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>',
  person_add: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0M19 8v6M16 11h6"/>',
  point_of_sale: '<rect x="3" y="4" width="18" height="7" rx="1.5"/><path d="M5 11l-2 8a1.5 1.5 0 0 0 1.5 2h15a1.5 1.5 0 0 0 1.5-2l-2-8M8 15h2M14 15h2M8 18h8"/>',
  print: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/>',
  progress_activity: '<path d="M12 3a9 9 0 1 0 9 9"/>',
  receipt: '<path d="M5 3v18l2.5-1.5L10 21l2-1.5L14 21l2.5-1.5L19 21V3l-2.5 1.5L14 3l-2 1.5L10 3 7.5 4.5 5 3zM8 9h8M8 13h8M8 17h5"/>',
  receipt_long: '<path d="M6 3v18l2-1.5L10 21l2-1.5L14 21l2-1.5L18 21V3H6zM9 8h6M9 12h6M9 16h4"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5"/>',
  restore: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
  schedule: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  shopping_basket: '<path d="M5 10l4-6M19 10l-4-6M2 10h20l-2 9a2 2 0 0 1-2 1H6a2 2 0 0 1-2-1l-2-9zM9 14v3M15 14v3"/>',
  shopping_cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11l2-7H6.5"/>',
  support_agent: '<path d="M4 13v-2a8 8 0 0 1 16 0v2"/><rect x="2" y="13" width="4" height="6" rx="1.5"/><rect x="18" y="13" width="4" height="6" rx="1.5"/><path d="M18 19a4 4 0 0 1-4 3h-2"/>',
  task_alt: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 5-5.5"/>',
  trending_down: '<path d="M22 17l-7.5-7.5-4 4L2 5M16 17h6v-6"/>',
  trending_up: '<path d="M22 7l-7.5 7.5-4-4L2 19M16 7h6v6"/>',
  upload_file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"/><path d="M14 2v6h6M12 18v-6M9.5 14.5L12 12l2.5 2.5"/>',
  verified: '<path d="M12 2l2.4 2.4 3.4-.5.9 3.3 3 1.6-1.4 3.1 1.4 3.1-3 1.6-.9 3.3-3.4-.5L12 22l-2.4-2.4-3.4.5-.9-3.3-3-1.6 1.4-3.1-1.4-3.1 3-1.6.9-3.3 3.4.5L12 2z"/><path d="M9 12l2 2 4-4"/>',
  visibility: '<path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  warning: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
  wifi_off: '<path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 12.6a10 10 0 0 1 5.2-2.4M16.7 11a10 10 0 0 1 2.3 1.6M2 8.8a15 15 0 0 1 4.2-2.6M10.7 5a15 15 0 0 1 11.3 3.8"/><circle cx="12" cy="20" r="1" fill="black" stroke="none"/>'
}

const DEFAULT_PATH = '<circle cx="12" cy="12" r="8"/><path d="M12 8v4M12 16h.01"/>'

const dataUriCache = new Map()

/**
 * Generates an inline <svg> element string for any Material Symbols icon name.
 */
export function getIconSvgMarkup(iconName) {
  const key = String(iconName || '').trim()
  const inner = ICON_PATHS[key] || DEFAULT_PATH
  return `<svg xmlns="http://www.w3.org/2000/svg" class="offline-svg-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`
}

/**
 * Returns a cached CSS `url("data:image/svg+xml,...")` value for CSS mask-image rendering.
 * Keeps React's TextNode children 100% intact with zero DOM reconciliation conflicts.
 */
export function getIconDataUri(iconName) {
  const key = String(iconName || '').trim()
  if (dataUriCache.has(key)) return dataUriCache.get(key)
  const svg = getIconSvgMarkup(key)
  const uri = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`
  dataUriCache.set(key, uri)
  return uri
}

/**
 * Local inline SVG Data-URI placeholder substituted automatically whenever
 * any external <img> fails to load due to offline / network failure.
 */
export const FALLBACK_IMAGE_DATA_URI =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">' +
      '<rect width="64" height="64" rx="14" fill="#e8eef7"/>' +
      '<rect x="18" y="20" width="28" height="24" rx="5" fill="#0059bb" opacity="0.14"/>' +
      '<path d="M32 24v16M24 32h16" stroke="#0059bb" stroke-width="4" stroke-linecap="round"/>' +
    '</svg>'
  )
