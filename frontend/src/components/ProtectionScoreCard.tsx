import './TurkeyPanels.css'

interface ProtectionScoreCardProps {
  tenantScore: number
  landlordScore: number
  onTimePayments: number
  latePayments: number
  disputeCount: number
  legalIncreases: number
  illegalIncreases: number
  isLandlord: boolean
}

export default function ProtectionScoreCard({
  tenantScore,
  landlordScore,
  onTimePayments,
  latePayments,
  disputeCount,
  legalIncreases,
  illegalIncreases,
  isLandlord
}: ProtectionScoreCardProps) {
  const myScore = isLandlord ? landlordScore : tenantScore
  const otherScore = isLandlord ? tenantScore : landlordScore
  
  const getScoreColor = (score: number) => {
    if (score >= 100) return '#10b981'
    if (score >= 70) return '#f59e0b'
    return '#ef4444'
  }
  
  const getScoreLabel = (score: number) => {
    if (score >= 120) return 'Excellent'
    if (score >= 100) return 'Good'
    if (score >= 70) return 'Fair'
    return 'At Risk'
  }

  const getScoreEmoji = (score: number) => {
    if (score >= 120) return '🏆'
    if (score >= 100) return '✅'
    if (score >= 70) return '⚠️'
    return '🔴'
  }

  return (
    <div className="protection-score-card">
      <div className="panel-header">
        <span className="panel-icon">🛡️</span>
        <h3>Protection Scores</h3>
      </div>

      <div className="scores-grid">
        {/* My Score */}
        <div className="score-box my-score">
          <div className="score-label">Your Score</div>
          <div className="score-circle" style={{ borderColor: getScoreColor(myScore) }}>
            <span className="score-value" style={{ color: getScoreColor(myScore) }}>
              {myScore}
            </span>
            <span className="score-emoji">{getScoreEmoji(myScore)}</span>
          </div>
          <div className="score-status" style={{ color: getScoreColor(myScore) }}>
            {getScoreLabel(myScore)}
          </div>
        </div>

        {/* Other Party Score */}
        <div className="score-box other-score">
          <div className="score-label">{isLandlord ? 'Tenant' : 'Landlord'} Score</div>
          <div className="score-circle small" style={{ borderColor: getScoreColor(otherScore) }}>
            <span className="score-value" style={{ color: getScoreColor(otherScore) }}>
              {otherScore}
            </span>
          </div>
          <div className="score-status" style={{ color: getScoreColor(otherScore) }}>
            {getScoreLabel(otherScore)}
          </div>
        </div>
      </div>

      {/* Score Breakdown */}
      <div className="score-breakdown">
        <h4>📊 Score Factors</h4>
        
        <div className="factor-list">
          <div className="factor-item positive">
            <span className="factor-icon">✅</span>
            <span className="factor-label">On-time Payments</span>
            <span className="factor-value">+{onTimePayments * 5} ({onTimePayments}×)</span>
          </div>
          
          <div className="factor-item negative">
            <span className="factor-icon">❌</span>
            <span className="factor-label">Late Payments</span>
            <span className="factor-value">-{latePayments * 5} ({latePayments}×)</span>
          </div>
          
          <div className="factor-item negative">
            <span className="factor-icon">⚖️</span>
            <span className="factor-label">Disputes</span>
            <span className="factor-value">-{disputeCount * 10} ({disputeCount}×)</span>
          </div>
          
          {isLandlord ? (
            <>
              <div className="factor-item positive">
                <span className="factor-icon">📈</span>
                <span className="factor-label">Legal Increases</span>
                <span className="factor-value">+{legalIncreases * 5} ({legalIncreases}×)</span>
              </div>
              
              <div className="factor-item negative">
                <span className="factor-icon">⚠️</span>
                <span className="factor-label">Illegal Increase Attempts</span>
                <span className="factor-value">-{illegalIncreases * 30} ({illegalIncreases}×)</span>
              </div>
            </>
          ) : (
            <div className="factor-item positive">
              <span className="factor-icon">🛡️</span>
              <span className="factor-label">Protected from Illegal Increases</span>
              <span className="factor-value">+{illegalIncreases * 10} ({illegalIncreases}×)</span>
            </div>
          )}
        </div>
      </div>

      {/* Risk Indicators */}
      {(illegalIncreases > 0 || disputeCount > 0) && (
        <div className="risk-indicators">
          {illegalIncreases > 0 && (
            <div className="risk-item">
              <span className="risk-icon">⚠️</span>
              <span className="risk-text">
                {illegalIncreases} illegal rent increase attempt{illegalIncreases > 1 ? 's' : ''} recorded
              </span>
            </div>
          )}
          {disputeCount > 0 && (
            <div className="risk-item">
              <span className="risk-icon">⚖️</span>
              <span className="risk-text">
                {disputeCount} dispute{disputeCount > 1 ? 's' : ''} on record
              </span>
            </div>
          )}
        </div>
      )}

      {/* Score Legend */}
      <div className="score-legend">
        <div className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#10b981' }}></span>
          <span>100+ Good Standing</span>
        </div>
        <div className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#f59e0b' }}></span>
          <span>70-99 Fair</span>
        </div>
        <div className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#ef4444' }}></span>
          <span>&lt;70 At Risk</span>
        </div>
      </div>
    </div>
  )
}

