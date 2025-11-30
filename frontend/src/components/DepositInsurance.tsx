import './DepositInsurance.css'

interface DepositInsuranceProps {
  depositAmount: bigint
  insured: boolean
  coverage: number // percentage
  provider?: string
  policyNumber?: string
  expiryDate?: string
}

export function DepositInsurance({
  depositAmount,
  insured,
  coverage,
  provider,
  policyNumber,
  expiryDate
}: DepositInsuranceProps) {
  const coverageAmount = Number(depositAmount) * (coverage / 100) / 10_000_000

  return (
    <div className="deposit-insurance">
      <div className="insurance-header">
        <h3>🛡️ Deposit Insurance</h3>
        <span className={`insurance-status ${insured ? 'active' : 'inactive'}`}>
          {insured ? '✓ Protected' : '⚠️ Not Protected'}
        </span>
      </div>

      {insured ? (
        <div className="insurance-details">
          <div className="coverage-card">
            <div className="coverage-amount">
              <span className="coverage-label">Coverage</span>
              <span className="coverage-value">{coverage}%</span>
            </div>
            <div className="coverage-info">
              <span className="coverage-text">
                Up to {coverageAmount.toFixed(2)} XLM protected
              </span>
            </div>
          </div>

          {provider && (
            <div className="insurance-info-item">
              <span className="info-label">Provider</span>
              <span className="info-value">{provider}</span>
            </div>
          )}

          {policyNumber && (
            <div className="insurance-info-item">
              <span className="info-label">Policy Number</span>
              <span className="info-value mono">{policyNumber}</span>
            </div>
          )}

          {expiryDate && (
            <div className="insurance-info-item">
              <span className="info-label">Expiry Date</span>
              <span className="info-value">{new Date(expiryDate).toLocaleDateString()}</span>
            </div>
          )}

          <div className="insurance-benefits">
            <h4>Benefits</h4>
            <ul>
              <li>✓ Deposit protected against landlord default</li>
              <li>✓ Automatic claim processing</li>
              <li>✓ On-chain verification</li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="insurance-empty">
          <div className="empty-icon">🛡️</div>
          <h4>No Insurance Coverage</h4>
          <p>Your deposit is not currently protected by insurance.</p>
          <div className="insurance-cta">
            <button className="get-insurance-btn">
              Get Insurance Coverage
            </button>
            <span className="cta-hint">Protect your deposit with on-chain insurance</span>
          </div>
        </div>
      )}
    </div>
  )
}

export default DepositInsurance

