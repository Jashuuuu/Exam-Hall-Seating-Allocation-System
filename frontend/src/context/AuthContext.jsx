import { createContext, useContext, useState, useEffect } from 'react'

const AuthContext = createContext()

export const useAuth = () => useContext(AuthContext)

export const AuthProvider = ({ children }) => {
  const [admin, setAdmin] = useState(null)
  const [token, setToken] = useState(localStorage.getItem('token'))

  useEffect(() => {
    if (token) {
      const adminData = JSON.parse(localStorage.getItem('admin') || 'null')
      setAdmin(adminData)
    }
  }, [token])

  const login = (tokenData, adminData) => {
    localStorage.setItem('token', tokenData)
    localStorage.setItem('admin', JSON.stringify(adminData))
    setToken(tokenData)
    setAdmin(adminData)
  }

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('admin')
    setToken(null)
    setAdmin(null)
  }

  return (
    <AuthContext.Provider value={{ admin, token, login, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  )
}
