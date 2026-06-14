import { useState, useEffect, useRef } from 'react'
import { GoogleLogin, googleLogout } from '@react-oauth/google'
import './App.css'
import UploadsPage from './UploadsPage'

interface User {
  id: string
  google_id: string
  email: string
  name: string
  picture_url: string | null
  created_at: string
  last_login_at: string
}

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [showDropdown, setShowDropdown] = useState<boolean>(false)
  const [page, setPage] = useState<'home' | 'uploads'>('home')
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Load user session from localStorage
  useEffect(() => {
    const savedUser = localStorage.getItem('spit_user')
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser))
      } catch (e) {
        localStorage.removeItem('spit_user')
      }
    }
  }, [])

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  const handleLoginSuccess = async (credentialResponse: any) => {
    setLoading(true)
    setError(null)
    const googleToken = credentialResponse.credential

    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000'
      const response = await fetch(`${apiUrl}/api/auth/google/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token: googleToken }),
      })

      if (!response.ok) {
        const errData = await response.json()
        throw new Error(errData.detail || 'Failed to authenticate with backend')
      }

      const { user: userData, token } = await response.json()
      setUser(userData)
      localStorage.setItem('spit_user', JSON.stringify(userData))
      localStorage.setItem('spit_token', token)
    } catch (err: any) {
      console.error('Login Error:', err)
      setError(err.message || 'An error occurred during authentication.')
    } finally {
      setLoading(false)
    }
  }

  const handleLoginError = () => {
    setError('Google Sign-In failed. Please try again.')
  }

  const handleLogout = () => {
    googleLogout()
    setUser(null)
    setPage('home')
    localStorage.removeItem('spit_user')
    localStorage.removeItem('spit_token')
    setShowDropdown(false)
  }

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString)
      return date.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    } catch (e) {
      return dateString
    }
  }

  return (
    <div className="flex flex-col min-h-screen text-[var(--text)] bg-[var(--bg)] transition-colors duration-300">
      {/* Sticky Glassmorphic Navbar */}
      <nav className="glass-nav sticky top-0 z-50 flex items-center justify-between px-6 py-4 w-full">
        {/* Left: Logo */}
        <div className="flex items-center space-x-2">
          <span className="logo-text text-3xl font-black cursor-pointer">
            SPIT
          </span>
        </div>

        {/* Center: Nav links (authenticated only) */}
        {user && (
          <div className="flex items-center space-x-1">
            <button
              onClick={() => setPage('home')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${page === 'home' ? 'bg-(--accent-bg) text-(--accent)' : 'text-(--text) hover:bg-(--code-bg)'}`}
            >
              Home
            </button>
            <button
              onClick={() => setPage('uploads')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${page === 'uploads' ? 'bg-(--accent-bg) text-(--accent)' : 'text-(--text) hover:bg-(--code-bg)'}`}
            >
              Uploads
            </button>
          </div>
        )}

        {/* Right: User profile / Google Login */}
        <div className="flex items-center space-x-4">
          {loading && (
            <div className="flex items-center space-x-2">
              <div className="spinner"></div>
              <span className="text-sm text-gray-500">Connecting...</span>
            </div>
          )}

          {!loading && !user && (
            <div className="scale-95 sm:scale-100 origin-right transition-transform duration-200">
              <GoogleLogin
                onSuccess={handleLoginSuccess}
                onError={handleLoginError}
                useOneTap
                theme="filled_blue"
                shape="pill"
                size="medium"
              />
            </div>
          )}

          {!loading && user && (
            <div className="relative" ref={dropdownRef}>
              {/* Trigger */}
              <button
                onClick={() => setShowDropdown(!showDropdown)}
                className="flex items-center space-x-2.5 px-3 py-1.5 rounded-full hover:bg-[var(--code-bg)] transition-all duration-200 focus:outline-none border border-[var(--border)]"
              >
                {user.picture_url ? (
                  <img
                    src={user.picture_url}
                    alt={user.name}
                    className="w-7 h-7 rounded-full object-cover border border-purple-300"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[var(--accent)] text-white flex items-center justify-center font-bold text-xs">
                    {user.name.charAt(0)}
                  </div>
                )}
                <span className="text-sm font-medium hidden sm:inline text-[var(--text-h)]">
                  {user.name.split(' ')[0]}
                </span>
                <svg
                  className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${showDropdown ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* Dropdown Menu */}
              {showDropdown && (
                <div className="dropdown-enter absolute right-0 mt-2 w-64 rounded-xl border border-[var(--border)] bg-[var(--bg)] shadow-lg py-2 z-50 text-left">
                  <div className="px-4 py-2 border-b border-[var(--border)]">
                    <p className="text-sm font-semibold text-[var(--text-h)] truncate">{user.name}</p>
                    <p className="text-xs text-gray-500 truncate">{user.email}</p>
                  </div>
                  <div className="py-1">
                    <div className="px-4 py-1.5 text-xs text-gray-400">
                      User ID: <code className="ml-1 text-[11px] px-1 py-0.5">{user.id}</code>
                    </div>
                  </div>
                  <div className="border-t border-[var(--border)] pt-1">
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 font-medium transition-colors"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-grow flex flex-col items-center justify-center px-4 py-12 max-w-4xl mx-auto w-full">
        {/* Error Notification */}
        {error && (
          <div className="w-full mb-6 p-4 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/50 text-red-700 dark:text-red-300 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <span className="text-sm font-medium">{error}</span>
            </div>
            <button
              onClick={() => setError(null)}
              className="text-red-500 hover:text-red-700 focus:outline-none"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        )}

        {user && page === 'uploads' ? (
          <UploadsPage />
        ) : user ? (
          /* Logged In View */
          <div className="gradient-card w-full rounded-2xl p-6 sm:p-8 text-center transition-all duration-300">
            <div className="relative inline-block mb-4">
              {user.picture_url ? (
                <img
                  src={user.picture_url}
                  alt={user.name}
                  className="profile-ring w-20 h-20 rounded-full mx-auto object-cover border-2 border-[var(--accent)]"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="profile-ring w-20 h-20 rounded-full mx-auto bg-[var(--accent)] text-white flex items-center justify-center font-bold text-3xl">
                  {user.name.charAt(0)}
                </div>
              )}
            </div>

            <h1 className="text-3xl font-bold text-[var(--text-h)] m-0 mb-1">
              Welcome back, {user.name.split(' ')[0]}!
            </h1>
            <p className="text-sm text-gray-500 mb-8">
              Successfully authenticated and persistent in the database.
            </p>

            {/* Database user metadata cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--code-bg)] bg-opacity-30">
                <div className="text-xs font-semibold text-purple-500 uppercase tracking-wider mb-1">DB User ID</div>
                <div className="font-mono text-sm text-[var(--text-h)] flex items-center">
                  <span className="bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-[10px] font-bold px-1.5 py-0.5 rounded mr-2">PK</span>
                  {user.id}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--code-bg)] bg-opacity-30">
                <div className="text-xs font-semibold text-purple-500 uppercase tracking-wider mb-1">Google Provider ID</div>
                <div className="font-mono text-sm text-[var(--text-h)] truncate" title={user.google_id}>
                  {user.google_id}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--code-bg)] bg-opacity-30">
                <div className="text-xs font-semibold text-purple-500 uppercase tracking-wider mb-1">Primary Email</div>
                <div className="text-sm text-[var(--text-h)] truncate">{user.email}</div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--code-bg)] bg-opacity-30">
                <div className="text-xs font-semibold text-purple-500 uppercase tracking-wider mb-1">Full Name</div>
                <div className="text-sm text-[var(--text-h)] truncate">{user.name}</div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--code-bg)] bg-opacity-30">
                <div className="text-xs font-semibold text-purple-500 uppercase tracking-wider mb-1">Account Created</div>
                <div className="text-sm text-[var(--text-h)]">{formatDate(user.created_at)}</div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--code-bg)] bg-opacity-30">
                <div className="text-xs font-semibold text-purple-500 uppercase tracking-wider mb-1">Last Database Login</div>
                <div className="text-sm text-[var(--text-h)]">{formatDate(user.last_login_at)}</div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[var(--border)] flex items-center justify-center space-x-2 text-xs text-gray-500">
              <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <span>Secure Session active.</span>
            </div>
          </div>
        ) : (
          /* Guest / Logged Out View */
          <div className="text-center py-8">
            <h1 className="text-5xl font-black text-[var(--text-h)] tracking-tight mb-4 leading-tight">
              An educational Platform for freestyle rap
            </h1>

            <div className="gradient-card max-w-md mx-auto rounded-2xl p-6 border border-[var(--border)] text-left shadow-md">
              <h3 className="text-lg font-semibold text-[var(--text-h)] mb-3 flex items-center">
                <svg className="w-5 h-5 text-[var(--accent)] mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Get Started
              </h3>
              <p className="text-sm text-gray-500 mb-6 leading-relaxed">
                Click the Google Sign-In button in the top right navbar to log in. Upon your first successful authentication, a user record is generated automatically in the database.
              </p>

              <div className="flex justify-center border-t border-[var(--border)] pt-5">
                <GoogleLogin
                  onSuccess={handleLoginSuccess}
                  onError={handleLoginError}
                  useOneTap
                  theme="filled_black"
                  shape="circle"
                  size="large"
                />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="w-full py-6 text-center text-xs text-gray-400 border-t border-[var(--border)] mt-auto">
        &copy; {new Date().getFullYear()} SPIT. Powered by React, Vite, Hono, and Postgres.
      </footer>
    </div>
  )
}

export default App
