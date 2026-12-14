import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import SearchTrains from './pages/SearchTrains';
import TrainDetails from './pages/TrainDetails';
import PassengerDetails from './pages/PassengerDetails';
import Payment from './pages/Payment';
import BookingSuccess from './pages/BookingSuccess';
import Dashboard from './pages/Dashboard';
import MyBookings from './pages/MyBookings';
import About from './pages/About';
import { HelpPage, PrivacyPage, TermsPage } from './pages/InfoPages';

const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));

function PageFallback() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="h-64 animate-pulse rounded-2xl bg-white p-6" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <div className="flex min-h-screen flex-col bg-[#F4F6FA] text-slate-900 lg:flex-row">
            <Navbar />
            <div className="flex min-w-0 flex-1 flex-col">
              <main className="flex-1">
                <Suspense fallback={<PageFallback />}>
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/search" element={<SearchTrains />} />
                    <Route path="/trains/:scheduleId" element={<TrainDetails />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/help" element={<HelpPage />} />
                    <Route path="/privacy" element={<PrivacyPage />} />
                    <Route path="/terms" element={<TermsPage />} />

                    <Route
                      path="/book/passengers"
                      element={
                        <ProtectedRoute>
                          <PassengerDetails />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/book/payment/:bookingId"
                      element={
                        <ProtectedRoute>
                          <Payment />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/booking/success/:bookingId"
                      element={
                        <ProtectedRoute>
                          <BookingSuccess />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/dashboard"
                      element={
                        <ProtectedRoute>
                          <Dashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/my-bookings"
                      element={
                        <ProtectedRoute>
                          <MyBookings />
                        </ProtectedRoute>
                      }
                    />

                    <Route
                      path="/admin"
                      element={
                        <ProtectedRoute requireAdmin>
                          <AdminDashboard />
                        </ProtectedRoute>
                      }
                    />

                    <Route path="*" element={<Home />} />
                  </Routes>
                </Suspense>
              </main>
              <Footer />
            </div>
          </div>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
