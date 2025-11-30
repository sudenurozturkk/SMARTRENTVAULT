import { useState, useEffect } from 'react'
import { getContractData, ContractData } from '../sorobanClient'
import { formatXLM } from '../config'
import './ContractInfo.css'

interface ContractInfoProps {
  publicKey: string
  refreshKey?: number
  userRole?: 'tenant' | 'landlord'
}

const STATUS_LABELS: Record<number, { label: string; color: string; description: string }> = {
  0: { label: 'DRAFT', color: '#f59e0b', description: 'Contract created, waiting for deposit payment' },
  1: { label: 'ACTIVE', color: '#10b981', description: 'Lease is active, monthly rent payments in progress' },
  2: { label: 'ENDED', color: '#6b7280', description: 'Lease has ended, deposit has been settled' },
  3: { label: 'PENDING TRANSFER', color: '#8b5cf6', description: 'Tenant transfer in progress, waiting for new tenant' }
}

const BADGE_LABELS: Record<string, { emoji: string; label: string; color: string }> = {
  'PerfectTenant': { emoji: '🏆', label: 'Perfect Tenant', color: '#ffd700' },
  'ResponsiveLandlord': { emoji: '⚡', label: 'Responsive', color: '#3b82f6' },
  'LongTermTenant': { emoji: '🏠', label: 'Long Term', color: '#10b981' },
  'EarlyPayer': { emoji: '⏰', label: 'Early Payer', color: '#8b5cf6' },
  'TrustedPartner': { emoji: '🤝', label: 'Trusted', color: '#ec4899' }
}

export default function ContractInfo({ publicKey, refreshKey, userRole = 'tenant' }: ContractInfoProps) {
  const [data, setData] = useState<ContractData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (publicKey) {
      setLoading(true)
      getContractData(publicKey)
        .then(setData)
        .finally(() => setLoading(false))
    }
  }, [publicKey, refreshKey])

  if (loading) {
    return (
      <div className="contract-info loading">
        <div className="spinner"></div>
        <span>Loading contract data...</span>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="contract-info error">
        <span>⚠️ Unable to load contract data</span>
      </div>
    )
  }

  const statusInfo = STATUS_LABELS[data.status ?? 0] || STATUS_LABELS[0]
  
  // Dynamic RentScore calculation
  const onTime = data.onTimePayments ?? 0
  const late = data.latePayments ?? 0
  const totalPayments = onTime + late
  const calculatedScore = totalPayments > 0 
    ? Math.round(100 + (onTime * 3) - (late * 5))
    : 100 // Base score
  const displayScore = data.tenantScore ?? calculatedScore
  const scoreColor = displayScore >= 100 ? '#10b981' : 
                     displayScore >= 80 ? '#f59e0b' : '#ef4444'
  const scorePercentage = totalPayments > 0 
    ? Math.round((onTime / totalPayments) * 100) 
    : 100

  // Rent due calculation (assuming monthly payment on 1st)
  const currentMonth = data.currentMonth ?? 0
  const totalMonths = data.totalMonths ?? 12
  const isActive = data.status === 1
  const daysUntilDue = isActive && currentMonth < totalMonths ? getDaysUntilNextRent() : null
  const isOverdue = daysUntilDue !== null && daysUntilDue < 0

  return (
    <div className="contract-info">
      <div className="info-header">
        <h3>📋 Contract Info</h3>
        <button className="refresh-btn" onClick={() => window.location.reload()} title="Refresh data">🔄</button>
      </div>

      {/* Rent Due Banner - Only show to tenant */}
      {userRole === 'tenant' && isActive && daysUntilDue !== null && (
        <div className={`rent-due-banner ${isOverdue ? 'overdue' : daysUntilDue <= 5 ? 'warning' : 'normal'}`}>
          {isOverdue ? (
            <>
              <span className="banner-icon">⚠️</span>
              <span className="banner-text">
                <strong>Rent is overdue!</strong> Late fees may apply. Pay now to avoid penalties.
              </span>
            </>
          ) : daysUntilDue <= 5 ? (
            <>
              <span className="banner-icon">⏰</span>
              <span className="banner-text">
                <strong>Rent due in {daysUntilDue} days!</strong> Pay on time to boost your RentScore.
              </span>
            </>
          ) : (
            <>
              <span className="banner-icon">📅</span>
              <span className="banner-text">
                Next rent payment due in <strong>{daysUntilDue} days</strong>
              </span>
            </>
          )}
        </div>
      )}

      {/* Landlord Info Banner */}
      {userRole === 'landlord' && isActive && (
        <div className="rent-due-banner normal">
          <span className="banner-icon">📊</span>
          <span className="banner-text">
            <strong>Month {currentMonth} of {totalMonths}</strong> — Waiting for tenant's rent payment
          </span>
        </div>
      )}
      
      <div className="info-grid">
        <div className="info-item status" title={statusInfo.description}>
          <span className="label">STATUS <span className="tooltip-icon">ℹ️</span></span>
          <span className="value status-badge" style={{ backgroundColor: statusInfo.color }}>
            {statusInfo.label}
          </span>
        </div>
        
        <div className="info-item">
          <span className="label">MONTH</span>
          <span className="value">{data.currentMonth ?? 0} / {data.totalMonths ?? 12}</span>
        </div>
        
        <div className="info-item">
          <span className="label">MONTHLY RENT</span>
          <span className="value">{formatXLM(data.monthlyRent ?? BigInt(0))}</span>
        </div>
        
        <div className="info-item highlight">
          <span className="label">REQUIRED RENT</span>
          <span className="value accent">{formatXLM(data.requiredRent ?? BigInt(0))}</span>
        </div>
        
        <div className="info-item">
          <span className="label">DEPOSIT</span>
          <span className="value">{formatXLM(data.depositAmount ?? BigInt(0))}</span>
        </div>
        
        <div className="info-item" title={data.depositLocked ? 'Deposit is safely held in the smart contract' : 'Deposit has not been paid yet'}>
          <span className="label">DEPOSIT LOCKED <span className="tooltip-icon">ℹ️</span></span>
          <span className="value">
            {data.depositLocked ? '🔒 Yes' : '🔓 No'}
          </span>
        </div>
        
        <div className="info-item">
          <span className="label">TOTAL PAID</span>
          <span className="value">{formatXLM(data.totalRentPaid ?? BigInt(0))}</span>
        </div>
        
        <div className="info-item">
          <span className="label">LATE FEES</span>
          <span className="value" style={{ color: (data.totalLateFees ?? BigInt(0)) > 0 ? '#ef4444' : 'inherit' }}>
            {formatXLM(data.totalLateFees ?? BigInt(0))}
          </span>
        </div>
      </div>

      {/* RentScore Section - Dynamic */}
      <div className="score-section">
        <div className="score-header">
          <h4>📊 RentScore™</h4>
          <div className="score-value" style={{ color: totalPayments === 0 ? '#64748b' : scoreColor }}>
            {totalPayments === 0 ? '—' : displayScore}
          </div>
        </div>
        {totalPayments === 0 ? (
          <div className="score-empty">
            <p>No payments yet. Your score will be calculated after your first rent payment.</p>
            <span className="score-hint">Base score starts at 100. Pay on time to increase it!</span>
          </div>
        ) : (
          <>
            <div className="score-bar" title={`${scorePercentage}% on-time payment rate`}>
              <div 
                className="score-fill" 
                style={{ 
                  width: `${Math.min(displayScore / 150 * 100, 100)}%`,
                  backgroundColor: scoreColor 
                }}
              />
            </div>
            <div className="score-formula">
              <span className="formula-text">
                Score = 100 + (On-time × 3) - (Late × 5)
              </span>
            </div>
            <div className="score-stats">
              <span className="stat good">✓ On-time: {onTime}</span>
              <span className="stat bad">✗ Late: {late}</span>
              <span className="stat neutral">Rate: {scorePercentage}%</span>
            </div>
            <div className="score-legend">
              <span className="legend-item excellent">🟢 100+ Excellent</span>
              <span className="legend-item good">🟡 80-99 Good</span>
              <span className="legend-item poor">🔴 &lt;80 Needs Work</span>
            </div>
          </>
        )}
      </div>

      {/* Signatures Section */}
      <div className="signatures-section">
        <h4>✍️ Contract Signatures</h4>
        <div className="signature-status">
          <span className={`sig ${data.isLandlordSigned ? 'signed' : ''}`}>
            {data.isLandlordSigned ? '✅' : '⏳'} Landlord
          </span>
          <span className={`sig ${data.isTenantSigned ? 'signed' : ''}`}>
            {data.isTenantSigned ? '✅' : '⏳'} Tenant
          </span>
        </div>
      </div>

      {/* Badges Section */}
      {(data.tenantBadges?.length || data.landlordBadges?.length) ? (
        <div className="badges-section">
          <h4>🏅 Badges</h4>
          <div className="badges-list">
            {data.tenantBadges?.map((badge, i) => {
              const info = BADGE_LABELS[badge] || { emoji: '🎖️', label: badge, color: '#6b7280' }
              return (
                <span key={i} className="badge" style={{ borderColor: info.color }}>
                  {info.emoji} {info.label}
                </span>
              )
            })}
            {data.landlordBadges?.map((badge, i) => {
              const info = BADGE_LABELS[badge] || { emoji: '🎖️', label: badge, color: '#6b7280' }
              return (
                <span key={`l-${i}`} className="badge landlord" style={{ borderColor: info.color }}>
                  {info.emoji} {info.label}
                </span>
              )
            })}
          </div>
        </div>
      ) : null}

      {/* Pending Transfer */}
      {data.pendingNewTenant && (
        <div className="transfer-section">
          <h4>🔄 Pending Transfer</h4>
          <p>New tenant: <code>{data.pendingNewTenant}</code></p>
        </div>
      )}

      <div className="info-addresses">
        <div className="address-item">
          <span className="label">LANDLORD</span>
          <span className="value address">{truncateAddress(data.landlord)}</span>
        </div>
        <div className="address-item">
          <span className="label">TENANT</span>
          <span className="value address">{truncateAddress(data.tenant)}</span>
        </div>
      </div>
    </div>
  )
}

function truncateAddress(addr: string | null): string {
  if (!addr) return 'N/A'
  return `${addr.slice(0, 8)}...${addr.slice(-8)}`
}

function getDaysUntilNextRent(): number {
  const now = new Date()
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const diffTime = nextMonth.getTime() - now.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  // If we're past the 1st, show days until next month's 1st
  // If before or on 1st, show 0 or negative
  if (now.getDate() > 5) {
    return diffDays
  }
  return now.getDate() <= 1 ? 0 : -(now.getDate() - 1)
}
