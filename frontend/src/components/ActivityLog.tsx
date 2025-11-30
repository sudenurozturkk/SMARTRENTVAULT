import { useState } from 'react'
import { formatXLM } from '../config'
import './ActivityLog.css'

export type ActivityType = 
  | 'damage_reported'
  | 'damage_approved'
  | 'damage_rejected'
  | 'counter_offer_sent'
  | 'counter_offer_accepted'
  | 'counter_offer_rejected'
  | 'eviction_requested'
  | 'eviction_accepted'
  | 'eviction_rejected'
  | 'eviction_disputed'
  | 'rent_paid'
  | 'rent_approved'
  | 'deposit_paid'
  | 'contract_signed'
  | 'contract_activated'
  | 'asset_added'
  | 'bill_added'
  | 'bill_paid'

export interface Activity {
  id: string
  type: ActivityType
  timestamp: number
  actor: 'tenant' | 'landlord' | 'system'
  title: string
  description: string
  metadata?: {
    amount?: number
    damageId?: string
    evictionId?: string
    billId?: string
    assetId?: string
    reason?: string
  }
}

interface ActivityLogProps {
  activities: Activity[]
  userRole: 'tenant' | 'landlord'
  onFilterChange?: (filter: ActivityType | 'all') => void
}

const ACTIVITY_CONFIG: Record<ActivityType, { icon: string; color: string; label: string }> = {
  damage_reported: { icon: '🔧', color: '#f59e0b', label: 'Damage Reported' },
  damage_approved: { icon: '✅', color: '#10b981', label: 'Damage Approved' },
  damage_rejected: { icon: '❌', color: '#ef4444', label: 'Damage Rejected' },
  counter_offer_sent: { icon: '💬', color: '#8b5cf6', label: 'Counter Offer Sent' },
  counter_offer_accepted: { icon: '✅', color: '#10b981', label: 'Counter Offer Accepted' },
  counter_offer_rejected: { icon: '❌', color: '#ef4444', label: 'Counter Offer Rejected' },
  eviction_requested: { icon: '📤', color: '#f59e0b', label: 'Eviction Requested' },
  eviction_accepted: { icon: '✅', color: '#10b981', label: 'Eviction Accepted' },
  eviction_rejected: { icon: '❌', color: '#ef4444', label: 'Eviction Rejected' },
  eviction_disputed: { icon: '⚖️', color: '#8b5cf6', label: 'Eviction Disputed' },
  rent_paid: { icon: '💰', color: '#3b82f6', label: 'Rent Paid' },
  rent_approved: { icon: '✅', color: '#10b981', label: 'Rent Approved' },
  deposit_paid: { icon: '🔒', color: '#06b6d4', label: 'Deposit Paid' },
  contract_signed: { icon: '✍️', color: '#6366f1', label: 'Contract Signed' },
  contract_activated: { icon: '🚀', color: '#10b981', label: 'Contract Activated' },
  asset_added: { icon: '📦', color: '#8b5cf6', label: 'Asset Added' },
  bill_added: { icon: '📄', color: '#f59e0b', label: 'Bill Added' },
  bill_paid: { icon: '✅', color: '#10b981', label: 'Bill Paid' }
}

export function ActivityLog({ activities, userRole, onFilterChange }: ActivityLogProps) {
  const [filter, setFilter] = useState<ActivityType | 'all'>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const filteredActivities = filter === 'all' 
    ? activities 
    : activities.filter(a => a.type === filter)

  const handleFilterChange = (newFilter: ActivityType | 'all') => {
    setFilter(newFilter)
    onFilterChange?.(newFilter)
  }

  const getActivityConfig = (type: ActivityType) => ACTIVITY_CONFIG[type] || ACTIVITY_CONFIG.damage_reported

  if (activities.length === 0) {
    return (
      <div className="activity-log-empty">
        <span className="empty-icon">📋</span>
        <p>No activity yet</p>
        <span className="empty-hint">All actions will appear here</span>
      </div>
    )
  }

  return (
    <div className="activity-log">
      <div className="activity-header">
        <h3>📋 Activity Log</h3>
        <div className="activity-filters">
          <button 
            className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => handleFilterChange('all')}
          >
            All ({activities.length})
          </button>
          <button 
            className={`filter-btn ${filter === 'damage_reported' ? 'active' : ''}`}
            onClick={() => handleFilterChange('damage_reported')}
          >
            🔧 Damage
          </button>
          <button 
            className={`filter-btn ${filter === 'eviction_requested' ? 'active' : ''}`}
            onClick={() => handleFilterChange('eviction_requested')}
          >
            📤 Eviction
          </button>
          <button 
            className={`filter-btn ${filter === 'rent_paid' ? 'active' : ''}`}
            onClick={() => handleFilterChange('rent_paid')}
          >
            💰 Payments
          </button>
        </div>
      </div>

      <div className="activity-timeline">
        {filteredActivities.map((activity, index) => {
          const config = getActivityConfig(activity.type)
          const isExpanded = expandedId === activity.id
          const isLast = index === filteredActivities.length - 1

          return (
            <div key={activity.id} className="activity-item">
              <div className="activity-line" style={{ display: isLast ? 'none' : 'block' }} />
              
              <div 
                className="activity-marker"
                style={{ backgroundColor: config.color }}
              >
                <span>{config.icon}</span>
              </div>

              <div className="activity-content">
                <div 
                  className="activity-header-row"
                  onClick={() => setExpandedId(isExpanded ? null : activity.id)}
                >
                  <div className="activity-info">
                    <h4>{activity.title}</h4>
                    <div className="activity-meta">
                      <span className="activity-actor">
                        {activity.actor === 'tenant' ? '👤 Tenant' : 
                         activity.actor === 'landlord' ? '🏠 Landlord' : '🤖 System'}
                      </span>
                      <span className="activity-time">
                        {new Date(activity.timestamp).toLocaleString('tr-TR')}
                      </span>
                    </div>
                  </div>
                  {activity.metadata?.amount && (
                    <span className="activity-amount">
                      {formatXLM(BigInt(Math.floor(activity.metadata.amount * 10000000)))}
                    </span>
                  )}
                  <span className="expand-icon">{isExpanded ? '▲' : '▼'}</span>
                </div>

                {isExpanded && (
                  <div className="activity-details">
                    <p>{activity.description}</p>
                    {activity.metadata && (
                      <div className="activity-metadata">
                        {activity.metadata.reason && (
                          <div className="metadata-item">
                            <span className="metadata-label">Reason:</span>
                            <span className="metadata-value">{activity.metadata.reason}</span>
                          </div>
                        )}
                        {activity.metadata.damageId && (
                          <div className="metadata-item">
                            <span className="metadata-label">Damage ID:</span>
                            <span className="metadata-value mono">{activity.metadata.damageId.slice(0, 12)}...</span>
                          </div>
                        )}
                        {activity.metadata.evictionId && (
                          <div className="metadata-item">
                            <span className="metadata-label">Eviction ID:</span>
                            <span className="metadata-value mono">{activity.metadata.evictionId.slice(0, 12)}...</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default ActivityLog

