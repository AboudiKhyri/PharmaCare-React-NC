import React from 'react'

/**
 * Production Error Boundary
 * Catches unexpected render/lifecycle errors across the SPA and provides
 * clean Arabic recovery actions instead of a blank white screen.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'حدث خطأ غير متوقع في واجهة التطبيق'
    }
  }

  componentDidCatch(error, info) {
    console.error('PharmaCare ErrorBoundary caught:', error, info)
  }

  handleReload = () => {
    window.location.reload()
  }

  handleResetState = () => {
    this.setState({ hasError: false, errorMessage: '' })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="dir-rtl min-h-screen bg-background text-on-background flex items-center justify-center p-6">
          <div className="glass-card max-w-md w-full rounded-2xl p-6 border border-rose-200 shadow-xl text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-3xl">error</span>
            </div>
            <h2 className="text-lg font-black text-slate-800">حدث خطأ غير متوقع في الشاشة</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              تم احتواء الخطأ تلقائياً لحماية بياناتك المحفوظة. يمكنك إعادة المحاولة أو تحديث الصفحة.
            </p>
            {this.state.errorMessage && (
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-rose-700 break-words">
                {this.state.errorMessage}
              </div>
            )}
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleResetState}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                إعادة المحاولة
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="px-5 py-2 bg-primary text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition shadow-sm"
              >
                تحديث الصفحة
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
