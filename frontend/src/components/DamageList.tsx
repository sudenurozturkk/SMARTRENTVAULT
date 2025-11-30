import { useState } from 'react'
import { DamageItem } from './DamageReport'
import { formatXLM } from '../config'
import './DamageList.css'

interface DamageListProps {
  damages: DamageItem[]
  userRole: 'tenant' | 'landlord'
  onApprove?: (id: string) => void
  onReject?: (id: string, reason: string) => void
  onCounterOffer?: (id: string, amount: number, note: string) => void
  onAcceptCounter?: (id: string) => void
  onRejectCounter?: (id: string) => void
  isLoading?: boolean
}

const STATUS_CONFIG = {
  pending: { label: 'Pending Review', color: '#f59e0b', icon: '⏳' },
  approved: { label: 'Approved', color: '#10b981', icon: '✅' },
  rejected: { label: 'Rejected', color: '#ef4444', icon: '❌' },
  negotiating: { label: 'Counter Offer', color: '#8b5cf6', icon: '💬' },
  resolved: { label: 'Resolved', color: '#06b6d4', icon: '✓' }
}

export function DamageList({
  damages,
  userRole,
  onApprove,
  onReject,
  onCounterOffer,
  onAcceptCounter,
  onRejectCounter,
  isLoading
}: DamageListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [counterAmount, setCounterAmount] = useState('')
  const [counterNote, setCounterNote] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [actionMode, setActionMode] = useState<'counter' | 'reject' | null>(null)

  if (damages.length === 0) {
    return (
      <div className="damage-list-empty">
        <span className="empty-icon">🏠</span>
        <p>No damage reports</p>
        <span className="empty-hint">
          {userRole === 'tenant' 
            ? 'Report any damages to request repairs'
            : 'Tenant damage reports will appear here'}
        </span>
      </div>
    )
  }

  const handleCounterSubmit = (id: string) => {
    if (counterAmount && parseFloat(counterAmount) > 0) {
      onCounterOffer?.(id, parseFloat(counterAmount), counterNote)
      setCounterAmount('')
      setCounterNote('')
      setActionMode(null)
    }
  }

  const handleRejectSubmit = (id: string) => {
    onReject?.(id, rejectReason)
    setRejectReason('')
    setActionMode(null)
  }

  return (
    <div className="damage-list">
      <div className="damage-list-header">
        <h3>🔧 Damage Reports</h3>
        <span className="damage-count">{damages.length} reports</span>
      </div>

      <div className="damage-items">
        {damages.map(damage => {
          const status = STATUS_CONFIG[damage.status]
          const isExpanded = expandedId === damage.id

          return (
            <div key={damage.id} className={`damage-item ${damage.status}`}>
              <div 
                className="damage-item-header"
                onClick={() => setExpandedId(isExpanded ? null : damage.id)}
              >
                <div className="damage-preview">
                  {damage.images[0] && (
                    <img src={damage.images[0]} alt={damage.title} className="damage-thumb" />
                  )}
                </div>
                
                <div className="damage-info">
                  <h4>{damage.title}</h4>
                  <span className="damage-location">📍 {damage.location}</span>
                  <span className="damage-date">
                    {new Date(damage.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <div className="damage-cost-status">
                  <span className="damage-cost">
                    {formatXLM(BigInt(Math.floor(damage.estimatedCost * 10000000)))}
                  </span>
                  <span 
                    className="damage-status"
                    style={{ backgroundColor: status.color }}
                  >
                    {status.icon} {status.label}
                  </span>
                </div>

                <span className="expand-icon">{isExpanded ? '▲' : '▼'}</span>
              </div>

              {isExpanded && (
                <div className="damage-item-details">
                  <div className="damage-description">
                    <h5>Description</h5>
                    <p>{damage.description}</p>
                  </div>

                  <div className="damage-images">
                    <h5>Photos ({damage.images.length})</h5>
                    <div className="image-gallery">
                      {damage.images.map((img, idx) => (
                        <img 
                          key={idx} 
                          src={img} 
                          alt={`Damage ${idx + 1}`}
                          onClick={() => window.open(img, '_blank')}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Counter offer display */}
                  {damage.status === 'negotiating' && damage.counterOffer && (
                    <div className="counter-offer-display">
                      <h5>💬 Counter Offer from Landlord</h5>
                      <div className="counter-details">
                        <span className="counter-amount">
                          {formatXLM(BigInt(Math.floor(damage.counterOffer * 10000000)))}
                        </span>
                        {damage.counterOfferNote && (
                          <p className="counter-note">{damage.counterOfferNote}</p>
                        )}
                      </div>

                      {userRole === 'tenant' && (
                        <div className="counter-actions">
                          <button 
                            className="accept-counter-btn"
                            onClick={() => onAcceptCounter?.(damage.id)}
                            disabled={isLoading}
                          >
                            ✅ Accept Offer
                          </button>
                          <button 
                            className="reject-counter-btn"
                            onClick={() => onRejectCounter?.(damage.id)}
                            disabled={isLoading}
                          >
                            ❌ Reject
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Landlord actions */}
                  {userRole === 'landlord' && damage.status === 'pending' && (
                    <div className="landlord-actions">
                      <h5>Actions</h5>
                      
                      {actionMode === null && (
                        <div className="action-buttons">
                          <button 
                            className="approve-btn"
                            onClick={() => onApprove?.(damage.id)}
                            disabled={isLoading}
                          >
                            ✅ Approve ({formatXLM(BigInt(Math.floor(damage.estimatedCost * 10000000)))})
                          </button>
                          <button 
                            className="counter-btn"
                            onClick={() => setActionMode('counter')}
                          >
                            💬 Counter Offer
                          </button>
                          <button 
                            className="reject-btn"
                            onClick={() => setActionMode('reject')}
                          >
                            ❌ Reject
                          </button>
                        </div>
                      )}

                      {actionMode === 'counter' && (
                        <div className="counter-form">
                          <input
                            type="number"
                            placeholder="Your offer (XLM)"
                            value={counterAmount}
                            onChange={(e) => setCounterAmount(e.target.value)}
                            min="0"
                            step="0.01"
                          />
                          <textarea
                            placeholder="Add a note (optional)"
                            value={counterNote}
                            onChange={(e) => setCounterNote(e.target.value)}
                            rows={2}
                          />
                          <div className="form-actions">
                            <button 
                              onClick={() => handleCounterSubmit(damage.id)}
                              disabled={!counterAmount || isLoading}
                            >
                              Send Offer
                            </button>
                            <button 
                              className="cancel-btn"
                              onClick={() => setActionMode(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {actionMode === 'reject' && (
                        <div className="reject-form">
                          <textarea
                            placeholder="Reason for rejection (optional)"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            rows={2}
                          />
                          <div className="form-actions">
                            <button 
                              className="confirm-reject-btn"
                              onClick={() => handleRejectSubmit(damage.id)}
                              disabled={isLoading}
                            >
                              Confirm Reject
                            </button>
                            <button 
                              className="cancel-btn"
                              onClick={() => setActionMode(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Resolution info */}
                  {damage.resolution && (
                    <div className="resolution-info">
                      <h5>✓ Resolution</h5>
                      <p>
                        Final amount: {formatXLM(BigInt(Math.floor(damage.resolution.finalAmount * 10000000)))}
                        <br />
                        Paid from: {damage.resolution.paidBy === 'deposit' ? 'Security Deposit' : 
                                   damage.resolution.paidBy === 'landlord' ? 'Landlord' : 'Tenant'}
                        <br />
                        Resolved: {new Date(damage.resolution.resolvedAt).toLocaleDateString()}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default DamageList

