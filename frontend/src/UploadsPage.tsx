import { useState, useEffect, useRef } from 'react'

interface Song {
  id: string
  title: string
  original_filename: string
  status: 'pending' | 'uploaded' | 'failed'
  file_size: number
  mime_type: string
  created_at: string
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

function getToken(): string {
  return localStorage.getItem('spit_token') || ''
}

function StatusBadge({ status }: { status: Song['status'] }) {
  const styles = {
    pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950/40 dark:text-yellow-300',
    uploaded: 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300',
    failed: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300',
  }
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${styles[status]}`}>
      {status}
    </span>
  )
}

export default function UploadsPage() {
  const [songs, setSongs] = useState<Song[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchSongs()
  }, [])

  async function fetchSongs() {
    setLoading(true)
    try {
      const res = await fetch(`${API_URL}/api/songs`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      if (!res.ok) throw new Error('Failed to load songs')
      setSongs(await res.json())
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(songId: string) {
    setDeletingId(songId)
    try {
      const res = await fetch(`${API_URL}/api/songs/${songId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getToken()}` },
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'Failed to delete song')
      }
      setSongs((prev) => prev.filter((s) => s.id !== songId))
    } catch (e: any) {
      setError(e.message)
    } finally {
      setDeletingId(null)
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    setUploadProgress(0)
    setError(null)

    try {
      const presignRes = await fetch(`${API_URL}/api/songs/presign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          title: file.name.replace(/\.[^/.]+$/, ''),
          filename: file.name,
          file_size: file.size,
          mime_type: file.type,
        }),
      })
      if (!presignRes.ok) {
        const err = await presignRes.json()
        throw new Error(err.detail || 'Failed to get upload URL')
      }
      const { song, presignedUrl } = await presignRes.json()
      setUploadProgress(20)

      const uploadRes = await fetch(presignedUrl, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      })
      if (!uploadRes.ok) throw new Error('Upload to storage failed')
      setUploadProgress(80)

      await fetch(`${API_URL}/api/songs/${song.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ status: 'uploaded' }),
      })
      setUploadProgress(100)

      await fetchSongs()
    } catch (e: any) {
      setError(e.message)
      // Best-effort mark as failed if we have a song id
    } finally {
      setUploading(false)
      setUploadProgress(0)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div className="gradient-card w-full rounded-2xl p-6 sm:p-8">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-[var(--text-h)]">Your Uploads</h2>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          {uploading ? 'Uploading...' : 'Upload Audio'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {uploading && (
        <div className="mb-4 h-1.5 w-full rounded-full bg-[var(--border)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
            style={{ width: `${uploadProgress}%` }}
          />
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-300 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-3 text-red-400 hover:text-red-600">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="spinner" />
        </div>
      ) : songs.length === 0 ? (
        <p className="text-center text-gray-500 py-12 text-sm">
          No uploads yet. Click "Upload Audio" to get started.
        </p>
      ) : (
        <div className="space-y-3">
          {songs.map((song) => (
            <div
              key={song.id}
              className="flex items-center justify-between p-4 rounded-xl border border-[var(--border)] bg-[var(--code-bg)] bg-opacity-30"
            >
              <div className="flex-1 min-w-0 text-left">
                <p className="text-sm font-semibold text-[var(--text-h)] truncate">{song.title}</p>
                <p className="text-xs text-gray-500 truncate mt-0.5">{song.original_filename}</p>
              </div>
              <div className="flex items-center space-x-3 ml-4 flex-shrink-0">
                <StatusBadge status={song.status} />
                <span className="text-xs text-gray-400">
                  {new Date(song.created_at).toLocaleDateString()}
                </span>
                <button
                  onClick={() => handleDelete(song.id)}
                  disabled={deletingId === song.id}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors disabled:opacity-40"
                  title="Delete"
                >
                  {deletingId === song.id ? (
                    <div className="w-4 h-4 spinner" />
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
