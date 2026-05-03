import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Login from './pages/Login'
import AdminDashboard from './pages/AdminDashboard'
import UploadStudents from './pages/UploadStudents'
import ManageExamHalls from './pages/ManageExamHalls'
import SeatingAllocation from './pages/SeatingAllocation'
import SeatingReport from './pages/SeatingReport'
import SeatingLayout from './pages/SeatingLayout'

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth()
  return isAuthenticated ? children : <Navigate to="/login" />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
      <Route path="/upload" element={<ProtectedRoute><UploadStudents /></ProtectedRoute>} />
      <Route path="/halls" element={<ProtectedRoute><ManageExamHalls /></ProtectedRoute>} />
      <Route path="/allocation" element={<ProtectedRoute><SeatingAllocation /></ProtectedRoute>} />
      <Route path="/reports" element={<ProtectedRoute><SeatingReport /></ProtectedRoute>} />
      <Route path="/seating-layout" element={<ProtectedRoute><SeatingLayout /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
}
