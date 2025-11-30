import { useState } from 'react'
import './AssetInventory.css'

export interface AssetItem {
  id: string
  name: string
  category: string
  condition: 'excellent' | 'good' | 'fair' | 'poor'
  notes: string
  photos: string[]
  addedAt: number
}

interface AssetInventoryProps {
  assets: AssetItem[]
  onAddAsset: (asset: Omit<AssetItem, 'id' | 'addedAt'>) => void
  onUpdateAsset: (id: string, updates: Partial<AssetItem>) => void
  userRole: 'tenant' | 'landlord'
}

const CATEGORIES = ['Furniture', 'Appliances', 'Electronics', 'Kitchen', 'Bathroom', 'Other']
const CONDITIONS = {
  excellent: { label: 'Excellent', color: '#10b981', icon: '✨' },
  good: { label: 'Good', color: '#3b82f6', icon: '✅' },
  fair: { label: 'Fair', color: '#f59e0b', icon: '⚠️' },
  poor: { label: 'Poor', color: '#ef4444', icon: '❌' }
}

export function AssetInventory({ assets, onAddAsset, onUpdateAsset, userRole }: AssetInventoryProps) {
  const [showAddForm, setShowAddForm] = useState(false)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [condition, setCondition] = useState<'excellent' | 'good' | 'fair' | 'poor'>('good')
  const [notes, setNotes] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name || !category) return

    onAddAsset({
      name,
      category,
      condition,
      notes,
      photos: []
    })

    setName('')
    setCategory('')
    setCondition('good')
    setNotes('')
    setShowAddForm(false)
  }

  const groupedAssets = assets.reduce((acc, asset) => {
    if (!acc[asset.category]) acc[asset.category] = []
    acc[asset.category].push(asset)
    return acc
  }, {} as Record<string, AssetItem[]>)

  return (
    <div className="asset-inventory">
      <div className="asset-header">
        <h3>📦 Property Inventory</h3>
        {userRole === 'landlord' && (
          <button className="add-asset-btn" onClick={() => setShowAddForm(!showAddForm)}>
            {showAddForm ? '✕ Cancel' : '+ Add Item'}
          </button>
        )}
      </div>

      {showAddForm && (
        <form className="add-asset-form" onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Item name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)} required>
            <option value="">Select category...</option>
            {CATEGORIES.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          <select value={condition} onChange={(e) => setCondition(e.target.value as any)}>
            {Object.entries(CONDITIONS).map(([key, { label }]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          <textarea
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />
          <button type="submit">Add Item</button>
        </form>
      )}

      {assets.length === 0 ? (
        <div className="asset-empty">
          <span className="empty-icon">📦</span>
          <p>No items recorded</p>
          {userRole === 'landlord' && (
            <button onClick={() => setShowAddForm(true)}>Add First Item</button>
          )}
        </div>
      ) : (
        <div className="asset-list">
          {Object.entries(groupedAssets).map(([category, items]) => (
            <div key={category} className="asset-category">
              <h4>{category} ({items.length})</h4>
              <div className="asset-items">
                {items.map(asset => {
                  const cond = CONDITIONS[asset.condition]
                  return (
                    <div key={asset.id} className="asset-item">
                      <div className="asset-condition" style={{ borderColor: cond.color }}>
                        <span>{cond.icon}</span>
                      </div>
                      <div className="asset-info">
                        <h5>{asset.name}</h5>
                        {asset.notes && <p className="asset-notes">{asset.notes}</p>}
                        <span className="asset-date">
                          Added {new Date(asset.addedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default AssetInventory
