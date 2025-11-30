import { useState, useEffect } from 'react'
import { 
  createInvoice, 
  payInvoice, 
  getInvoiceIds, 
  getInvoice,
  setAutopay,
  isAutopayEnabled 
} from '../sorobanClient'
import { formatXLM, toStroops } from '../config'
import './InvoicePanel.css'

interface Invoice {
  id: number
  month: number
  amount: bigint
  ipfs_hash: string
  paid: boolean
  description: string
}

interface Props {
  publicKey: string
  signFn: (xdr: string) => Promise<string>
  isLandlord: boolean
  currentMonth: number
  onToast: (msg: string, type: 'loading' | 'success' | 'error' | 'info', txHash?: string) => void
}

export default function InvoicePanel({ publicKey, signFn, isLandlord, currentMonth, onToast }: Props) {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(false)
  const [autopay, setAutopayState] = useState(false)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newInvoice, setNewInvoice] = useState({
    month: currentMonth.toString(),
    amount: '',
    ipfsHash: '',
    description: ''
  })

  useEffect(() => {
    loadInvoices()
    loadAutopay()
  }, [publicKey])

  async function loadInvoices() {
    try {
      const ids = await getInvoiceIds(publicKey) as number[] | null
      if (ids && ids.length > 0) {
        const invoicePromises = ids.map(id => getInvoice(publicKey, id))
        const invoiceData = await Promise.all(invoicePromises)
        setInvoices(invoiceData.filter(i => i !== null) as Invoice[])
      } else {
        setInvoices([])
      }
    } catch (e) {
      console.error('Failed to load invoices:', e)
    }
  }

  async function loadAutopay() {
    try {
      const enabled = await isAutopayEnabled(publicKey)
      setAutopayState(!!enabled)
    } catch (e) {
      console.error('Failed to load autopay status:', e)
    }
  }

  async function handleCreate() {
    if (!newInvoice.amount || !newInvoice.description) {
      onToast('Please fill in amount and description', 'error')
      return
    }

    setLoading(true)
    onToast('Creating invoice...', 'loading')

    try {
      const result = await createInvoice(
        publicKey,
        parseInt(newInvoice.month),
        toStroops(newInvoice.amount),
        newInvoice.ipfsHash || 'none',
        newInvoice.description,
        signFn
      )
      onToast('Invoice created!', 'success', result.hash)
      setShowCreateForm(false)
      setNewInvoice({ month: currentMonth.toString(), amount: '', ipfsHash: '', description: '' })
      setTimeout(loadInvoices, 2000)
    } catch (e: any) {
      onToast(e.message || 'Failed to create invoice', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function handlePay(invoiceId: number) {
    setLoading(true)
    onToast('Paying invoice...', 'loading')

    try {
      const result = await payInvoice(publicKey, invoiceId, signFn)
      onToast('Invoice paid!', 'success', result.hash)
      setTimeout(loadInvoices, 2000)
    } catch (e: any) {
      onToast(e.message || 'Failed to pay invoice', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function handleToggleAutopay() {
    setLoading(true)
    onToast(autopay ? 'Disabling autopay...' : 'Enabling autopay...', 'loading')

    try {
      const result = await setAutopay(publicKey, !autopay, signFn)
      setAutopayState(!autopay)
      onToast(autopay ? 'Autopay disabled' : 'Autopay enabled!', 'success', result.hash)
    } catch (e: any) {
      onToast(e.message || 'Failed to toggle autopay', 'error')
    } finally {
      setLoading(false)
    }
  }

  const unpaidInvoices = invoices.filter(i => !i.paid)
  const paidInvoices = invoices.filter(i => i.paid)
  const totalUnpaid = unpaidInvoices.reduce((sum, i) => sum + (i.amount || BigInt(0)), BigInt(0))

  return (
    <div className="invoice-panel">
      <div className="invoice-header">
        <div className="invoice-title">
          <span className="invoice-icon">📄</span>
          <h3>Utility Bills</h3>
        </div>
        <div className="invoice-stats">
          {unpaidInvoices.length > 0 && (
            <span className="stat-badge unpaid">
              {unpaidInvoices.length} unpaid ({formatXLM(totalUnpaid)})
            </span>
          )}
          <span className="stat-badge total">{invoices.length} total</span>
        </div>
      </div>

      {!isLandlord && (
        <div className="autopay-toggle">
          <label className="toggle-label">
            <span>Auto-pay utilities with rent</span>
            <button 
              className={`toggle-btn ${autopay ? 'active' : ''}`}
              onClick={handleToggleAutopay}
              disabled={loading}
            >
              <span className="toggle-slider"></span>
            </button>
          </label>
        </div>
      )}

      {invoices.length > 0 ? (
        <div className="invoice-sections">
          {unpaidInvoices.length > 0 && (
            <div className="invoice-section">
              <h4 className="section-title">📋 Pending Bills</h4>
              <div className="invoice-list">
                {unpaidInvoices.map(inv => (
                  <div key={inv.id} className="invoice-card unpaid">
                    <div className="invoice-card-header">
                      <span className="invoice-desc">{inv.description}</span>
                      <span className="invoice-month">Month {inv.month}</span>
                    </div>
                    <div className="invoice-card-body">
                      <span className="invoice-amount">{formatXLM(inv.amount)}</span>
                      {inv.ipfs_hash && inv.ipfs_hash !== 'none' && (
                        <a 
                          href={`https://ipfs.io/ipfs/${inv.ipfs_hash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bill-link"
                        >
                          📎 View Bill
                        </a>
                      )}
                    </div>
                    {!isLandlord && (
                      <button 
                        onClick={() => handlePay(inv.id)}
                        disabled={loading}
                        className="btn-pay"
                      >
                        💳 Pay Now
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {paidInvoices.length > 0 && (
            <div className="invoice-section">
              <h4 className="section-title">✅ Paid Bills</h4>
              <div className="invoice-list paid-list">
                {paidInvoices.map(inv => (
                  <div key={inv.id} className="invoice-card paid">
                    <div className="invoice-card-header">
                      <span className="invoice-desc">{inv.description}</span>
                      <span className="paid-badge">✓ Paid</span>
                    </div>
                    <div className="invoice-card-body">
                      <span className="invoice-amount">{formatXLM(inv.amount)}</span>
                      <span className="invoice-month">Month {inv.month}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="empty-state">
          <span className="empty-icon">📄</span>
          <p>No utility bills</p>
        </div>
      )}

      {isLandlord && (
        <>
          {showCreateForm ? (
            <div className="create-form">
              <h4>Create New Invoice</h4>
              <div className="form-grid">
                <input
                  type="text"
                  placeholder="Description (e.g., Electricity)"
                  value={newInvoice.description}
                  onChange={(e) => setNewInvoice({ ...newInvoice, description: e.target.value })}
                />
                <input
                  type="number"
                  placeholder="Amount (XLM)"
                  value={newInvoice.amount}
                  onChange={(e) => setNewInvoice({ ...newInvoice, amount: e.target.value })}
                />
                <input
                  type="number"
                  placeholder="Month"
                  value={newInvoice.month}
                  onChange={(e) => setNewInvoice({ ...newInvoice, month: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="IPFS hash (optional)"
                  value={newInvoice.ipfsHash}
                  onChange={(e) => setNewInvoice({ ...newInvoice, ipfsHash: e.target.value })}
                />
              </div>
              <div className="form-actions">
                <button onClick={handleCreate} disabled={loading} className="btn-create">
                  {loading ? 'Creating...' : 'Create Invoice'}
                </button>
                <button onClick={() => setShowCreateForm(false)} className="btn-cancel">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setShowCreateForm(true)} className="btn-add-invoice">
              + Create Invoice
            </button>
          )}
        </>
      )}
    </div>
  )
}

