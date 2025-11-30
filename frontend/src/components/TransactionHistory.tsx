import { useState, useEffect } from 'react'
import { getRentStatusForMonth } from '../sorobanClient'
import { formatXLM, CONFIG } from '../config'
import { exportToCSV, copyToClipboard } from '../utils/export'
import './TransactionHistory.css'

interface TransactionHistoryProps {
  publicKey: string
  currentMonth: number
  monthlyRent: bigint
  depositAmount: bigint
  depositLocked: boolean
  isActive: boolean
  refreshKey?: number
}

interface PaymentRecord {
  month: number
  type: 'deposit' | 'rent' | 'approval' | 'settle'
  status: 'pending' | 'paid' | 'approved'
  amount: bigint
  date?: string
}

const STATUS_COLORS = {
  pending: '#f59e0b',
  paid: '#3b82f6',
  approved: '#10b981'
}

export default function TransactionHistory({
  publicKey,
  currentMonth,
  monthlyRent,
  depositAmount,
  depositLocked,
  isActive,
  refreshKey
}: TransactionHistoryProps) {
  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [showExportMenu, setShowExportMenu] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    async function fetchPayments() {
      setLoading(true)
      const records: PaymentRecord[] = []

      // Add deposit if locked
      if (depositLocked) {
        records.push({
          month: 0,
          type: 'deposit',
          status: 'paid',
          amount: depositAmount
        })
      }

      // Fetch rent status for each month with retry
      for (let m = 1; m <= currentMonth; m++) {
        let statusStr: 'pending' | 'paid' | 'approved' = 'pending'
        let retries = 2
        
        while (retries > 0) {
          try {
            const status = await getRentStatusForMonth(publicKey, m)
            
            if (status === 'Approved' || status === 2) {
              statusStr = 'approved'
              break
            } else if (status === 'Paid' || status === 1) {
              statusStr = 'paid'
              break
            }
            
            // If status is still pending and we have retries, wait a bit and retry
            if (retries > 1 && statusStr === 'pending') {
              await new Promise(resolve => setTimeout(resolve, 1000))
            }
            retries--
          } catch (e) {
            console.error(`Error fetching status for month ${m}:`, e)
            retries--
            if (retries > 0) {
              await new Promise(resolve => setTimeout(resolve, 1000))
            }
          }
        }

        records.push({
          month: m,
          type: 'rent',
          status: statusStr,
          amount: monthlyRent
        })
      }

      setPayments(records.reverse()) // Most recent first
      setLoading(false)
    }

    if (publicKey) {
      fetchPayments()
    }
  }, [publicKey, currentMonth, depositLocked, depositAmount, monthlyRent, refreshKey])

  const handleExportCSV = () => {
    const exportData = payments.map(p => ({
      Month: p.month === 0 ? 'Deposit' : `Month ${p.month}`,
      Type: p.type.charAt(0).toUpperCase() + p.type.slice(1),
      Status: p.status.toUpperCase(),
      Amount: formatXLM(p.amount),
      Date: new Date().toLocaleDateString()
    }))
    exportToCSV(exportData, { filename: `rent-history-${Date.now()}` })
    setShowExportMenu(false)
  }

  const handleCopyData = async () => {
    const text = payments.map(p => 
      `${p.month === 0 ? 'Deposit' : `Month ${p.month}`}: ${formatXLM(p.amount)} - ${p.status.toUpperCase()}`
    ).join('\n')
    
    const success = await copyToClipboard(text)
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
    setShowExportMenu(false)
  }

  if (loading) {
    return (
      <div className="tx-history loading">
        <div className="spinner"></div>
        <span>Loading history...</span>
      </div>
    )
  }

  return (
    <div className="tx-history">
      <div className="tx-header">
        <h3>📜 Payment History</h3>
        <div className="tx-header-actions">
          <span className="tx-count">{payments.length} transactions</span>
          
          {payments.length > 0 && (
            <div className="export-dropdown">
              <button 
                className="export-btn"
                onClick={() => setShowExportMenu(!showExportMenu)}
                title="Export data"
              >
                📥 Export
              </button>
              
              {showExportMenu && (
                <div className="export-menu">
                  <button onClick={handleExportCSV}>
                    📄 Export CSV
                  </button>
                  <button onClick={handleCopyData}>
                    {copied ? '✅ Copied!' : '📋 Copy to Clipboard'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {payments.length === 0 ? (
        <div className="tx-empty">
          <span className="empty-icon">📭</span>
          <p>No transactions yet</p>
          <span className="empty-hint">Payments will appear here once made</span>
        </div>
      ) : (
        <div className="tx-list">
          {payments.map((payment, index) => (
            <div key={index} className={`tx-item ${payment.status}`}>
              <div className="tx-icon">
                {payment.type === 'deposit' ? '💰' : 
                 payment.type === 'rent' ? '🏠' : 
                 payment.type === 'approval' ? '✅' : '🤝'}
              </div>
              
              <div className="tx-details">
                <span className="tx-title">
                  {payment.type === 'deposit' ? 'Security Deposit' :
                   payment.type === 'rent' ? `Month ${payment.month} Rent` :
                   payment.type === 'approval' ? `Month ${payment.month} Approved` :
                   'Deposit Settlement'}
                </span>
                <span className="tx-meta">
                  {payment.type === 'rent' && payment.status === 'approved' && '✓ Approved by landlord'}
                  {payment.type === 'rent' && payment.status === 'paid' && '⏳ Awaiting approval'}
                  {payment.type === 'deposit' && '🔒 Locked in escrow'}
                </span>
              </div>
              
              <div className="tx-amount-section">
                <span className="tx-amount">{formatXLM(payment.amount)}</span>
                <span 
                  className="tx-status"
                  style={{ backgroundColor: STATUS_COLORS[payment.status] }}
                >
                  {payment.status.toUpperCase()}
                </span>
              </div>
              
              <a 
                href={`https://stellar.expert/explorer/testnet/contract/${CONFIG.CONTRACT_ID}`}
                target="_blank"
                rel="noopener noreferrer"
                className="tx-link"
                title="View on Explorer"
              >
                🔗
              </a>
            </div>
          ))}
        </div>
      )}

      {/* Summary */}
      {payments.length > 0 && (
        <div className="tx-summary">
          <div className="summary-item">
            <span className="summary-label">Total Rent Paid</span>
            <span className="summary-value">
              {formatXLM(payments
                .filter(p => p.type === 'rent')
                .reduce((sum, p) => sum + p.amount, BigInt(0))
              )}
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Approved</span>
            <span className="summary-value approved">
              {payments.filter(p => p.status === 'approved').length} / {payments.filter(p => p.type === 'rent').length}
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Deposit</span>
            <span className="summary-value">
              {depositLocked ? '🔒 Locked' : '🔓 Not paid'}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
