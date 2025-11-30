import { useState } from 'react'
import './EvictionRequestForm.css'

export type EvictionReason = 'SelfUse' | 'Renov' | 'Sale' | 'Misuse' | 'NonPay'

export interface EvictionRequestData {
  reason: EvictionReason
  message: string
  hasOtherProperty: boolean
  evictionDate: string
}

interface EvictionRequestFormProps {
  onSubmit: (data: EvictionRequestData) => Promise<void>
  isLoading?: boolean
}

const REASON_CONFIG: Record<EvictionReason, { label: string; icon: string; description: string }> = {
  SelfUse: { label: 'Self Use', icon: '🏠', description: 'Landlord wants to use the property themselves' },
  Renov: { label: 'Renovation', icon: '🔨', description: 'Property needs major renovation' },
  Sale: { label: 'Sale', icon: '💰', description: 'Property will be sold' },
  Misuse: { label: 'Misuse', icon: '⚠️', description: 'Tenant is misusing the property' },
  NonPay: { label: 'Non-Payment', icon: '❌', description: 'Tenant has not paid rent' }
}

export default function EvictionRequestForm({ onSubmit, isLoading }: EvictionRequestFormProps) {
  const [reason, setReason] = useState<EvictionReason | null>(null)
  const [message, setMessage] = useState('')
  const [hasOtherProperty, setHasOtherProperty] = useState(false)
  const [evictionDate, setEvictionDate] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!reason || !message.trim() || !evictionDate) {
      alert('Please fill in all required fields')
      return
    }

    setIsAnalyzing(true)
    try {
      await onSubmit({
        reason,
        message,
        hasOtherProperty,
        evictionDate
      })
      // Reset form
      setReason(null)
      setMessage('')
      setHasOtherProperty(false)
      setEvictionDate('')
    } catch (error) {
      console.error('Error submitting eviction request:', error)
    } finally {
      setIsAnalyzing(false)
    }
  }

  const minDate = new Date().toISOString().split('T')[0]

  return (
    <form className="eviction-request-form" onSubmit={handleSubmit}>
      <div className="form-header">
        <h3>📤 Submit Eviction Request</h3>
        <p className="form-subtitle">
          All eviction requests are permanently recorded on blockchain and can be used as legal evidence.
        </p>
      </div>

      <div className="form-section">
        <label className="form-label">Reason for Eviction *</label>
        <div className="reason-buttons">
          {Object.entries(REASON_CONFIG).map(([key, config]) => (
            <button
              key={key}
              type="button"
              className={`reason-btn ${reason === key ? 'selected' : ''}`}
              onClick={() => setReason(key as EvictionReason)}
            >
              <span className="reason-icon">{config.icon}</span>
              <div className="reason-info">
                <span className="reason-label">{config.label}</span>
                <span className="reason-desc">{config.description}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="form-section">
        <label className="form-label">Detailed Message *</label>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Explain the reason for eviction in detail. This will be analyzed by AI for legal compliance..."
          rows={5}
          required
          className="form-textarea"
        />
      </div>

      <div className="form-section">
        <label className="form-checkbox">
          <input
            type="checkbox"
            checked={hasOtherProperty}
            onChange={(e) => setHasOtherProperty(e.target.checked)}
          />
          <span>I have another property to live in</span>
        </label>
        <p className="form-hint">
          If you don't have another property, you have the right to evict for self-use under Turkish law.
        </p>
      </div>

      <div className="form-section">
        <label className="form-label">Requested Eviction Date *</label>
        <input
          type="date"
          value={evictionDate}
          onChange={(e) => setEvictionDate(e.target.value)}
          min={minDate}
          required
          className="form-input"
        />
        <p className="form-hint">
          Minimum 2 months notice required under Turkish law.
        </p>
      </div>

      <button
        type="submit"
        disabled={isLoading || isAnalyzing || !reason || !message.trim() || !evictionDate}
        className="submit-btn"
      >
        {isAnalyzing ? (
          <>
            <span className="btn-spinner"></span>
            Analyzing with AI...
          </>
        ) : isLoading ? (
          <>
            <span className="btn-spinner"></span>
            Submitting...
          </>
        ) : (
          <>
            🤖 Submit with AI Analysis
          </>
        )}
      </button>
    </form>
  )
}

