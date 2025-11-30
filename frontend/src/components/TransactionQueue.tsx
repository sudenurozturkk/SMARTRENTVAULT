import { QueuedTransaction } from '../hooks/useTransactionQueue'
import './TransactionQueue.css'

interface TransactionQueueProps {
  queue: QueuedTransaction[]
  onClear?: () => void
  onRemove?: (id: string) => void
}

const STATUS_CONFIG = {
  pending: { icon: '⏳', color: '#f59e0b', label: 'Pending' },
  processing: { icon: '⚡', color: '#3b82f6', label: 'Processing' },
  success: { icon: '✅', color: '#10b981', label: 'Success' },
  failed: { icon: '❌', color: '#ef4444', label: 'Failed' }
}

export function TransactionQueue({ queue, onClear, onRemove }: TransactionQueueProps) {
  if (queue.length === 0) return null

  const hasCompleted = queue.some(tx => tx.status === 'success' || tx.status === 'failed')

  return (
    <div className="tx-queue">
      <div className="tx-queue-header">
        <h4>🔄 Transaction Queue</h4>
        {hasCompleted && onClear && (
          <button className="clear-btn" onClick={onClear}>
            Clear Completed
          </button>
        )}
      </div>

      <div className="tx-queue-list">
        {queue.map(tx => {
          const config = STATUS_CONFIG[tx.status]
          return (
            <div key={tx.id} className={`tx-queue-item ${tx.status}`}>
              <span className="tx-queue-icon">{config.icon}</span>
              <div className="tx-queue-info">
                <span className="tx-queue-name">{tx.name}</span>
                {tx.error && (
                  <span className="tx-queue-error">{tx.error}</span>
                )}
              </div>
              <span 
                className="tx-queue-status"
                style={{ color: config.color }}
              >
                {config.label}
              </span>
              {(tx.status === 'success' || tx.status === 'failed') && onRemove && (
                <button 
                  className="tx-queue-remove"
                  onClick={() => onRemove(tx.id)}
                  title="Remove"
                >
                  ×
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default TransactionQueue

