import { useState, useCallback, useEffect } from 'react'
import { useFreighterWallet } from '../hooks/useFreighterWallet'
import { 
  initContract, 
  approveRentForMonth, 
  settleDeposit, 
  applyDiscount, 
  activateContract,
  getContractData,
  ContractData,
  signContract,
  initiateTenantTransfer,
  cancelTenantTransfer,
  setLateFeeRate
} from '../sorobanClient'
import { toStroops, formatXLM, CONFIG } from '../config'
import ContractInfo from '../components/ContractInfo'
import Stepper from '../components/Stepper'
import TransactionHistory from '../components/TransactionHistory'
import { ToastContainer, useToast } from '../components/Toast'
import RentIncreasePanel from '../components/RentIncreasePanel'
import ProtectionScoreCard from '../components/ProtectionScoreCard'
import DamageList from '../components/DamageList'
import { useDamageReports } from '../hooks/useDamageReports'
import EvictionRequestForm from '../components/EvictionRequestForm'
import { useEvictionRequests } from '../hooks/useEvictionRequests'
import AssetInventory from '../components/AssetInventory'
import UtilityBills from '../components/UtilityBills'
import DepositInsurance from '../components/DepositInsurance'
import ActivityLog from '../components/ActivityLog'
import { useAssetInventory } from '../hooks/useAssetInventory'
import { useUtilityBills } from '../hooks/useUtilityBills'
import { useActivityLog } from '../hooks/useActivityLog'
import { clearAllData } from '../utils/clearAllData'
import { logger } from '../utils/logger'

export default function LandlordDashboard() {
  const { publicKey, isConnected, sign } = useFreighterWallet()
  const [loading, setLoading] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [contractData, setContractData] = useState<ContractData | null>(null)
  const { toasts, addToast, removeToast, updateToast } = useToast()
  const { 
    damages, 
    isLoading: damageLoading, 
    approveDamage, 
    rejectDamage, 
    counterOffer,
    pendingCount: pendingDamageCount
  } = useDamageReports(CONFIG.CONTRACT_ID)
  
  const { assets, addAsset, updateAsset } = useAssetInventory(CONFIG.CONTRACT_ID)
  const { bills, addBill, payBill } = useUtilityBills(CONFIG.CONTRACT_ID)
  const { activities, addActivity } = useActivityLog(CONFIG.CONTRACT_ID)
  const {
    activeRequest: activeEviction,
    isLoading: evictionLoading,
    isAnalyzing,
    submitRequest: submitEviction
  } = useEvictionRequests(CONFIG.CONTRACT_ID)

  // Init form
  const [tenantAddress, setTenantAddress] = useState('')
  const [tokenAddress, setTokenAddress] = useState(CONFIG.TOKEN_ADDRESS)
  const [monthlyRent, setMonthlyRent] = useState('')
  const [depositAmount, setDepositAmount] = useState('')
  const [totalMonths, setTotalMonths] = useState('12')

  // Other forms
  const [approveMonth, setApproveMonth] = useState('1')
  const [discountAmount, setDiscountAmount] = useState('')
  const [landlordSettleAmount, setLandlordSettleAmount] = useState('')
  const [tenantSettleAmount, setTenantSettleAmount] = useState('')
  const [newTenantAddress, setNewTenantAddress] = useState('')
  const [lateFeeRateValue, setLateFeeRateValue] = useState('5')

  const refreshData = useCallback(async () => {
    // Check if reset was just performed - check multiple sources
    const resetPendingSession = sessionStorage.getItem('system_reset_pending') === 'true'
    const resetPendingCookie = document.cookie.includes('system_reset_pending=true')
    const resetPending = resetPendingSession || resetPendingCookie
    
    if (resetPending) {
      // Reset is pending, DO NOT load contract data
      setContractData(null)
      logger.debug('Reset pending - skipping contract data load')
      return
    }
    
    setRefreshKey(k => k + 1)
    if (publicKey && CONFIG.CONTRACT_ID) {
      try {
        const data = await getContractData(publicKey)
        setContractData(data)
        // Auto-update approve month to next pending
        if (data.currentMonth !== null && data.currentMonth > 0) {
          setApproveMonth(String(data.currentMonth))
        }
      } catch (e) {
        logger.error('Failed to refresh data:', e)
        // If contract doesn't exist or error, clear data
        setContractData(null)
      }
    } else {
      // No contract ID, clear data
      setContractData(null)
    }
  }, [publicKey])

  useEffect(() => {
    // Check for force reset flag - if exists, clear everything and don't load
    const forceReset = sessionStorage.getItem('force_reset_all') === 'true'
    if (forceReset) {
      clearAllData()
      sessionStorage.removeItem('force_reset_all')
      setContractData(null)
      return
    }
    
    // If no contract ID, don't try to load data
    if (!CONFIG.CONTRACT_ID || !CONFIG.CONTRACT_ID.trim()) {
      setContractData(null)
      return
    }
    
    // Check if reset was just performed - if so, don't load contract data
    const resetPending = sessionStorage.getItem('system_reset_pending') === 'true' || document.cookie.includes('system_reset_pending=true')
    if (resetPending) {
      // Reset pending, clear contract data and show init form
      setContractData(null)
      return
    }
    
    // Always try to load contract data if we have contract ID and public key
    if (publicKey && CONFIG.CONTRACT_ID) {
      refreshData().catch(err => {
        logger.error('Failed to load contract data:', err)
        // If contract doesn't exist or error, set to null to show init form
        setContractData(null)
      })
    } else {
      setContractData(null)
    }
  }, [publicKey, refreshData])

  const handleInitContract = async () => {
    if (!publicKey || !tenantAddress || !tokenAddress || !monthlyRent || !depositAmount || !totalMonths) {
      addToast('Please fill in all fields', 'error')
      return
    }
    setLoading('init')
    const toastId = addToast('Creating rental contract...', 'loading')
    
    try {
      const result = await initContract(
        publicKey,
        publicKey, // landlord is the caller
        tenantAddress,
        tokenAddress,
        toStroops(monthlyRent),
        toStroops(depositAmount),
        parseInt(totalMonths),
        sign
      )
      updateToast(toastId, '✅ Contract initialized successfully!', 'success', result.hash)
      // Clear reset flags after successful init
      try {
        sessionStorage.removeItem('system_reset_pending')
        sessionStorage.removeItem('system_reset_timestamp')
        sessionStorage.removeItem('system_reset_type')
        document.cookie = 'system_reset_pending=; path=/; max-age=0'
        document.cookie = 'system_reset_timestamp=; path=/; max-age=0'
      } catch (e) {
        logger.warn('Failed to clear reset flags', e)
      }
      setTimeout(refreshData, 1500)
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed to initialize contract', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleActivate = async () => {
    if (!publicKey) return
    setLoading('activate')
    const toastId = addToast('Activating contract...', 'loading')
    
    try {
      const result = await activateContract(publicKey, sign)
      updateToast(toastId, '✅ Contract activated!', 'success', result.hash)
      setTimeout(refreshData, 1500)
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed to activate contract', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleSignContract = async () => {
    if (!publicKey) return
    setLoading('sign')
    const toastId = addToast('Signing contract on-chain...', 'loading')
    
    try {
      const contractHash = `SRV-${CONFIG.CONTRACT_ID?.slice(0, 8)}-${Date.now()}`
      const result = await signContract(publicKey, contractHash, sign)
      
      addActivity('contract_signed', 'landlord',
        'Contract Signed',
        'Landlord signed the rental contract.',
        {}
      )
      
      updateToast(toastId, '✅ Contract signed on-chain!', 'success', result.hash)
      
      // Save to localStorage for persistence across page refresh
      localStorage.setItem(`landlord_signed_${CONFIG.CONTRACT_ID}`, 'true')
      
      // Immediate UI update
      setContractData(prev => prev ? { ...prev, isLandlordSigned: true } : prev)
      
      // Refresh after delay to sync with blockchain
      setTimeout(() => refreshData(), 2000)
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed to sign contract', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleApproveRent = async () => {
    if (!publicKey || !approveMonth) return
    setLoading('approve')
    const toastId = addToast(`Approving rent for month ${approveMonth}...`, 'loading')
    
    try {
      const result = await approveRentForMonth(publicKey, parseInt(approveMonth), sign)
      const rentAmount = contractData?.monthlyRent ? Number(contractData.monthlyRent) / 10000000 : 0
      addActivity('rent_approved', 'landlord',
        `Rent Approved - Month ${approveMonth}`,
        `Approved and received ${rentAmount} XLM for month ${approveMonth}.`,
        { amount: rentAmount }
      )
      updateToast(toastId, `✅ Month ${approveMonth} rent approved and transferred to you!`, 'success', result.hash)
      
      // Immediate optimistic update
      setRefreshKey(k => k + 1)
      
      // Refresh data with retry mechanism
      setTimeout(() => {
        refreshData()
        // Retry after another delay to ensure blockchain sync
        setTimeout(() => {
          setRefreshKey(k => k + 1)
        }, 2000)
      }, 2000)
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed to approve rent', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleApplyDiscount = async () => {
    if (!publicKey || !discountAmount) return
    setLoading('discount')
    const toastId = addToast('Applying discount...', 'loading')
    
    try {
      const result = await applyDiscount(publicKey, toStroops(discountAmount), sign)
      updateToast(toastId, `✅ Discount of ${discountAmount} XLM applied to next rent!`, 'success', result.hash)
      setDiscountAmount('')
      setTimeout(refreshData, 1500)
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed to apply discount', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleSettleDeposit = async () => {
    if (!publicKey || !landlordSettleAmount || !tenantSettleAmount) return
    setLoading('settle')
    const toastId = addToast('Settling deposit...', 'loading')
    
    try {
      const result = await settleDeposit(
        publicKey,
        toStroops(landlordSettleAmount),
        toStroops(tenantSettleAmount),
        sign
      )
      updateToast(toastId, '✅ Deposit settled! Contract ended.', 'success', result.hash)
      setLandlordSettleAmount('')
      setTenantSettleAmount('')
      setTimeout(refreshData, 1500)
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed to settle deposit', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleInitiateTransfer = async () => {
    if (!publicKey || !newTenantAddress) return
    setLoading('transfer')
    const toastId = addToast('Initiating tenant transfer...', 'loading')
    
    try {
      const result = await initiateTenantTransfer(publicKey, newTenantAddress, sign)
      updateToast(toastId, '✅ Transfer initiated! New tenant must accept.', 'success', result.hash)
      setNewTenantAddress('')
      setTimeout(refreshData, 1500)
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed to initiate transfer', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleCancelTransfer = async () => {
    if (!publicKey) return
    setLoading('cancelTransfer')
    const toastId = addToast('Cancelling transfer...', 'loading')
    
    try {
      const result = await cancelTenantTransfer(publicKey, sign)
      updateToast(toastId, '✅ Transfer cancelled.', 'success', result.hash)
      setTimeout(refreshData, 1500)
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed to cancel transfer', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handleSetLateFeeRate = async () => {
    if (!publicKey || !lateFeeRateValue) return
    setLoading('lateFee')
    const toastId = addToast('Setting late fee rate...', 'loading')
    
    try {
      const result = await setLateFeeRate(publicKey, BigInt(lateFeeRateValue), sign)
      updateToast(toastId, `✅ Late fee rate set to ${lateFeeRateValue}%`, 'success', result.hash)
      setTimeout(refreshData, 1500)
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed to set late fee rate', 'error')
    } finally {
      setLoading(null)
    }
  }

  if (!isConnected) {
    return (
      <div className="dashboard">
        <h2>🏠 Landlord Dashboard</h2>
        <div className="card welcome-card">
          <div className="welcome-icon">🏠</div>
          <h3>Welcome, Landlord!</h3>
          <p>Connect your Freighter wallet to create and manage rental agreements on the blockchain.</p>
          <div className="feature-list">
            <div className="feature-item">
              <span className="feature-icon">📝</span>
              <span>Create secure rental contracts</span>
            </div>
            <div className="feature-item">
              <span className="feature-icon">💰</span>
              <span>Receive rent payments directly</span>
            </div>
            <div className="feature-item">
              <span className="feature-icon">🔒</span>
              <span>Manage security deposits fairly</span>
            </div>
            <div className="feature-item">
              <span className="feature-icon">🎁</span>
              <span>Apply discounts for maintenance issues</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const isActive = contractData?.status === 1
  const isDraft = contractData?.status === 0
  const isEnded = contractData?.status === 2
  const isPendingTransfer = contractData?.status === 3
  const depositLocked = contractData?.depositLocked ?? false
  const currentMonth = contractData?.currentMonth ?? 0
  const totalMonthsVal = contractData?.totalMonths ?? 12
  
  // Check both blockchain data and localStorage for signed status
  const localStorageSigned = localStorage.getItem(`landlord_signed_${CONFIG.CONTRACT_ID}`) === 'true'
  const blockchainSigned = contractData?.isLandlordSigned === true
  const isLandlordSigned = blockchainSigned || localStorageSigned
  
  // Check if reset was just performed
  const resetPending = sessionStorage.getItem('system_reset_pending') === 'true' || document.cookie.includes('system_reset_pending=true')
  
  // Show init form if: contract not initialized, or contract is ENDED, or reset pending
  // Note: initContract uses existing CONFIG.CONTRACT_ID, so we always need it
  // Contract is initialized if it has status, landlord, and status is NOT ENDED (2)
  const isContractInitialized = contractData?.status !== null && 
                                 contractData?.status !== undefined && 
                                 contractData?.landlord && 
                                 contractData?.status !== 2
  // Check for force reset flag
  const forceReset = sessionStorage.getItem('force_reset_all') === 'true'
  
  // Force show form if contract is ENDED, not initialized, reset pending, no data, or force reset
  const showInitForm = !isContractInitialized || isEnded || resetPending || !contractData || forceReset

  return (
    <div className="dashboard">
      <h2>🏠 Landlord Dashboard</h2>
      
      {/* Stepper - only show if contract is initialized */}
      {CONFIG.CONTRACT_ID && isContractInitialized && (
        <Stepper 
          currentStep={1}
          depositLocked={depositLocked}
          isActive={isActive}
          isEnded={isEnded}
          currentMonth={currentMonth}
          totalMonths={totalMonthsVal}
        />
      )}

      {/* Contract Info - only show if contract is initialized */}
      {CONFIG.CONTRACT_ID && isContractInitialized && (
        <ContractInfo key={refreshKey} publicKey={publicKey} refreshKey={refreshKey} userRole="landlord" />
      )}

      {/* Transaction History */}
      {CONFIG.CONTRACT_ID && currentMonth > 0 && contractData && (
        <TransactionHistory 
          publicKey={publicKey}
          currentMonth={currentMonth}
          monthlyRent={contractData.monthlyRent ?? BigInt(0)}
          depositAmount={contractData.depositAmount ?? BigInt(0)}
          depositLocked={depositLocked}
          isActive={isActive}
          refreshKey={refreshKey}
        />
      )}

      <div className="dashboard-grid">
        {/* Initialize Contract Card */}
        {showInitForm && (
          <div className="card action-card full-width">
            <div className="card-header">
              <span className="card-icon">📝</span>
              <h3>Create New Rental Contract</h3>
            </div>
            {!CONFIG.CONTRACT_ID || CONFIG.CONTRACT_ID.trim() === '' ? (
              <div className="card-warning" style={{
                padding: '1rem',
                background: 'rgba(239, 68, 68, 0.1)',
                border: '2px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '8px',
                marginBottom: '1rem',
                color: '#fca5a5',
                fontSize: '0.9rem'
              }}>
                <strong>⚠️ Contract ID Required!</strong>
                <br />
                <br />
                You need to deploy your own smart contract before creating a rental agreement.
                <br />
                <br />
                <strong>Steps:</strong>
                <ol style={{ marginLeft: '1.5rem', marginTop: '0.5rem' }}>
                  <li>Follow the "Deploy to Testnet" section in README.md</li>
                  <li>Deploy the contract and copy the Contract ID</li>
                  <li>Create a <code>.env</code> file in the frontend folder</li>
                  <li>Add <code>VITE_CONTRACT_ID=YOUR_CONTRACT_ID</code></li>
                  <li>Refresh the page</li>
                </ol>
                <br />
                <strong>Note:</strong> Each user must deploy their own contract. Do not use someone else's contract ID!
              </div>
            ) : isEnded ? (
              <div className="card-warning" style={{
                padding: '0.75rem',
                background: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                borderRadius: '8px',
                marginBottom: '1rem',
                color: '#fcd34d',
                fontSize: '0.85rem'
              }}>
                ⚠️ Current contract has ended. You can use the same Contract ID to create a new contract or enter a new Contract ID in Settings.
              </div>
            ) : null}
            <p className="card-description">
              Set up a new rental agreement with your tenant. All terms will be stored on the blockchain.
            </p>
            <div className="form-grid">
              <div className="form-group">
                <label>Tenant Address</label>
                <input
                  type="text"
                  value={tenantAddress}
                  onChange={(e) => setTenantAddress(e.target.value)}
                  placeholder="G..."
                />
              </div>
              <div className="form-group">
                <label>Token Address (XLM)</label>
                <input
                  type="text"
                  value={tokenAddress}
                  onChange={(e) => setTokenAddress(e.target.value)}
                  placeholder="Native XLM token address"
                />
              </div>
              <div className="form-group">
                <label>Monthly Rent (XLM)</label>
                <input
                  type="number"
                  value={monthlyRent}
                  onChange={(e) => setMonthlyRent(e.target.value)}
                  placeholder="100"
                  step="0.01"
                />
              </div>
              <div className="form-group">
                <label>Security Deposit (XLM)</label>
                <input
                  type="number"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  placeholder="200"
                  step="0.01"
                />
              </div>
              <div className="form-group">
                <label>Lease Duration (months)</label>
                <input
                  type="number"
                  value={totalMonths}
                  onChange={(e) => setTotalMonths(e.target.value)}
                  placeholder="12"
                  min="1"
                  max="120"
                />
              </div>
            </div>
            <button 
              onClick={handleInitContract} 
              disabled={loading !== null || !CONFIG.CONTRACT_ID || CONFIG.CONTRACT_ID.trim() === ''}
              className="primary-btn"
              title={!CONFIG.CONTRACT_ID || CONFIG.CONTRACT_ID.trim() === '' ? 'Önce Contract ID ekleyin (.env dosyasına)' : ''}
            >
              {loading === 'init' ? (
                <><span className="btn-spinner"></span> Creating...</>
              ) : (
                '📝 Create Contract'
              )}
            </button>
          </div>
        )}

        {/* Sign Contract Card - only show if contract is initialized */}
        {CONFIG.CONTRACT_ID && isContractInitialized && (
          <div className={`card action-card ${isLandlordSigned ? 'completed' : ''}`}>
            <div className="card-header">
              <span className="card-icon">✍️</span>
              <h3>Sign Contract</h3>
            </div>
            {isLandlordSigned ? (
              <div className="card-status success">
                <span>✅</span>
                <div>
                  <strong>Contract Signed</strong>
                  <p>Your signature is recorded on-chain</p>
                </div>
              </div>
            ) : (
              <>
                <p className="card-description">
                  Sign the rental agreement on-chain to create a permanent record.
                </p>
                <button 
                  onClick={handleSignContract} 
                  disabled={loading !== null}
                  className="primary-btn"
                >
                  {loading === 'sign' ? (
                    <><span className="btn-spinner"></span> Signing...</>
                  ) : (
                    '✍️ Sign Contract'
                  )}
                </button>
              </>
            )}
          </div>
        )}

        {/* Activate Contract Card */}
        {CONFIG.CONTRACT_ID && isDraft && depositLocked && (
          <div className="card action-card">
            <div className="card-header">
              <span className="card-icon">🚀</span>
              <h3>Activate Contract</h3>
            </div>
            <p className="card-description">
              Deposit is paid. Activate the contract to start the lease.
            </p>
            <button 
              onClick={handleActivate} 
              disabled={loading !== null}
              className="primary-btn"
            >
              {loading === 'activate' ? (
                <><span className="btn-spinner"></span> Activating...</>
              ) : (
                '🚀 Activate Contract'
              )}
            </button>
          </div>
        )}

        {/* Approve Rent Card */}
        {CONFIG.CONTRACT_ID && isActive && currentMonth > 0 && (
          <div className="card action-card">
            <div className="card-header">
              <span className="card-icon">✅</span>
              <h3>Approve Rent Payment</h3>
            </div>
            <p className="card-description">
              Approve a paid rent to transfer it to your account.
            </p>
            <div className="input-group">
              <input
                type="number"
                value={approveMonth}
                onChange={(e) => setApproveMonth(e.target.value)}
                placeholder="Month number"
                min="1"
                max={currentMonth}
              />
            </div>
            <button 
              onClick={handleApproveRent} 
              disabled={loading !== null || !approveMonth}
              className="primary-btn"
            >
              {loading === 'approve' ? (
                <><span className="btn-spinner"></span> Approving...</>
              ) : (
                `✅ Approve Month ${approveMonth}`
              )}
            </button>
          </div>
        )}

        {/* Apply Discount Card */}
        {CONFIG.CONTRACT_ID && isActive && (
          <div className="card action-card">
            <div className="card-header">
              <span className="card-icon">🎁</span>
              <h3>Apply Discount</h3>
            </div>
            <p className="card-description">
              Give a discount on next rent (e.g., for maintenance issues).
            </p>
            <div className="input-group">
              <input
                type="number"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                placeholder="Discount in XLM"
                step="0.01"
              />
            </div>
            <button 
              onClick={handleApplyDiscount} 
              disabled={loading !== null || !discountAmount}
              className="primary-btn"
            >
              {loading === 'discount' ? (
                <><span className="btn-spinner"></span> Applying...</>
              ) : (
                '🎁 Apply Discount'
              )}
            </button>
          </div>
        )}

        {/* Late Fee Rate Card */}
        {CONFIG.CONTRACT_ID && isActive && (
          <div className="card action-card">
            <div className="card-header">
              <span className="card-icon">⏰</span>
              <h3>Late Fee Rate</h3>
            </div>
            <p className="card-description">
              Set the percentage charged for late payments. Current: {contractData?.lateFeeRate?.toString() ?? '5'}%
            </p>
            <div className="input-group">
              <input
                type="number"
                value={lateFeeRateValue}
                onChange={(e) => setLateFeeRateValue(e.target.value)}
                placeholder="Rate %"
                min="0"
                max="50"
              />
              <span className="input-suffix">%</span>
            </div>
            <button 
              onClick={handleSetLateFeeRate} 
              disabled={loading !== null || !lateFeeRateValue}
              className="primary-btn"
            >
              {loading === 'lateFee' ? (
                <><span className="btn-spinner"></span> Setting...</>
              ) : (
                '⏰ Set Rate'
              )}
            </button>
          </div>
        )}

        {/* Tenant Transfer Card */}
        {CONFIG.CONTRACT_ID && isActive && !isPendingTransfer && (
          <div className="card action-card">
            <div className="card-header">
              <span className="card-icon">🔄</span>
              <h3>Transfer Tenant</h3>
            </div>
            <p className="card-description">
              Transfer the lease to a new tenant. They must accept and pay deposit.
            </p>
            <div className="input-group">
              <input
                type="text"
                value={newTenantAddress}
                onChange={(e) => setNewTenantAddress(e.target.value)}
                placeholder="New tenant address (G...)"
              />
            </div>
            <button 
              onClick={handleInitiateTransfer} 
              disabled={loading !== null || !newTenantAddress}
              className="primary-btn"
            >
              {loading === 'transfer' ? (
                <><span className="btn-spinner"></span> Initiating...</>
              ) : (
                '🔄 Initiate Transfer'
              )}
            </button>
          </div>
        )}

        {/* Cancel Transfer Card */}
        {CONFIG.CONTRACT_ID && isPendingTransfer && (
          <div className="card action-card warning">
            <div className="card-header">
              <span className="card-icon">⚠️</span>
              <h3>Pending Transfer</h3>
            </div>
            <p className="card-description">
              Transfer is pending. New tenant: {contractData?.pendingNewTenant?.slice(0, 10)}...
            </p>
            <button 
              onClick={handleCancelTransfer} 
              disabled={loading !== null}
              className="secondary-btn"
            >
              {loading === 'cancelTransfer' ? (
                <><span className="btn-spinner"></span> Cancelling...</>
              ) : (
                '❌ Cancel Transfer'
              )}
            </button>
          </div>
        )}

        {/* Settle Deposit Card */}
        {CONFIG.CONTRACT_ID && (isActive || isEnded) && depositLocked && (
          <div className="card action-card">
            <div className="card-header">
              <span className="card-icon">🤝</span>
              <h3>Settle Deposit</h3>
            </div>
            <p className="card-description">
              End the lease and split the deposit. Total: {formatXLM(contractData?.depositAmount ?? BigInt(0))}
            </p>
            <div className="form-row">
              <div className="form-group">
                <label>To Landlord (XLM)</label>
                <input
                  type="number"
                  value={landlordSettleAmount}
                  onChange={(e) => setLandlordSettleAmount(e.target.value)}
                  placeholder="0"
                  step="0.01"
                />
              </div>
              <div className="form-group">
                <label>To Tenant (XLM)</label>
                <input
                  type="number"
                  value={tenantSettleAmount}
                  onChange={(e) => setTenantSettleAmount(e.target.value)}
                  placeholder="0"
                  step="0.01"
                />
              </div>
            </div>
            <button 
              onClick={handleSettleDeposit} 
              disabled={loading !== null || !landlordSettleAmount || !tenantSettleAmount}
              className="primary-btn"
            >
              {loading === 'settle' ? (
                <><span className="btn-spinner"></span> Settling...</>
              ) : (
                '🤝 Settle Deposit'
              )}
            </button>
          </div>
        )}
      </div>

      {/* Turkey-Specific Modules - only show if contract is initialized and active */}
      {CONFIG.CONTRACT_ID && isContractInitialized && isActive && (
        <div className="modules-section">
          <h3 className="section-title">🇹🇷 Turkey Tenant Protection</h3>
          
          <div className="modules-grid">
            {/* Rent Increase Panel */}
            <RentIncreasePanel
              publicKey={publicKey}
              sign={sign}
              isLandlord={true}
              currentRent={contractData?.monthlyRent ?? BigInt(0)}
              maxLegalRent={contractData?.maxLegalRent ?? null}
              cpiRate={contractData?.cpiRate ?? null}
              country={contractData?.country ?? null}
              increaseStatus={contractData?.increaseStatus ?? null}
              pendingIncrease={contractData?.pendingIncrease ?? null}
              onSuccess={refreshData}
              addToast={addToast}
              updateToast={updateToast}
            />
            
            {/* Protection Score Card */}
            <ProtectionScoreCard
              tenantScore={contractData?.tenantProtectionScore ?? 100}
              landlordScore={contractData?.landlordProtectionScore ?? 100}
              onTimePayments={contractData?.onTimePayments ?? 0}
              latePayments={contractData?.latePayments ?? 0}
              disputeCount={contractData?.disputeCount ?? 0}
              legalIncreases={contractData?.legalIncreaseCount ?? 0}
              illegalIncreases={contractData?.illegalIncreaseCount ?? 0}
              isLandlord={true}
            />
          </div>
        </div>
      )}

      {/* Eviction Request Section - Landlord View */}
      {CONFIG.CONTRACT_ID && isContractInitialized && isActive && (
        <div className="modules-section">
          <h3 className="section-title">📤 Eviction Request (AI Analysis)</h3>
          
          <div className="eviction-section-grid">
            {!activeEviction && (
              <EvictionRequestForm 
                onSubmit={async (data) => {
                  const analysis = await submitEviction(data)
                  if (analysis) {
                    addActivity('eviction_requested', 'landlord',
                      'Eviction Request Submitted',
                      `Submitted eviction request: ${data.reason}. AI analysis: ${analysis.isLegal ? 'Legal' : 'Potentially Illegal'}`,
                      { evictionId: `eviction-${Date.now()}`, reason: data.reason }
                    )
                    addToast(
                      analysis.isLegal 
                        ? '✅ Eviction request sent. Tenant will be notified.'
                        : '⚠️ Eviction request sent but AI detected potential legal issues.',
                      analysis.isLegal ? 'success' : 'warning'
                    )
                  } else {
                    addToast('Failed to submit eviction request.', 'error')
                  }
                }}
                isLoading={evictionLoading || isAnalyzing}
              />
            )}
            
            {activeEviction && (
              <div className="eviction-active-notice">
                <p>⚠️ You have an active eviction request pending tenant response.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Damage Reports Section - Landlord View */}
      {CONFIG.CONTRACT_ID && isContractInitialized && isActive && (
        <div className="modules-section">
          <h3 className="section-title">
            🔧 Damage Reports 
            {pendingDamageCount > 0 && (
              <span className="pending-badge">{pendingDamageCount} pending</span>
            )}
          </h3>
          
          <DamageList 
            damages={damages}
            userRole="landlord"
            onApprove={(id) => {
              const damage = damages.find(d => d.id === id)
              approveDamage(id)
              if (damage) {
                addActivity('damage_approved', 'landlord',
                  `Damage Approved: ${damage.title}`,
                  `Approved repair for ${damage.location}. Cost: ${damage.estimatedCost} XLM`,
                  { damageId: id, amount: damage.estimatedCost }
                )
              }
              addToast('Damage report approved! Repair cost will be deducted.', 'success')
            }}
            onReject={(id, reason) => {
              const damage = damages.find(d => d.id === id)
              rejectDamage(id, reason)
              if (damage) {
                addActivity('damage_rejected', 'landlord',
                  `Damage Rejected: ${damage.title}`,
                  `Rejected damage report for ${damage.location}. Reason: ${reason}`,
                  { damageId: id, reason }
                )
              }
              addToast('Damage report rejected.', 'info')
            }}
            onCounterOffer={(id, amount, note) => {
              const damage = damages.find(d => d.id === id)
              counterOffer(id, amount, note)
              if (damage) {
                addActivity('counter_offer_sent', 'landlord',
                  `Counter Offer Sent: ${damage.title}`,
                  `Sent counter offer of ${amount} XLM for ${damage.location}. Note: ${note || 'No note'}`,
                  { damageId: id, amount }
                )
              }
              addToast('Counter offer sent to tenant.', 'success')
            }}
            isLoading={damageLoading}
          />
        </div>
      )}

      {/* Activity Log */}
      {CONFIG.CONTRACT_ID && isContractInitialized && isActive && activities.length > 0 && (
        <div className="modules-section">
          <ActivityLog activities={activities} userRole="landlord" />
        </div>
      )}

      {/* Additional Features Section */}
      {CONFIG.CONTRACT_ID && isContractInitialized && isActive && (
        <div className="modules-section">
          <h3 className="section-title">📋 Additional Features</h3>
          
          <div className="features-grid">
            <AssetInventory 
              assets={assets}
              onAddAsset={addAsset}
              onUpdateAsset={updateAsset}
              userRole="landlord"
            />
            
            <UtilityBills 
              bills={bills}
              onAddBill={addBill}
              onPayBill={payBill}
              userRole="landlord"
            />
            
            <DepositInsurance 
              depositAmount={contractData?.depositAmount ?? BigInt(0)}
              insured={false}
              coverage={0}
            />
          </div>
        </div>
      )}

       {/* Toast Container */}
       <ToastContainer toasts={toasts} removeToast={removeToast} />
     </div>
   )
 }
