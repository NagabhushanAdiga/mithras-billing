import { useEffect } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { AuditProvider } from './context/AuditContext'
import { StoreProvider, useStore } from './context/StoreContext'
import { ToastProvider } from './context/ToastContext'
import LoginPage from './components/auth/LoginPage'
import MainLayout from './components/layout/MainLayout'
import { PageSkeleton } from './components/common/PageSkeleton'
import DashboardPage from './pages/DashboardPage'
import PosPage from './pages/PosPage'
import ProductsPage from './pages/ProductsPage'
import BulkUploadPage from './pages/BulkUploadPage'
import ReportsPage from './pages/ReportsPage'
import SettingsPage from './pages/SettingsPage'
import AuditPage from './pages/AuditPage'
import TeamPage from './pages/TeamPage'
import GroupsPage from './pages/GroupsPage'
import SubcategoriesPage from './pages/SubcategoriesPage'
import BarcodePage from './pages/BarcodePage'
import RecentlyBilledPage from './pages/RecentlyBilledPage'
import { SupportProvider } from './Support/SupportContext'
import SupportPage from './Support/SupportPage'
import { LicenseProvider, useLicense } from './context/LicenseContext'
import LicenseLock from './components/license/LicenseLock'
import { canAccessPath, getDefaultPathForRole } from './config/navItems'
import { usePendingChanges } from './hooks/usePendingChanges'

const APP_INITIAL = { currentPath: '/' }

function AuthBootScreen() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div
        className="h-9 w-9 rounded-full border-2 border-violet-600 border-t-transparent animate-spin"
        aria-label="Loading"
      />
    </div>
  )
}

function AppContent() {
  const { isAuthenticated, user, isAuthReady } = useAuth()
  const { isStoreReady } = useStore()
  const { policy, ready: licenseReady, isPageAllowed } = useLicense()
  const { pendingChanges, patchPendingChanges } = usePendingChanges(APP_INITIAL)
  const { currentPath } = pendingChanges

  useEffect(() => {
    if (isAuthReady && !isAuthenticated) {
      patchPendingChanges({ currentPath: '/' })
    }
  }, [isAuthReady, isAuthenticated, patchPendingChanges])

  useEffect(() => {
    if (!user?.role) return
    if (!canAccessPath(currentPath, user.role) || !isPageAllowed(currentPath)) {
      const fallback = getDefaultPathForRole(user.role)
      patchPendingChanges({ currentPath: isPageAllowed(fallback) ? fallback : '/support' })
    }
  }, [user?.role, currentPath, patchPendingChanges, isPageAllowed])

  const handleNavigate = (path) => {
    if (user?.role && canAccessPath(path, user.role) && isPageAllowed(path)) {
      patchPendingChanges({ currentPath: path })
    }
  }

  const showSkeleton = !isStoreReady

  if (!licenseReady) {
    return <AuthBootScreen />
  }

  if (policy.suspended) {
    return <LicenseLock message={policy.lockMessage} />
  }

  if (!isAuthReady) {
    if (user) {
      return (
        <MainLayout currentPath="/" onNavigate={() => {}}>
          <PageSkeleton path="/" />
        </MainLayout>
      )
    }
    return <AuthBootScreen />
  }

  if (!isAuthenticated) {
    return <LoginPage onSuccess={() => {}} />
  }

  const safePath = canAccessPath(currentPath, user?.role) && isPageAllowed(currentPath)
    ? currentPath
    : isPageAllowed(getDefaultPathForRole(user?.role))
      ? getDefaultPathForRole(user?.role)
      : '/support'

  const renderPage = () => {
    switch (safePath) {
      case '/pos':
        return <PosPage />
      case '/recent-bills':
        return <RecentlyBilledPage />
      case '/products':
        return <ProductsPage />
      case '/bulk-upload':
        return <BulkUploadPage />
      case '/categories':
      case '/groups':
        return <GroupsPage />
      case '/subcategories':
        return <SubcategoriesPage />
      case '/reports':
        return <ReportsPage />
      case '/barcodes':
        return <BarcodePage />
      case '/settings':
        return <SettingsPage />
      case '/audit':
        return <AuditPage />
      case '/team':
        return <TeamPage />
      case '/support':
        return <SupportPage />
      default:
        return <DashboardPage onNavigate={handleNavigate} />
    }
  }

  return (
    <MainLayout currentPath={safePath} onNavigate={handleNavigate}>
      {showSkeleton ? <PageSkeleton path={safePath} /> : renderPage()}
    </MainLayout>
  )
}

export default function App() {
  return (
    <div className="h-full min-h-screen bg-white">
      <LicenseProvider>
        <AuthProvider>
          <AuditProvider>
            <StoreProvider>
              <SupportProvider>
                <ToastProvider>
                  <AppContent />
                </ToastProvider>
              </SupportProvider>
            </StoreProvider>
          </AuditProvider>
        </AuthProvider>
      </LicenseProvider>
    </div>
  )
}
