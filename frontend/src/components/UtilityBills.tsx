import { useState } from 'react'
import { formatXLM } from '../config'
import './UtilityBills.css'

export interface UtilityBill {
  id: string
  type: 'electricity' | 'water' | 'gas' | 'internet' | 'other'
  amount: number
  dueDate: string
  paid: boolean
  paidAt?: number
  notes?: string
  createdAt: number
}

interface UtilityBillsProps {
  bills: UtilityBill[]
  onAddBill: (bill: Omit<UtilityBill, 'id' | 'createdAt' | 'paid'>) => void
  onPayBill: (id: string) => void
  userRole: 'tenant' | 'landlord'
}

const BILL_TYPES = {
  electricity: { label: '⚡ Electricity', color: '#f59e0b' },
  water: { label: '💧 Water', color: '#3b82f6' },
  gas: { label: '🔥 Gas', color: '#ef4444' },
  internet: { label: '📶 Internet', color: '#8b5cf6' },
  other: { label: '📄 Other', color: '#64748b' }
}

export function UtilityBills({ bills, onAddBill, onPayBill, userRole }: UtilityBillsProps) {
  const [showAddForm, setShowAddForm] = useState(false)
  const [type, setType] = useState<'electricity' | 'water' | 'gas' | 'internet' | 'other'>('electricity')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [notes, setNotes] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!amount || !dueDate) return

    onAddBill({
      type,
      amount: parseFloat(amount),
      dueDate,
      notes: notes || undefined
    })

    setType('electricity')
    setAmount('')
    setDueDate('')
    setNotes('')
    setShowAddForm(false)
  }

  const unpaidBills = bills.filter(b => !b.paid)
  const totalUnpaid = unpaidBills.reduce((sum, b) => sum + b.amount, 0)

  return (
    <div className="utility-bills">
      <div className="bills-header">
        <div>
          <h3>📄 Utility Bills</h3>
          {unpaidBills.length > 0 && (
            <span className="unpaid-badge">
              {unpaidBills.length} unpaid • {formatXLM(BigInt(Math.floor(totalUnpaid * 10000000)))}
            </span>
          )}
        </div>
        {userRole === 'landlord' && (
          <button className="add-bill-btn" onClick={() => setShowAddForm(!showAddForm)}>
            {showAddForm ? '✕ Cancel' : '+ Add Bill'}
          </button>
        )}
      </div>

      {showAddForm && (
        <form className="add-bill-form" onSubmit={handleSubmit}>
          <select value={type} onChange={(e) => setType(e.target.value as any)}>
            {Object.entries(BILL_TYPES).map(([key, { label }]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          <input
            type="number"
            placeholder="Amount (XLM)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            step="0.01"
            min="0"
            required
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            required
          />
          <textarea
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />
          <button type="submit">Add Bill</button>
        </form>
      )}

      {bills.length === 0 ? (
        <div className="bills-empty">
          <span className="empty-icon">📄</span>
          <p>No utility bills</p>
          {userRole === 'landlord' && (
            <button onClick={() => setShowAddForm(true)}>Add First Bill</button>
          )}
        </div>
      ) : (
        <div className="bills-list">
          {bills.map(bill => {
            const billType = BILL_TYPES[bill.type]
            const isOverdue = !bill.paid && new Date(bill.dueDate) < new Date()
            
            return (
              <div key={bill.id} className={`bill-item ${bill.paid ? 'paid' : ''} ${isOverdue ? 'overdue' : ''}`}>
                <div className="bill-icon" style={{ backgroundColor: `${billType.color}20`, borderColor: billType.color }}>
                  <span>{billType.label.split(' ')[0]}</span>
                </div>
                <div className="bill-info">
                  <div className="bill-header-row">
                    <h5>{billType.label}</h5>
                    <span className="bill-amount">{formatXLM(BigInt(Math.floor(bill.amount * 10000000)))}</span>
                  </div>
                  <div className="bill-meta">
                    <span>Due: {new Date(bill.dueDate).toLocaleDateString()}</span>
                    {bill.paid && bill.paidAt && (
                      <span className="paid-badge">✓ Paid {new Date(bill.paidAt).toLocaleDateString()}</span>
                    )}
                    {isOverdue && !bill.paid && (
                      <span className="overdue-badge">⚠️ Overdue</span>
                    )}
                  </div>
                  {bill.notes && <p className="bill-notes">{bill.notes}</p>}
                </div>
                {!bill.paid && userRole === 'tenant' && (
                  <button className="pay-bill-btn" onClick={() => onPayBill(bill.id)}>
                    Pay
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default UtilityBills

