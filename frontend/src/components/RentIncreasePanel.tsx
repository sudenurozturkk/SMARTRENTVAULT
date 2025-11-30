import { useState } from 'react'
import { proposeRentIncrease, acceptRentIncrease, rejectRentIncrease, setCountry, updateCpiRate } from '../sorobanClient'
import { toStroops, formatXLM } from '../config'
import './TurkeyPanels.css'

interface RentIncreasePanelProps {
  publicKey: string
  sign: (xdr: string) => Promise<string>
  isLandlord: boolean
  currentRent: bigint
  maxLegalRent: bigint | null
  cpiRate: number | null
  country: number | null // 0 = TR, 1 = Global
  increaseStatus: number | null // 0=none, 1=pending, 2=accepted, 3=rejected
  pendingIncrease: { amount: bigint; percentage: number } | null
  onSuccess: () => void
  addToast: (message: string, type: 'success' | 'error' | 'loading' | 'info') => string
  updateToast: (id: string, message: string, type: 'success' | 'error' | 'info', txHash?: string) => void
}

const COUNTRY_LABELS: Record<number, { name: string; flag: string; description: string }> = {
  0: { name: 'Türkiye', flag: '🇹🇷', description: 'TÜFE/CPI limits apply (Borçlar Kanunu 344)' },
  1: { name: 'Global', flag: '🌍', description: 'Free market - no rent increase limits' }
}

const EVICTION_REASONS = ['SelfUse', 'Renovation', 'Sale', 'Misuse', 'NonPayment']

export default function RentIncreasePanel({
  publicKey,
  sign,
  isLandlord,
  currentRent,
  maxLegalRent,
  cpiRate,
  country,
  increaseStatus,
  pendingIncrease,
  onSuccess,
  addToast,
  updateToast
}: RentIncreasePanelProps) {
  const [loading, setLoading] = useState<string | null>(null)
  const [newRent, setNewRent] = useState('')
  const [selectedCountry, setSelectedCountry] = useState(country ?? 0)
  const [newCpiRate, setNewCpiRate] = useState(cpiRate ? (cpiRate / 100).toString() : '25')

  const isTurkey = country === 0
  const cpiPercentage = cpiRate ? cpiRate / 100 : 25
  
  // Calculate if proposed increase is legal
  const proposedRentBigInt = newRent ? toStroops(newRent) : BigInt(0)
  const increaseAmount = proposedRentBigInt > currentRent ? proposedRentBigInt - currentRent : BigInt(0)
  const increasePercentage = currentRent > 0 ? Number((increaseAmount * BigInt(10000)) / currentRent) / 100 : 0
  const isLegal = !isTurkey || increasePercentage <= cpiPercentage

  const handleSetCountry = async () => {
    setLoading('country')
    const toastId = addToast('Setting country...', 'loading')
    try {
      const result = await setCountry(publicKey, selectedCountry, sign)
      updateToast(toastId, `Country set to ${COUNTRY_LABELS[selectedCountry].name}`, 'success', result.hash)
      onSuccess()
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleUpdateCpi = async () => {
    setLoading('cpi')
    const toastId = addToast('Updating CPI rate...', 'loading')
    try {
      const rate = Math.round(parseFloat(newCpiRate) * 100)
      const result = await updateCpiRate(publicKey, rate, sign)
      updateToast(toastId, `CPI rate updated to ${newCpiRate}%`, 'success', result.hash)
      onSuccess()
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleProposeIncrease = async () => {
    if (!newRent) return
    setLoading('propose')
    const toastId = addToast('Proposing rent increase...', 'loading')
    try {
      const result = await proposeRentIncrease(publicKey, toStroops(newRent), sign)
      if (isLegal) {
        updateToast(toastId, '✅ Legal rent increase proposed!', 'success', result.hash)
      } else {
        updateToast(toastId, '⚠️ Illegal increase proposed - tenant can reject', 'info', result.hash)
      }
      setNewRent('')
      onSuccess()
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleAcceptIncrease = async () => {
    setLoading('accept')
    const toastId = addToast('Accepting rent increase...', 'loading')
    try {
      const result = await acceptRentIncrease(publicKey, sign)
      updateToast(toastId, '✅ Rent increase accepted!', 'success', result.hash)
      onSuccess()
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleRejectIncrease = async (reason: number) => {
    setLoading('reject')
    const toastId = addToast('Rejecting rent increase...', 'loading')
    try {
      const result = await rejectRentIncrease(publicKey, reason, sign)
      updateToast(toastId, reason === 1 
        ? '🛡️ Illegal increase rejected! (Protected by law)'
        : '❌ Rent increase rejected', 'success', result.hash)
      onSuccess()
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed', 'error')
    } finally {
      setLoading(null)
    }
  }

  // Check if pending increase is legal
  const pendingIsLegal = pendingIncrease && isTurkey 
    ? pendingIncrease.percentage / 100 <= cpiPercentage 
    : true

  return (
    <div className="turkey-panel">
      <div className="panel-header">
        <span className="panel-icon">📈</span>
        <h3>Rent Increase Management</h3>
        {isTurkey && <span className="turkey-badge">🇹🇷 TR Law</span>}
      </div>

      {/* Country Selection (Landlord only) */}
      {isLandlord && (
        <div className="country-section">
          <h4>🌍 Country / Region</h4>
          <div className="country-selector">
            {Object.entries(COUNTRY_LABELS).map(([key, val]) => (
              <button
                key={key}
                className={`country-btn ${selectedCountry === Number(key) ? 'active' : ''}`}
                onClick={() => setSelectedCountry(Number(key))}
              >
                <span className="country-flag">{val.flag}</span>
                <span className="country-name">{val.name}</span>
              </button>
            ))}
          </div>
          {selectedCountry !== country && (
            <button onClick={handleSetCountry} disabled={loading !== null} className="save-btn">
              {loading === 'country' ? 'Saving...' : 'Save Country'}
            </button>
          )}
          <p className="country-desc">{COUNTRY_LABELS[selectedCountry].description}</p>
        </div>
      )}

      {/* CPI Rate (Turkey only, Landlord only) */}
      {isLandlord && isTurkey && (
        <div className="cpi-section">
          <h4>📊 TÜFE / CPI Rate</h4>
          <p className="cpi-info">
            Current legal limit: <strong>{cpiPercentage}%</strong>
            <br />
            <small>Based on 12-month average CPI (TÜİK data)</small>
          </p>
          <div className="cpi-input">
            <input
              type="number"
              value={newCpiRate}
              onChange={(e) => setNewCpiRate(e.target.value)}
              placeholder="25"
              step="0.1"
              min="0"
              max="100"
            />
            <span>%</span>
            <button onClick={handleUpdateCpi} disabled={loading !== null}>
              {loading === 'cpi' ? '...' : 'Update'}
            </button>
          </div>
        </div>
      )}

      {/* Current Rent Info */}
      <div className="rent-info-section">
        <div className="rent-stat">
          <span className="label">Current Rent</span>
          <span className="value">{formatXLM(currentRent)}</span>
        </div>
        {isTurkey && maxLegalRent && (
          <div className="rent-stat legal">
            <span className="label">Max Legal Rent</span>
            <span className="value">{formatXLM(maxLegalRent)}</span>
          </div>
        )}
      </div>

      {/* Pending Increase Alert */}
      {increaseStatus === 1 && pendingIncrease && (
        <div className={`increase-alert ${pendingIsLegal ? 'legal' : 'illegal'}`}>
          <div className="alert-header">
            {pendingIsLegal ? '✅ Legal Increase Pending' : '⚠️ ILLEGAL INCREASE PENDING'}
          </div>
          <div className="alert-body">
            <p>
              Proposed: <strong>{formatXLM(pendingIncrease.amount)}</strong>
              <br />
              Increase: <strong>{(pendingIncrease.percentage / 100).toFixed(2)}%</strong>
              {isTurkey && (
                <>
                  <br />
                  CPI Limit: <strong>{cpiPercentage}%</strong>
                </>
              )}
            </p>
            {!pendingIsLegal && (
              <div className="illegal-warning">
                ⚠️ Bu kira artışı Türk Borçlar Kanunu madde 344'e aykırıdır!
                <br />
                Sınır %{cpiPercentage} iken %{(pendingIncrease.percentage / 100).toFixed(2)} artış yapılamaz.
              </div>
            )}
          </div>
          {!isLandlord && (
            <div className="alert-actions">
              <button 
                onClick={handleAcceptIncrease} 
                disabled={loading !== null}
                className="accept-btn"
              >
                {loading === 'accept' ? '...' : '✅ Accept Increase'}
              </button>
              <button 
                onClick={() => handleRejectIncrease(pendingIsLegal ? 0 : 1)} 
                disabled={loading !== null}
                className={`reject-btn ${!pendingIsLegal ? 'illegal' : ''}`}
              >
                {loading === 'reject' ? '...' : !pendingIsLegal ? '🛡️ Reject - Illegal!' : '❌ Reject'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Propose Increase (Landlord only) */}
      {isLandlord && increaseStatus !== 1 && (
        <div className="propose-section">
          <h4>💰 Propose Rent Increase</h4>
          <div className="propose-input">
            <input
              type="number"
              value={newRent}
              onChange={(e) => setNewRent(e.target.value)}
              placeholder="New monthly rent"
              step="0.01"
            />
            <span>XLM</span>
          </div>
          
          {newRent && (
            <div className={`increase-preview ${isLegal ? 'legal' : 'illegal'}`}>
              <p>
                Increase: <strong>{increasePercentage.toFixed(2)}%</strong>
                {isTurkey && (
                  <>
                    {' '}/ Limit: <strong>{cpiPercentage}%</strong>
                  </>
                )}
              </p>
              {!isLegal && (
                <p className="warning">
                  ⚠️ This exceeds the legal CPI limit! Tenant can reject.
                </p>
              )}
            </div>
          )}
          
          <button 
            onClick={handleProposeIncrease} 
            disabled={loading !== null || !newRent}
            className={`propose-btn ${!isLegal ? 'warning' : ''}`}
          >
            {loading === 'propose' ? 'Proposing...' : '📈 Propose Increase'}
          </button>
        </div>
      )}
    </div>
  )
}

