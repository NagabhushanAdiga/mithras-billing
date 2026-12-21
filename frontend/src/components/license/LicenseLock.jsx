import { HiOutlineLockClosed } from 'react-icons/hi'
import SupportPage from '../../Support/SupportPage'

export default function LicenseLock({ message }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <div className="w-12 h-12 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
            <HiOutlineLockClosed className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-4">This billing app is paused</h1>
          <p className="text-slate-600 mt-2">{message || 'Please contact your provider. You can still raise a support ticket below.'}</p>
        </div>
        <div className="mt-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <SupportPage />
        </div>
      </div>
    </div>
  )
}
