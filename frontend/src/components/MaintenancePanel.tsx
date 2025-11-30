import { useState, useEffect } from 'react'
import { 
  reportMaintenance, 
  approveMaintenance, 
  resolveMaintenance,
  rejectMaintenance,
  getMaintenanceIds, 
  getMaintenance 
} from '../sorobanClient'
import { formatXLM, toStroops } from '../config'
import './MaintenancePanel.css'

interface MaintenanceRequest {
  id: number
  creator: string
  ipfs_hash: string
  description: string
  estimated_cost: bigint
  status: number // 0=Pending, 1=Approved, 2=Resolved, 3=Rejected
  discount_applied: boolean
}

interface Props {
  publicKey: string
  signFn: (xdr: string) => Promise<string>
  isLandlord: boolean
  onToast: (msg: string, type: 'loading' | 'success' | 'error' | 'info', txHash?: string) => void
}

const STATUS_LABELS = ['Pending', 'Approved', 'Resolved', 'Rejected']
const STATUS_COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#ef4444']
const STATUS_ICONS = ['⏳', '✅', '🎉', '❌']

export default function MaintenancePanel({ publicKey, signFn, isLandlord, onToast }: Props) {
  const [requests, setRequests] = useState<MaintenanceRequest[]>([])
  const [loading, setLoading] = useState(false)
  const [showReportForm, setShowReportForm] = useState(false)
  const [newRequest, setNewRequest] = useState({
    description: '',
    ipfsHash: '',
    estimatedCost: ''
  })

  useEffect(() => {
    loadRequests()
  }, [publicKey])

  async function loadRequests() {
    try {
      const ids = await getMaintenanceIds(publicKey) as number[] | null
      if (ids && ids.length > 0) {
        const requestPromises = ids.map(id => getMaintenance(publicKey, id))
        const requestData = await Promise.all(requestPromises)
        setRequests(requestData.filter(r => r !== null) as MaintenanceRequest[])
      } else {
        setRequests([])
      }
    } catch (e) {
      console.error('Failed to load maintenance requests:', e)
    }
  }

  async function handleReport() {
    if (!newRequest.description) {
      onToast('Please describe the issue', 'error')
      return
    }

    setLoading(true)
    onToast('Reporting maintenance issue...', 'loading')

    try {
      const cost = newRequest.estimatedCost ? toStroops(newRequest.estimatedCost) : BigInt(0)
      const result = await reportMaintenance(
        publicKey,
        newRequest.ipfsHash || 'none',
        newRequest.description,
        cost,
        signFn
      )
      onToast('Issue reported successfully!', 'success', result.hash)
      setShowReportForm(false)
      setNewRequest({ description: '', ipfsHash: '', estimatedCost: '' })
      setTimeout(loadRequests, 2000)
    } catch (e: any) {
      onToast(e.message || 'Failed to report issue', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function handleApprove(id: number, applyDiscount: boolean) {
    setLoading(true)
    onToast('Approving maintenance...', 'loading')

    try {
      const result = await approveMaintenance(publicKey, id, applyDiscount, signFn)
      onToast(applyDiscount ? 'Approved with rent discount!' : 'Approved!', 'success', result.hash)
      setTimeout(loadRequests, 2000)
    } catch (e: any) {
      onToast(e.message || 'Failed to approve', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function handleResolve(id: number) {
    setLoading(true)
    onToast('Resolving maintenance...', 'loading')

    try {
      const result = await resolveMaintenance(publicKey, id, signFn)
      onToast('Issue resolved!', 'success', result.hash)
      setTimeout(loadRequests, 2000)
    } catch (e: any) {
      onToast(e.message || 'Failed to resolve', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function handleReject(id: number) {
    setLoading(true)
    onToast('Rejecting request...', 'loading')

    try {
      const result = await rejectMaintenance(publicKey, id, signFn)
      onToast('Request rejected', 'success', result.hash)
      setTimeout(loadRequests, 2000)
    } catch (e: any) {
      onToast(e.message || 'Failed to reject', 'error')
    } finally {
      setLoading(false)
    }
  }

  const pendingCount = requests.filter(r => r.status === 0).length
  const resolvedCount = requests.filter(r => r.status === 2).length

  return (
    <div className="maintenance-panel">
      <div className="maintenance-header">
        <div className="maintenance-title">
          <span className="maintenance-icon">🔧</span>
          <h3>Maintenance Requests</h3>
        </div>
        <div className="maintenance-stats">
          {pendingCount > 0 && (
            <span className="stat-badge pending">{pendingCount} pending</span>
          )}
          <span className="stat-badge resolved">{resolvedCount} resolved</span>
        </div>
      </div>

      {requests.length > 0 ? (
        <div className="request-list">
          {requests.map(req => (
            <div key={req.id} className={`request-card status-${req.status}`}>
              <div className="request-header">
                <span className="request-id">#{req.id}</span>
                <span 
                  className="status-badge"
                  style={{ backgroundColor: STATUS_COLORS[req.status] }}
                >
                  {STATUS_ICONS[req.status]} {STATUS_LABELS[req.status]}
                </span>
              </div>
              
              <p className="request-description">{req.description}</p>
              
              <div className="request-details">
                {req.estimated_cost > 0 && (
                  <span className="cost-badge">
                    💰 Est. Cost: {formatXLM(req.estimated_cost)}
                  </span>
                )}
                {req.discount_applied && (
                  <span className="discount-badge">🏷️ Discount Applied</span>
                )}
                {req.ipfs_hash && req.ipfs_hash !== 'none' && (
                  <a 
                    href={`https://ipfs.io/ipfs/${req.ipfs_hash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="evidence-link"
                  >
                    📷 View Evidence
                  </a>
                )}
              </div>

              {isLandlord && req.status === 0 && (
                <div className="request-actions">
                  <button 
                    onClick={() => handleApprove(req.id, true)}
                    disabled={loading}
                    className="btn-approve-discount"
                  >
                    ✅ Approve + Discount
                  </button>
                  <button 
                    onClick={() => handleApprove(req.id, false)}
                    disabled={loading}
                    className="btn-approve"
                  >
                    ✅ Approve
                  </button>
                  <button 
                    onClick={() => handleReject(req.id)}
                    disabled={loading}
                    className="btn-reject"
                  >
                    ❌ Reject
                  </button>
                </div>
              )}

              {isLandlord && req.status === 1 && (
                <div className="request-actions">
                  <button 
                    onClick={() => handleResolve(req.id)}
                    disabled={loading}
                    className="btn-resolve"
                  >
                    🎉 Mark as Resolved
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <span className="empty-icon">🔧</span>
          <p>No maintenance requests</p>
        </div>
      )}

      {!isLandlord && (
        <>
          {showReportForm ? (
            <div className="report-form">
              <h4>Report an Issue</h4>
              <textarea
                placeholder="Describe the issue in detail..."
                value={newRequest.description}
                onChange={(e) => setNewRequest({ ...newRequest, description: e.target.value })}
                rows={3}
              />
              <div className="form-row">
                <input
                  type="text"
                  placeholder="IPFS hash for photos (optional)"
                  value={newRequest.ipfsHash}
                  onChange={(e) => setNewRequest({ ...newRequest, ipfsHash: e.target.value })}
                />
                <input
                  type="number"
                  placeholder="Estimated cost (XLM)"
                  value={newRequest.estimatedCost}
                  onChange={(e) => setNewRequest({ ...newRequest, estimatedCost: e.target.value })}
                />
              </div>
              <div className="form-actions">
                <button onClick={handleReport} disabled={loading} className="btn-submit">
                  {loading ? 'Submitting...' : 'Submit Report'}
                </button>
                <button onClick={() => setShowReportForm(false)} className="btn-cancel">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setShowReportForm(true)} className="btn-report">
              🔧 Report an Issue
            </button>
          )}
        </>
      )}
    </div>
  )
}

