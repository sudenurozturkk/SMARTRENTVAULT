import { useState, useEffect } from 'react'
import { updateInflation, getInflationInfo } from '../sorobanClient'
import { formatXLM } from '../config'
import './InflationPanel.css'

interface Props {
  publicKey: string
  signFn: (xdr: string) => Promise<string>
  isLandlord: boolean
  onToast: (msg: string, type: 'loading' | 'success' | 'error' | 'info', txHash?: string) => void
  onRentUpdated?: () => void
}

const INCREASE_TYPES = ['None', 'Fixed', 'CPI (TÜFE)', 'Custom']
const INCREASE_DESCRIPTIONS = [
  'No automatic rent increase',
  'Fixed percentage increase',
  'Based on Consumer Price Index',
  'Custom rate from oracle'
]

export default function InflationPanel({ publicKey, signFn, isLandlord, onToast, onRentUpdated }: Props) {
  const [loading, setLoading] = useState(false)
  const [inflationRate, setInflationRate] = useState<number>(0)
  const [increaseType, setIncreaseType] = useState<number>(0)
  const [originalRent, setOriginalRent] = useState<bigint>(BigInt(0))
  const [currentRent, setCurrentRent] = useState<bigint>(BigInt(0))
  const [showUpdateForm, setShowUpdateForm] = useState(false)
  const [newRate, setNewRate] = useState('')
  const [newSource, setNewSource] = useState('TÜFE - Turkish Statistical Institute')
  const [newType, setNewType] = useState(2)

  useEffect(() => {
    loadInflationInfo()
  }, [publicKey])

  async function loadInflationInfo() {
    try {
      const info = await getInflationInfo(publicKey) as [bigint, number, bigint, bigint] | null
      if (info) {
        setInflationRate(Number(info[0]))
        setIncreaseType(info[1])
        setOriginalRent(BigInt(info[2] || 0))
        setCurrentRent(BigInt(info[3] || 0))
      }
    } catch (e) {
      console.error('Failed to load inflation info:', e)
    }
  }

  async function handleUpdate() {
    if (!newRate) {
      onToast('Please enter inflation rate', 'error')
      return
    }

    const rate = parseInt(newRate)
    if (rate < 0 || rate > 100) {
      onToast('Rate must be between 0-100%', 'error')
      return
    }

    setLoading(true)
    onToast('Updating rent with inflation...', 'loading')

    try {
      const result = await updateInflation(
        publicKey,
        BigInt(rate),
        newSource,
        newType,
        signFn
      )
      onToast('Rent updated with inflation!', 'success', result.hash)
      setShowUpdateForm(false)
      setNewRate('')
      setTimeout(() => {
        loadInflationInfo()
        onRentUpdated?.()
      }, 2000)
    } catch (e: any) {
      onToast(e.message || 'Failed to update inflation', 'error')
    } finally {
      setLoading(false)
    }
  }

  const rentIncrease = currentRent > originalRent ? currentRent - originalRent : BigInt(0)
  const increasePercent = originalRent > 0 
    ? ((Number(currentRent) - Number(originalRent)) / Number(originalRent) * 100).toFixed(1)
    : '0'

  return (
    <div className="inflation-panel">
      <div className="inflation-header">
        <div className="inflation-title">
          <span className="inflation-icon">📈</span>
          <h3>Rent Adjustment</h3>
        </div>
        <span className={`type-badge type-${increaseType}`}>
          {INCREASE_TYPES[increaseType]}
        </span>
      </div>

      <div className="inflation-content">
        <div className="rent-comparison">
          <div className="rent-box original">
            <span className="rent-label">Original Rent</span>
            <span className="rent-value">{formatXLM(originalRent)}</span>
          </div>
          <div className="arrow">→</div>
          <div className="rent-box current">
            <span className="rent-label">Current Rent</span>
            <span className="rent-value">{formatXLM(currentRent)}</span>
          </div>
        </div>

        {rentIncrease > 0 && (
          <div className="increase-info">
            <span className="increase-badge">
              +{increasePercent}% ({formatXLM(rentIncrease)})
            </span>
            <span className="increase-note">
              Based on {inflationRate}% {INCREASE_TYPES[increaseType]} rate
            </span>
          </div>
        )}

        <div className="type-description">
          <span className="desc-icon">ℹ️</span>
          <span>{INCREASE_DESCRIPTIONS[increaseType]}</span>
        </div>

        {isLandlord && (
          <>
            {showUpdateForm ? (
              <div className="update-form">
                <h4>Update Rent with Inflation</h4>
                <div className="form-group">
                  <label>Increase Type</label>
                  <select 
                    value={newType} 
                    onChange={(e) => setNewType(parseInt(e.target.value))}
                  >
                    {INCREASE_TYPES.map((type, i) => (
                      <option key={i} value={i}>{type}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Inflation Rate (%)</label>
                  <input
                    type="number"
                    placeholder="e.g., 15 for 15%"
                    value={newRate}
                    onChange={(e) => setNewRate(e.target.value)}
                    min="0"
                    max="100"
                  />
                </div>
                <div className="form-group">
                  <label>Data Source</label>
                  <input
                    type="text"
                    placeholder="Source (e.g., TÜFE)"
                    value={newSource}
                    onChange={(e) => setNewSource(e.target.value)}
                  />
                </div>
                
                {newRate && originalRent > 0 && (
                  <div className="preview-box">
                    <span className="preview-label">New Rent Preview:</span>
                    <span className="preview-value">
                      {formatXLM(originalRent + (originalRent * BigInt(parseInt(newRate) || 0) / BigInt(100)))}
                    </span>
                  </div>
                )}

                <div className="form-actions">
                  <button onClick={handleUpdate} disabled={loading} className="btn-update">
                    {loading ? 'Updating...' : 'Apply Inflation'}
                  </button>
                  <button onClick={() => setShowUpdateForm(false)} className="btn-cancel">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button onClick={() => setShowUpdateForm(true)} className="btn-adjust">
                📈 Adjust Rent
              </button>
            )}
          </>
        )}

        {!isLandlord && inflationRate > 0 && (
          <div className="tenant-notice">
            <span className="notice-icon">📢</span>
            <span>
              Your rent has been adjusted by {inflationRate}% based on {INCREASE_TYPES[increaseType]}.
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

