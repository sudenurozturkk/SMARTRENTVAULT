import { useState } from 'react'
import { requestEviction, disputeEviction, resolveEviction, cancelEviction } from '../sorobanClient'
import './TurkeyPanels.css'

interface EvictionPanelProps {
  publicKey: string
  sign: (xdr: string) => Promise<string>
  isLandlord: boolean
  evictionRequested: boolean
  evictionReason: number | null
  disputeActive: boolean
  disputeCount: number
  onSuccess: () => void
  addToast: (message: string, type: 'success' | 'error' | 'loading' | 'info') => string
  updateToast: (id: string, message: string, type: 'success' | 'error' | 'info', txHash?: string) => void
}

const EVICTION_REASONS: Record<number, { label: string; icon: string; description: string }> = {
  0: { label: 'Self Use', icon: '🏠', description: 'Landlord needs property for personal use' },
  1: { label: 'Renovation', icon: '🔨', description: 'Major renovation required' },
  2: { label: 'Sale', icon: '💰', description: 'Property is being sold' },
  3: { label: 'Misuse', icon: '⚠️', description: 'Tenant misusing property' },
  4: { label: 'Non-Payment', icon: '❌', description: 'Tenant not paying rent' }
}

export default function EvictionPanel({
  publicKey,
  sign,
  isLandlord,
  evictionRequested,
  evictionReason,
  disputeActive,
  disputeCount,
  onSuccess,
  addToast,
  updateToast
}: EvictionPanelProps) {
  const [loading, setLoading] = useState<string | null>(null)
  const [selectedReason, setSelectedReason] = useState<number>(0)

  const handleRequestEviction = async () => {
    setLoading('request')
    const toastId = addToast('Requesting eviction...', 'loading')
    try {
      const result = await requestEviction(publicKey, selectedReason, sign)
      updateToast(toastId, '📋 Eviction request recorded on-chain', 'success', result.hash)
      onSuccess()
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleDispute = async () => {
    setLoading('dispute')
    const toastId = addToast('Filing dispute...', 'loading')
    try {
      const result = await disputeEviction(publicKey, sign)
      updateToast(toastId, '🛡️ Dispute filed! Eviction is now contested.', 'success', result.hash)
      onSuccess()
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleResolve = async (tenantWins: boolean) => {
    setLoading('resolve')
    const toastId = addToast('Resolving dispute...', 'loading')
    try {
      const result = await resolveEviction(publicKey, tenantWins, sign)
      updateToast(toastId, tenantWins 
        ? '✅ Dispute resolved in tenant\'s favor'
        : '⚠️ Dispute resolved in landlord\'s favor', 'success', result.hash)
      onSuccess()
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleCancel = async () => {
    setLoading('cancel')
    const toastId = addToast('Cancelling eviction...', 'loading')
    try {
      const result = await cancelEviction(publicKey, sign)
      updateToast(toastId, '✅ Eviction request cancelled', 'success', result.hash)
      onSuccess()
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed', 'error')
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="turkey-panel eviction-panel">
      <div className="panel-header">
        <span className="panel-icon">🏛️</span>
        <h3>Eviction Protection</h3>
        {disputeCount > 0 && (
          <span className="dispute-badge">⚠️ {disputeCount} dispute(s)</span>
        )}
      </div>

      {/* Active Eviction Alert */}
      {evictionRequested && (
        <div className={`eviction-alert ${disputeActive ? 'disputed' : 'pending'}`}>
          <div className="alert-icon">
            {disputeActive ? '⚖️' : '⚠️'}
          </div>
          <div className="alert-content">
            <h4>{disputeActive ? 'DISPUTE ACTIVE' : 'EVICTION REQUESTED'}</h4>
            {evictionReason !== null && (
              <p>
                Reason: <strong>{EVICTION_REASONS[evictionReason]?.label}</strong>
                <br />
                <small>{EVICTION_REASONS[evictionReason]?.description}</small>
              </p>
            )}
            {disputeActive && (
              <p className="dispute-notice">
                🔒 Deposit is frozen until dispute is resolved.
                <br />
                All records are immutably stored on blockchain.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Tenant: Dispute Button */}
      {!isLandlord && evictionRequested && !disputeActive && (
        <div className="action-section">
          <p className="info-text">
            You can dispute this eviction request. All evidence will be recorded on-chain.
          </p>
          <button 
            onClick={handleDispute} 
            disabled={loading !== null}
            className="dispute-btn"
          >
            {loading === 'dispute' ? 'Filing...' : '🛡️ Dispute Eviction'}
          </button>
        </div>
      )}

      {/* Landlord: Request Eviction */}
      {isLandlord && !evictionRequested && (
        <div className="request-section">
          <h4>📋 Request Eviction</h4>
          <p className="warning-text">
            ⚠️ All eviction requests are permanently recorded on blockchain.
            <br />
            Tenant can dispute and use this as legal evidence.
          </p>
          
          <div className="reason-selector">
            {Object.entries(EVICTION_REASONS).map(([key, val]) => (
              <button
                key={key}
                className={`reason-btn ${selectedReason === Number(key) ? 'selected' : ''}`}
                onClick={() => setSelectedReason(Number(key))}
              >
                <span className="reason-icon">{val.icon}</span>
                <span className="reason-label">{val.label}</span>
              </button>
            ))}
          </div>
          
          <button 
            onClick={handleRequestEviction} 
            disabled={loading !== null}
            className="eviction-request-btn"
          >
            {loading === 'request' ? 'Submitting...' : '📋 Submit Eviction Request'}
          </button>
        </div>
      )}

      {/* Landlord: Manage Active Eviction */}
      {isLandlord && evictionRequested && (
        <div className="manage-section">
          {disputeActive ? (
            <>
              <h4>⚖️ Resolve Dispute</h4>
              <p className="info-text">
                After offline resolution (court, mediation), record the outcome:
              </p>
              <div className="resolve-buttons">
                <button 
                  onClick={() => handleResolve(true)} 
                  disabled={loading !== null}
                  className="tenant-wins-btn"
                >
                  {loading === 'resolve' ? '...' : '✅ Tenant Wins'}
                </button>
                <button 
                  onClick={() => handleResolve(false)} 
                  disabled={loading !== null}
                  className="landlord-wins-btn"
                >
                  {loading === 'resolve' ? '...' : '⚠️ Landlord Wins'}
                </button>
              </div>
            </>
          ) : (
            <>
              <button 
                onClick={handleCancel} 
                disabled={loading !== null}
                className="cancel-btn"
              >
                {loading === 'cancel' ? 'Cancelling...' : '❌ Cancel Eviction Request'}
              </button>
            </>
          )}
        </div>
      )}

      {/* Info Box */}
      <div className="info-box">
        <h5>🇹🇷 Turkish Law Protection</h5>
        <ul>
          <li>All eviction requests are recorded immutably</li>
          <li>Tenants can dispute unfair evictions</li>
          <li>Records can be used as court evidence</li>
          <li>Deposit remains locked during disputes</li>
        </ul>
      </div>
    </div>
  )
}

