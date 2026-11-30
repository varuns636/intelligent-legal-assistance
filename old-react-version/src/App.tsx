import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { AppDataProvider } from './context/AppDataContext'
import { ToastProvider } from './context/ToastContext'
import { AIExplanationPage } from './pages/AIExplanationPage'
import { CaseTrackingPage } from './pages/CaseTrackingPage'
import { DashboardPage } from './pages/DashboardPage'
import { DocumentUploadPage } from './pages/DocumentUploadPage'
import { LawyerRecommendationPage } from './pages/LawyerRecommendationPage'
import { LoginPage } from './pages/LoginPage'

/*
 * The root of the app.
 * 1. ToastProvider    — lets any component show a small confirmation message.
 * 2. AppDataProvider  — the shared data store (cases, documents…), saved in localStorage.
 * 3. BrowserRouter    — reads the URL and shows the matching page.
 *
 * /login is on its own. Every other page sits inside AppLayout, which adds the sidebar and
 * top bar, and sends the user to /login if they are not logged in.
 */
export default function App() {
  return (
    <ToastProvider>
      <AppDataProvider>
        <BrowserRouter>
          <Routes>
            <Route path="login" element={<LoginPage />} />
            <Route element={<AppLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="documents" element={<DocumentUploadPage />} />
              <Route path="explanation" element={<AIExplanationPage />} />
              <Route path="lawyers" element={<LawyerRecommendationPage />} />
              <Route path="cases" element={<CaseTrackingPage />} />
              {/* Any unknown address goes back to the dashboard */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AppDataProvider>
    </ToastProvider>
  )
}
