import { useState, useEffect } from 'react'
import { 
  enableInsurance, 
  disableInsurance, 
  fileInsuranceClaim,
  getInsuranceInfo 
} from '../sorobanClient'
import { formatXLM, toStroops } from '../config'
import './InsurancePanel.css'

interface Props {
  publicKey: string
  signFn: (xdr: string) => Promise<string>
  isLandlord: boolean
  depositAmount: bigint | null
  onToast: (msg: string, type: 'loading' | 'success' | 'error' | 'info', txHash?: string) => void
}

export default function InsurancePanel({ publicKey, signFn, isLandlord, depositAmount, onToast }: Props) {
  const [loading, setLoading] = useState(false)
  const [insuranceActive, setInsuranceActive] = useState(false)
  const [premium, setPremium] = useState<bigint>(BigInt(0))
  const [coverage, setCoverage] = useState<bigint>(BigInt(0))
  const [claimCount, setClaimCount] = useState(0)
  const [showEnableForm, setShowEnableForm] = useState(false)
  const [showClaimForm, setShowClaimForm] = useState(false)
  const [newInsurance, setNewInsurance] = useState({
    provider: 'StellarGuard Insurance',
    premium: '',
    coverage: ''
  })
  const [newClaim, setNewClaim] = useState({
    amount: '',
    reason: ''
  })

  useEffect(() => {
    loadInsuranceInfo()
  }, [publicKey])

  async function loadInsuranceInfo() {
    try {
      const info = await getInsuranceInfo(publicKey) as [boolean, bigint, bigint, number] | null
      if (info) {
        setInsuranceActive(info[0])
        setPremium(BigInt(info[1] || 0))
        setCoverage(BigInt(info[2] || 0))
        setClaimCount(info[3] || 0)
      }
    } catch (e) {
      console.error('Failed to load insurance info:', e)
    }
  }

  async function handleEnable() {
    if (!newInsurance.premium || !newInsurance.coverage) {
      onToast('Please fill in premium and coverage', 'error')
      return
    }

    setLoading(true)
    onToast('Enabling insurance...', 'loading')

    try {
      const result = await enableInsurance(
        publicKey,
        newInsurance.provider,
        toStroops(newInsurance.premium),
        toStroops(newInsurance.coverage),
        signFn
      )
      onToast('Insurance enabled!', 'success', result.hash)
      setShowEnableForm(false)
      setTimeout(loadInsuranceInfo, 2000)
    } catch (e: any) {
      onToast(e.message || 'Failed to enable insurance', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function handleDisable() {
    setLoading(true)
    onToast('Disabling insurance...', 'loading')

    try {
      const result = await disableInsurance(publicKey, signFn)
      onToast('Insurance disabled', 'success', result.hash)
      setTimeout(loadInsuranceInfo, 2000)
    } catch (e: any) {
      onToast(e.message || 'Failed to disable insurance', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function handleFileClaim() {
    if (!newClaim.amount || !newClaim.reason) {
      onToast('Please fill in claim details', 'error')
      return
    }

    setLoading(true)
    onToast('Filing insurance claim...', 'loading')

    try {
      const result = await fileInsuranceClaim(
        publicKey,
        toStroops(newClaim.amount),
        newClaim.reason,
        signFn
      )
      onToast('Claim filed successfully!', 'success', result.hash)
      setShowClaimForm(false)
      setNewClaim({ amount: '', reason: '' })
      setTimeout(loadInsuranceInfo, 2000)
    } catch (e: any) {
      onToast(e.message || 'Failed to file claim', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="insurance-panel">
      <div className="insurance-header">
        <div className="insurance-title">
          <span className="insurance-icon">🛡️</span>
          <h3>Deposit Insurance</h3>
        </div>
        <span className={`status-indicator ${insuranceActive ? 'active' : 'inactive'}`}>
          {insuranceActive ? '✓ Protected' : '○ Not Insured'}
        </span>
      </div>

      {insuranceActive ? (
        <div className="insurance-details">
          <div className="detail-grid">
            <div className="detail-card">
              <span className="detail-label">Monthly Premium</span>
              <span className="detail-value">{formatXLM(premium)}</span>
            </div>
            <div className="detail-card">
              <span className="detail-label">Coverage Amount</span>
              <span className="detail-value highlight">{formatXLM(coverage)}</span>
            </div>
            <div className="detail-card">
              <span className="detail-label">Claims Filed</span>
              <span className="detail-value">{claimCount}</span>
            </div>
            <div className="detail-card">
              <span className="detail-label">Deposit Protected</span>
              <span className="detail-value">{formatXLM(depositAmount || BigInt(0))}</span>
            </div>
          </div>

          <div className="coverage-info">
            <div className="coverage-bar">
              <div 
                className="coverage-fill"
                style={{ width: `${Math.min(100, Number(coverage) / Number(depositAmount || 1) * 100)}%` }}
              ></div>
            </div>
            <span className="coverage-text">
              Coverage: {((Number(coverage) / Number(depositAmount || 1)) * 100).toFixed(0)}% of deposit
            </span>
          </div>

          {isLandlord && (
            <div className="insurance-actions">
              {showClaimForm ? (
                <div className="claim-form">
                  <h4>File Insurance Claim</h4>
                  <input
                    type="number"
                    placeholder="Claim amount (XLM)"
                    value={newClaim.amount}
                    onChange={(e) => setNewClaim({ ...newClaim, amount: e.target.value })}
                  />
                  <textarea
                    placeholder="Reason for claim..."
                    value={newClaim.reason}
                    onChange={(e) => setNewClaim({ ...newClaim, reason: e.target.value })}
                    rows={2}
                  />
                  <div className="form-buttons">
                    <button onClick={handleFileClaim} disabled={loading} className="btn-file-claim">
                      {loading ? 'Filing...' : 'Submit Claim'}
                    </button>
                    <button onClick={() => setShowClaimForm(false)} className="btn-cancel">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <button onClick={() => setShowClaimForm(true)} className="btn-claim">
                    📋 File Claim
                  </button>
                  <button onClick={handleDisable} disabled={loading} className="btn-disable">
                    Cancel Insurance
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="insurance-inactive">
          <div className="protection-info">
            <h4>🔒 Protect Your Deposit</h4>
            <p>Insurance covers damage claims and protects both parties in case of disputes.</p>
            <ul className="benefits-list">
              <li>✓ Damage protection up to coverage limit</li>
              <li>✓ Dispute resolution support</li>
              <li>✓ Peace of mind for both parties</li>
            </ul>
          </div>

          {isLandlord && (
            <>
              {showEnableForm ? (
                <div className="enable-form">
                  <h4>Enable Insurance</h4>
                  <input
                    type="text"
                    placeholder="Insurance Provider"
                    value={newInsurance.provider}
                    onChange={(e) => setNewInsurance({ ...newInsurance, provider: e.target.value })}
                  />
                  <div className="form-row">
                    <input
                      type="number"
                      placeholder="Monthly Premium (XLM)"
                      value={newInsurance.premium}
                      onChange={(e) => setNewInsurance({ ...newInsurance, premium: e.target.value })}
                    />
                    <input
                      type="number"
                      placeholder="Coverage Amount (XLM)"
                      value={newInsurance.coverage}
                      onChange={(e) => setNewInsurance({ ...newInsurance, coverage: e.target.value })}
                    />
                  </div>
                  <div className="form-buttons">
                    <button onClick={handleEnable} disabled={loading} className="btn-enable">
                      {loading ? 'Enabling...' : 'Enable Insurance'}
                    </button>
                    <button onClick={() => setShowEnableForm(false)} className="btn-cancel">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setShowEnableForm(true)} className="btn-get-insurance">
                  🛡️ Get Insurance
                </button>
              )}
            </>
          )}

          {!isLandlord && (
            <div className="tenant-note">
              <span className="note-icon">ℹ️</span>
              <span>Ask your landlord to enable deposit insurance for added protection.</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

