/**
 * Dual-Mode Online / Offline Fallback Controller ("نظامين: متصل / محلي احتياطي")
 *
 * Tailwind CSS is now 100% locally compiled at build time (zero external JS CDN,
 * 100% pixel-identical styling online and offline).
 *
 * Mode 1 (Online): Uses Google Fonts (Material Symbols Outlined) + Inter.
 * Mode 2 (Offline Local Fallback): Activated automatically when internet access or
 * Google Fonts fails (or manually toggled in Settings). Dynamically loads local
 * SVG icon masks from `./iconRegistry.js` via requestAnimationFrame-batched
 * MutationObserver, and intercepts any broken `<img>` elements with an inline SVG
 * placeholder (`FALLBACK_IMAGE_DATA_URI`).
 */

const STORAGE_KEY = 'offline_fallback_mode'

let registryModule = null
let observer = null
let initialized = false
let rafId = null
const pendingNodes = new Set()
const listeners = new Set()

const state = {
  manualOffline: false,
  networkOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
  fontsFailed: false,
  iconsFallbackActive: false,
  localCssCompiled: true
}

function notify() {
  const snapshot = getOfflineState()
  listeners.forEach((fn) => {
    try {
      fn(snapshot)
    } catch (e) {
      console.error(e)
    }
  })
}

export function getOfflineState() {
  return {
    ...state,
    isOfflineMode: state.iconsFallbackActive
  }
}

export function subscribeOfflineState(listener) {
  listeners.add(listener)
  listener(getOfflineState())
  return () => listeners.delete(listener)
}

async function ensureRegistry() {
  if (!registryModule) {
    registryModule = await import('./iconRegistry')
  }
  return registryModule
}

function applyIconToElement(el, getIconDataUri) {
  if (!el || el.nodeType !== 1) return
  if (!el.classList || !el.classList.contains('material-symbols-outlined')) return
  const iconName = (el.textContent || '').trim()
  if (!iconName) return
  if (el.getAttribute('data-offline-icon') === iconName && el.getAttribute('data-offline-ready') === 'true') {
    return
  }
  el.style.setProperty('--offline-icon-url', getIconDataUri(iconName))
  el.setAttribute('data-offline-icon', iconName)
  el.setAttribute('data-offline-ready', 'true')
}

function scanSubtree(root, getIconDataUri) {
  if (!root || root.nodeType !== 1) return
  if (root.classList && root.classList.contains('material-symbols-outlined')) {
    applyIconToElement(root, getIconDataUri)
  }
  const nodes = root.querySelectorAll ? root.querySelectorAll('.material-symbols-outlined') : []
  for (let i = 0; i < nodes.length; i++) {
    applyIconToElement(nodes[i], getIconDataUri)
  }
}

function flushPendingNodes(getIconDataUri) {
  rafId = null
  if (!state.iconsFallbackActive) {
    pendingNodes.clear()
    return
  }
  pendingNodes.forEach((node) => {
    if (node && node.isConnected) {
      scanSubtree(node, getIconDataUri)
    }
  })
  pendingNodes.clear()
}

function scheduleNodeScan(node, getIconDataUri) {
  if (!node || node.nodeType !== 1) return
  pendingNodes.add(node)
  if (rafId !== null) return
  const schedule = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (cb) => setTimeout(cb, 0)
  rafId = schedule(() => flushPendingNodes(getIconDataUri))
}

async function startIconObserver() {
  const mod = await ensureRegistry()
  const { getIconDataUri } = mod

  if (typeof document === 'undefined' || !document.body) return
  scanSubtree(document.body, getIconDataUri)

  if (observer) return
  observer = new MutationObserver((mutations) => {
    if (!state.iconsFallbackActive) return
    for (let i = 0; i < mutations.length; i++) {
      const m = mutations[i]
      if (m.type === 'characterData') {
        const parent = m.target && m.target.parentElement
        if (parent) scheduleNodeScan(parent, getIconDataUri)
      } else if (m.type === 'childList') {
        for (let j = 0; j < m.addedNodes.length; j++) {
          const node = m.addedNodes[j]
          if (node.nodeType === 1) {
            scheduleNodeScan(node, getIconDataUri)
          } else if (node.nodeType === 3 && node.parentElement) {
            scheduleNodeScan(node.parentElement, getIconDataUri)
          }
        }
      }
    }
  })

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  })
}

function stopIconObserver() {
  if (observer) {
    observer.disconnect()
    observer = null
  }
  if (rafId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  pendingNodes.clear()
}

async function syncFallbackState() {
  const shouldUseOfflineIcons = Boolean(state.manualOffline || state.networkOffline || state.fontsFailed)
  state.iconsFallbackActive = shouldUseOfflineIcons

  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('offline-icons', shouldUseOfflineIcons)
  }

  if (shouldUseOfflineIcons) {
    await startIconObserver()
  } else {
    stopIconObserver()
  }

  notify()
}

function verifyMaterialSymbolsLigatureRendered() {
  if (typeof document === 'undefined' || !document.body) return false
  try {
    const probe = document.createElement('span')
    probe.textContent = 'check_circle'
    probe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;display:inline-block;width:auto;font-family:"Material Symbols Outlined",monospace;font-feature-settings:"liga" 1;font-size:24px;line-height:1;visibility:hidden;pointer-events:none;white-space:nowrap;'
    document.body.appendChild(probe)
    const width = probe.getBoundingClientRect().width
    document.body.removeChild(probe)
    // A rendered Material Symbol glyph at 24px is ~24px wide; fallback text "check_circle" is > 95px wide.
    return width > 0 && width <= 42
  } catch {
    return false
  }
}

async function probeExternalResources() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  if (window.__FONTS_FAILED__ || !navigator.onLine) {
    state.fontsFailed = true
    await syncFallbackState()
    return
  }

  // Actively verify whether Material Symbols Outlined font loaded AND actually renders ligatures
  if (document.fonts && typeof document.fonts.load === 'function') {
    try {
      const timeout = new Promise((resolve) => setTimeout(() => resolve('timeout'), 1800))
      const fontLoad = document.fonts.load('24px "Material Symbols Outlined"', 'check_circle')
      const result = await Promise.race([fontLoad, timeout])
      const facesLoaded = Array.isArray(result) && result.length > 0 && result.some((f) => f.status === 'loaded')
      const ligatureOk = facesLoaded && verifyMaterialSymbolsLigatureRendered()
      state.fontsFailed = !ligatureOk
    } catch {
      state.fontsFailed = true
    }
  } else {
    state.fontsFailed = !verifyMaterialSymbolsLigatureRendered()
  }

  await syncFallbackState()
}

export async function setManualOfflineMode(enabled) {
  state.manualOffline = Boolean(enabled)
  try {
    localStorage.setItem(STORAGE_KEY, state.manualOffline ? 'true' : 'false')
  } catch {
    // Ignore storage quota errors
  }
  await syncFallbackState()
}

function installGlobalImageFallback() {
  if (typeof window === 'undefined') return
  window.addEventListener(
    'error',
    async (event) => {
      const target = event.target
      if (target && target.tagName === 'IMG' && !target.dataset.fallbackApplied) {
        target.dataset.fallbackApplied = 'true'
        try {
          const { FALLBACK_IMAGE_DATA_URI } = await ensureRegistry()
          target.src = FALLBACK_IMAGE_DATA_URI
          target.alt = target.alt || 'صورة بديلة محلية'
        } catch {
          // Ignore
        }
      }
    },
    true
  )
}

export function initOfflineFallback() {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  try {
    state.manualOffline = localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    state.manualOffline = false
  }

  state.networkOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false
  state.fontsFailed = Boolean(window.__FONTS_FAILED__)

  installGlobalImageFallback()

  window.addEventListener('offline', () => {
    state.networkOffline = true
    syncFallbackState()
  })

  window.addEventListener('online', () => {
    state.networkOffline = false
    window.__FONTS_FAILED__ = false
    probeExternalResources()
  })

  syncFallbackState()

  setTimeout(() => {
    probeExternalResources()
  }, 600)
}
