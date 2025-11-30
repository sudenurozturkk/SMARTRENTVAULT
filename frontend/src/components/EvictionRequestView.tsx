import { EvictionAnalysis } from '../services/geminiService'
import './EvictionRequestView.css'

export interface EvictionRequest {
  id: string
  reason: string
  reasonLabel: string
  message: string
  hasOtherProperty: boolean
  evictionDate: string
  createdAt: number
  status: 'pending' | 'accepted' | 'rejected' | 'disputed'
  analysis?: EvictionAnalysis
}

interface EvictionRequestViewProps {
  request: EvictionRequest
  userRole: 'tenant' | 'landlord'
  onAccept?: () => void
  onReject?: (reason: string) => void
  onDispute?: () => void
  isLoading?: boolean
}

export default function EvictionRequestView({
  request,
  userRole,
  onAccept,
  onReject,
  onDispute,
  isLoading
}: EvictionRequestViewProps) {
  const analysis = request.analysis
  const isPending = request.status === 'pending'

  return (
    <div className="eviction-request-view">
      <div className="request-header">
        <div className="request-title">
          <h3>⚠️ Eviction Request</h3>
          <span className={`status-badge ${request.status}`}>
            {request.status === 'pending' && '⏳ Pending'}
            {request.status === 'accepted' && '✅ Accepted'}
            {request.status === 'rejected' && '❌ Rejected'}
            {request.status === 'disputed' && '⚖️ Disputed'}
          </span>
        </div>
        <p className="request-date">
          Requested: {new Date(request.createdAt).toLocaleDateString('tr-TR')}
        </p>
      </div>

      <div className="request-content">
        <div className="request-section">
          <h4>Reason</h4>
          <p className="reason-label">{request.reasonLabel}</p>
        </div>

        <div className="request-section">
          <h4>Landlord's Message</h4>
          <p className="request-message">{request.message}</p>
        </div>

        <div className="request-section">
          <h4>Requested Eviction Date</h4>
          <p className="eviction-date">
            {new Date(request.evictionDate).toLocaleDateString('tr-TR', {
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </p>
        </div>

        {analysis && (
          <div className="ai-analysis">
            <div className="analysis-header">
              <h4>🤖 AI Legal Analysis</h4>
              <div className="legality-score">
                <span className={`score-badge ${analysis.riskLevel}`}>
                  {analysis.legalityScore}/100
                </span>
                <span className={`risk-level ${analysis.riskLevel}`}>
                  {analysis.riskLevel === 'low' && '✅ Low Risk'}
                  {analysis.riskLevel === 'medium' && '⚠️ Medium Risk'}
                  {analysis.riskLevel === 'high' && '🔴 High Risk'}
                </span>
              </div>
            </div>

            <div className="analysis-result">
              <div className={`legality-status ${analysis.isLegal ? 'legal' : 'illegal'}`}>
                {analysis.isLegal ? (
                  <>
                    <span className="status-icon">✅</span>
                    <span>Legally Valid Request</span>
                  </>
                ) : (
                  <>
                    <span className="status-icon">❌</span>
                    <span>Potentially Illegal Request</span>
                  </>
                )}
              </div>

              {analysis.legalBasis && (
                <div className="legal-basis">
                  <strong>Legal Basis:</strong> {analysis.legalBasis}
                </div>
              )}

              <div className="rights-section">
                <div className="rights-column">
                  <h5>👤 Your Rights</h5>
                  <ul>
                    {analysis.tenantRights.map((right, idx) => (
                      <li key={idx}>{right}</li>
                    ))}
                  </ul>
                </div>

                <div className="rights-column">
                  <h5>🏠 Landlord's Rights</h5>
                  <ul>
                    {analysis.landlordRights.map((right, idx) => (
                      <li key={idx}>{right}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="recommendations">
                <h5>💡 Recommendations</h5>
                <ul>
                  {analysis.recommendations.map((rec, idx) => (
                    <li key={idx}>{rec}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {userRole === 'tenant' && isPending && (
          <div className="tenant-actions">
            <button
              onClick={onAccept}
              disabled={isLoading}
              className="action-btn accept-btn"
            >
              ✅ Accept Request
            </button>
            <button
              onClick={() => {
                const reason = prompt('Please provide a reason for rejection:')
                if (reason) onReject?.(reason)
              }}
              disabled={isLoading}
              className="action-btn reject-btn"
            >
              ❌ Reject Request
            </button>
            <button
              onClick={onDispute}
              disabled={isLoading}
              className="action-btn dispute-btn"
            >
              ⚖️ Dispute Request
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

