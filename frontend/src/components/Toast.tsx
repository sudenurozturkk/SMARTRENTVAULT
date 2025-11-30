import { useEffect, useState } from 'react'
import './Toast.css'

export type ToastType = 'success' | 'error' | 'loading' | 'info'

interface ToastProps {
  message: string
  type: ToastType
  txHash?: string
  onClose: () => void
  duration?: number
}

const ICONS = {
  success: '✅',
  error: '❌',
  loading: '⏳',
  info: 'ℹ️'
}

export default function Toast({ message, type, txHash, onClose, duration = 5000 }: ToastProps) {
  const [isVisible, setIsVisible] = useState(true)
  const [progress, setProgress] = useState(100)

  useEffect(() => {
    if (type === 'loading') return // Don't auto-close loading toasts

    const startTime = Date.now()
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime
      const remaining = Math.max(0, 100 - (elapsed / duration) * 100)
      setProgress(remaining)
      
      if (remaining <= 0) {
        clearInterval(interval)
        handleClose()
      }
    }, 50)

    return () => clearInterval(interval)
  }, [duration, type])

  const handleClose = () => {
    setIsVisible(false)
    setTimeout(onClose, 300) // Wait for animation
  }

  return (
    <div className={`toast ${type} ${isVisible ? 'visible' : 'hidden'}`}>
      <div className="toast-icon">
        {type === 'loading' ? (
          <div className="loading-spinner"></div>
        ) : (
          ICONS[type]
        )}
      </div>
      
      <div className="toast-content">
        <span className="toast-message">{message}</span>
        {txHash && (
          <a 
            href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="toast-link"
          >
            View transaction →
          </a>
        )}
      </div>
      
      {type !== 'loading' && (
        <button className="toast-close" onClick={handleClose}>×</button>
      )}
      
      {type !== 'loading' && (
        <div className="toast-progress">
          <div className="toast-progress-bar" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  )
}

// Toast Container for managing multiple toasts
interface ToastItem {
  id: string
  message: string
  type: ToastType
  txHash?: string
}

interface ToastContainerProps {
  toasts: ToastItem[]
  removeToast: (id: string) => void
}

export function ToastContainer({ toasts, removeToast }: ToastContainerProps) {
  return (
    <div className="toast-container">
      {toasts.map(toast => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          txHash={toast.txHash}
          onClose={() => removeToast(toast.id)}
        />
      ))}
    </div>
  )
}

// Helper to clean error messages
function cleanErrorMessage(msg: string): string {
  // Hide technical Soroban errors from users
  if (msg.includes('Bad union switch') || msg.includes('scVal')) {
    return 'Transaction completed. Refreshing data...'
  }
  if (msg.includes('HostError')) {
    const match = msg.match(/Error\(Contract, #(\d+)\)/)
    if (match) {
      const errorCodes: Record<string, string> = {
        '1': 'Contract already initialized',
        '2': 'Contract not initialized',
        '3': 'Unauthorized action',
        '4': 'Deposit already paid',
        '5': 'Deposit not paid yet',
        '6': 'Insufficient amount',
        '7': 'Invalid amount',
        '8': 'Lease not active',
        '9': 'Lease already ended',
        '14': 'Rent already paid for this month',
        '15': 'Rent not paid for this month',
        '16': 'Rent already approved',
        '17': 'Deposit sum mismatch',
        '19': 'Rent amount mismatch'
      }
      return errorCodes[match[1]] || `Contract error #${match[1]}`
    }
  }
  return msg
}

// Custom hook for toast management
export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const addToast = (message: string, type: ToastType, txHash?: string) => {
    const id = Math.random().toString(36).substring(7)
    const cleanMsg = type === 'error' ? cleanErrorMessage(message) : message
    const effectiveType: ToastType =
      type === 'error' && cleanMsg.startsWith('Transaction completed.') ? 'info' : type
    setToasts(prev => [...prev, { id, message: cleanMsg, type: effectiveType, txHash }])
    return id
  }

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }

  const updateToast = (id: string, message: string, type: ToastType, txHash?: string) => {
    const cleanMsg = type === 'error' ? cleanErrorMessage(message) : message
    const effectiveType: ToastType =
      type === 'error' && cleanMsg.startsWith('Transaction completed.') ? 'info' : type
    setToasts(prev => prev.map(t => 
      t.id === id ? { ...t, message: cleanMsg, type: effectiveType, txHash } : t
    ))
  }

  return { toasts, addToast, removeToast, updateToast }
}

