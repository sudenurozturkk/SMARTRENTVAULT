import { useState, useCallback, useEffect } from 'react'
import { useFreighterWallet } from '../hooks/useFreighterWallet'
import { payDeposit, payRent, activateContract, getContractData, ContractData, signContract } from '../sorobanClient'
import { toStroops, formatXLM, CONFIG } from '../config'
import ContractInfo from '../components/ContractInfo'
import Stepper from '../components/Stepper'
import TransactionHistory from '../components/TransactionHistory'
import { ToastContainer, useToast } from '../components/Toast'
import RentIncreasePanel from '../components/RentIncreasePanel'
import ProtectionScoreCard from '../components/ProtectionScoreCard'
import DamageReport from '../components/DamageReport'
import DamageList from '../components/DamageList'
import { useDamageReports } from '../hooks/useDamageReports'
import EvictionRequestView from '../components/EvictionRequestView'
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

export default function TenantDashboard() {
  const { publicKey, isConnected, sign } = useFreighterWallet()
  const [loading, setLoading] = useState<string | null>(null)
  const [depositAmount, setDepositAmount] = useState('')
  const [rentAmount, setRentAmount] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [contractData, setContractData] = useState<ContractData | null>(null)
  const { toasts, addToast, removeToast, updateToast } = useToast()
  const { 
    damages, 
    isLoading: damageLoading, 
    addDamage, 
    acceptCounterOffer, 
    rejectCounterOffer 
  } = useDamageReports(CONFIG.CONTRACT_ID)
  
  const { assets, addAsset, updateAsset } = useAssetInventory(CONFIG.CONTRACT_ID)
  const { bills, addBill, payBill } = useUtilityBills(CONFIG.CONTRACT_ID)
  const { activities, addActivity } = useActivityLog(CONFIG.CONTRACT_ID)
  const {
    activeRequest: activeEviction,
    isLoading: evictionLoading,
    acceptRequest: acceptEviction,
    rejectRequest: rejectEviction,
    disputeRequest: disputeEviction
  } = useEvictionRequests(CONFIG.CONTRACT_ID)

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
      // Reset pending, clear contract data
      setContractData(null)
      return
    }
    
    // Always try to load contract data if we have contract ID and public key
    if (publicKey && CONFIG.CONTRACT_ID) {
      refreshData().catch(err => {
        logger.error('Failed to load contract data:', err)
        // If contract doesn't exist or error, set to null
        setContractData(null)
      })
    } else {
      setContractData(null)
    }
  }, [publicKey, refreshData])

  const loadRequiredRent = async () => {
    if (!publicKey) return
    try {
      const data = await getContractData(publicKey)
      if (data.requiredRent !== null) {
        setRentAmount(formatXLM(data.requiredRent).replace(' XLM', ''))
      }
    } catch (e) {
      logger.error('Failed to load required rent:', e)
    }
  }

  const loadDepositAmount = async () => {
    if (!publicKey) return
    try {
      const data = await getContractData(publicKey)
      if (data.depositAmount !== null) {
        setDepositAmount(formatXLM(data.depositAmount).replace(' XLM', ''))
      }
    } catch (e) {
      logger.error('Failed to load deposit amount:', e)
    }
  }

  const handlePayDeposit = async () => {
    if (!publicKey || !depositAmount) return
    setLoading('deposit')
    const toastId = addToast('Sending deposit transaction...', 'loading')
    
    try {
      const result = await payDeposit(publicKey, toStroops(depositAmount), sign)
      addActivity('deposit_paid', 'tenant',
        'Security Deposit Paid',
        `Paid ${depositAmount} XLM as security deposit. Funds are locked in escrow.`,
        { amount: parseFloat(depositAmount) }
      )
      updateToast(toastId, `✅ Deposit of ${depositAmount} XLM paid successfully!`, 'success', result.hash)
      setDepositAmount('')
      setTimeout(refreshData, 1500)
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed to pay deposit', 'error')
    } finally {
      setLoading(null)
    }
  }

  const handlePayRent = async () => {
    if (!publicKey || !rentAmount) return
    setLoading('rent')
    const toastId = addToast('Sending rent payment...', 'loading')
    
    try {
      const result = await payRent(publicKey, toStroops(rentAmount), sign)
      const month = (contractData?.currentMonth ?? 0) + 1
      addActivity('rent_paid', 'tenant',
        `Rent Paid - Month ${month}`,
        `Paid ${rentAmount} XLM for month ${month}. Waiting for landlord approval.`,
        { amount: parseFloat(rentAmount) }
      )
      updateToast(toastId, `✅ Rent of ${rentAmount} XLM paid! Awaiting landlord approval.`, 'success', result.hash)
      setRentAmount('')
      setTimeout(refreshData, 1500)
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed to pay rent', 'error')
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
      addActivity('contract_activated', 'tenant',
        'Contract Activated',
        'Rental contract is now active. Monthly rent payments can begin.',
        {}
      )
      updateToast(toastId, '✅ Contract activated! You can now start paying rent.', 'success', result.hash)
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
      
      // Save to localStorage for persistence across page refresh
      localStorage.setItem(`tenant_signed_${CONFIG.CONTRACT_ID}`, 'true')
      
      addActivity('contract_signed', 'tenant',
        'Contract Signed',
        'Tenant signed the rental contract. Waiting for landlord signature.',
        {}
      )
      
      // Update toast
      updateToast(toastId, '✅ Contract signed on-chain! Your signature is now recorded.', 'success', result.hash)
      
      // Immediate UI update
      setContractData(prev => prev ? { ...prev, isTenantSigned: true } : prev)
      
      // Refresh after delay to sync with blockchain
      setTimeout(() => refreshData(), 2000)
    } catch (e) {
      updateToast(toastId, e instanceof Error ? e.message : 'Failed to sign contract', 'error')
    } finally {
      setLoading(null)
    }
  }

  if (!isConnected) {
    return (
      <div className="dashboard">
        <h2>🔑 Tenant Dashboard</h2>
        <div className="card welcome-card">
          <div className="welcome-icon">🏠</div>
          <h3>Welcome, Tenant!</h3>
          <p>Connect your Freighter wallet to manage your rental payments securely on the blockchain.</p>
          <div className="feature-list">
            <div className="feature-item">
              <span className="feature-icon">💰</span>
              <span>Pay security deposits safely to escrow</span>
            </div>
            <div className="feature-item">
              <span className="feature-icon">📅</span>
              <span>Make monthly rent payments</span>
            </div>
            <div className="feature-item">
              <span className="feature-icon">📊</span>
              <span>Build your RentScore™ reputation</span>
            </div>
            <div className="feature-item">
              <span className="feature-icon">🔒</span>
              <span>Receive deposit refund automatically</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!CONFIG.CONTRACT_ID || CONFIG.CONTRACT_ID.trim() === '') {
    return (
      <div className="dashboard">
        <h2>🔑 Tenant Dashboard</h2>
        <div className="card warning-card">
          <span className="warning-icon">⚠️</span>
          <h3>Contract ID Required</h3>
          <p>
            <strong>Important:</strong> Each user must use their own contract!
          </p>
          <p>
            Your landlord must deploy their own smart contract and provide you with the Contract ID.
          </p>
          <div style={{
            marginTop: '1rem',
            padding: '1rem',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '8px',
            fontSize: '0.9rem'
          }}>
            <strong>⚠️ Warning:</strong> Do not use someone else's Contract ID! 
            You will see their data (payments, deposits) if you do.
            <br />
            <br />
            Ask your landlord for the Contract ID of their deployed contract.
          </div>
          <p className="hint" style={{ marginTop: '1rem' }}>
            After your landlord shares the Contract ID, create a <code>.env</code> file in the frontend folder and 
            add <code>VITE_CONTRACT_ID=LANDLORD_CONTRACT_ID</code>.
          </p>
        </div>
      </div>
    )
  }

  const isActive = contractData?.status === 1
  const isDraft = contractData?.status === 0
  const isEnded = contractData?.status === 2
  const depositLocked = contractData?.depositLocked ?? false
  const currentMonth = contractData?.currentMonth ?? 0
  const totalMonths = contractData?.totalMonths ?? 12
  
  // Check both blockchain data and localStorage for signed status
  const localStorageSigned = localStorage.getItem(`tenant_signed_${CONFIG.CONTRACT_ID}`) === 'true'
  const blockchainSigned = contractData?.isTenantSigned === true
  const isTenantSigned = blockchainSigned || localStorageSigned

  return (
    <div className="dashboard">
      <h2>🔑 Tenant Dashboard</h2>
      
      {/* Stepper */}
      <Stepper 
        currentStep={1}
        depositLocked={depositLocked}
        isActive={isActive}
        isEnded={isEnded}
        currentMonth={currentMonth}
        totalMonths={totalMonths}
      />

      {/* Contract Info */}
      <ContractInfo key={refreshKey} publicKey={publicKey} refreshKey={refreshKey} userRole="tenant" />

      {/* Transaction History */}
      {currentMonth > 0 && contractData && (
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

      {/* Action Cards */}
      <div className="dashboard-grid">
        {/* Pay Deposit Card */}
        <div className={`card action-card ${depositLocked ? 'completed' : ''}`}>
          <div className="card-header">
            <span className="card-icon">💰</span>
            <h3>Pay Security Deposit</h3>
          </div>
          {depositLocked ? (
            <div className="card-status success">
              <span>✅</span>
              <div>
                <strong>Deposit Paid</strong>
                <p>Your deposit of {formatXLM(contractData?.depositAmount ?? BigInt(0))} is locked in escrow</p>
              </div>
            </div>
          ) : (
            <>
              <p className="card-description">
                Your deposit is held safely in the smart contract until lease end. 
                It will be returned to you automatically when the lease concludes.
              </p>
              <div className="input-group">
                <input
                  type="number"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  placeholder="Amount in XLM"
                  step="0.01"
                  min="0"
                />
                <button 
                  onClick={loadDepositAmount} 
                  className="icon-btn"
                  title="Auto-fill required deposit"
                >
                  📥
                </button>
              </div>
              <button 
                onClick={handlePayDeposit} 
                disabled={loading !== null || !depositAmount}
                className="primary-btn"
              >
                {loading === 'deposit' ? (
                  <><span className="btn-spinner"></span> Processing...</>
                ) : (
                  '💳 Pay Deposit'
                )}
              </button>
            </>
          )}
        </div>

        {/* Sign Contract Card */}
        <div className={`card action-card ${isTenantSigned ? 'completed' : ''}`}>
          <div className="card-header">
            <span className="card-icon">✍️</span>
            <h3>Sign Contract</h3>
          </div>
          {isTenantSigned ? (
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
                Sign the rental agreement on-chain. This creates a permanent, 
                tamper-proof record of your consent to the rental terms.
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

        {/* Activate Contract Card */}
        <div className={`card action-card ${isActive ? 'completed' : !depositLocked ? 'disabled' : ''}`}>
          <div className="card-header">
            <span className="card-icon">🚀</span>
            <h3>Activate Contract</h3>
          </div>
          {isActive ? (
            <div className="card-status success">
              <span>✅</span>
              <div>
                <strong>Contract Active</strong>
                <p>You can now pay monthly rent</p>
              </div>
            </div>
          ) : isDraft && depositLocked ? (
            <>
              <p className="card-description">
                Deposit is paid. Activate the contract to officially start the lease period.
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
            </>
          ) : (
            <p className="card-hint">Pay the deposit first to enable activation.</p>
          )}
        </div>

        {/* Pay Rent Card */}
        <div className={`card action-card ${!isActive ? 'disabled' : ''}`}>
          <div className="card-header">
            <span className="card-icon">📅</span>
            <h3>Pay Monthly Rent</h3>
          </div>
          {!isActive ? (
            <p className="card-hint">Contract must be active to pay rent.</p>
          ) : (
            <>
              <p className="card-description">
                Month <strong>{currentMonth + 1}</strong> of <strong>{totalMonths}</strong>
                {contractData?.requiredRent !== null && 
                 contractData?.monthlyRent !== null &&
                 contractData.requiredRent < contractData.monthlyRent && (
                  <span className="discount-badge">🎉 Discount applied!</span>
                )}
              </p>
              <div className="rent-info">
                <div className="rent-item">
                  <span className="rent-label">Required</span>
                  <span className="rent-value">{formatXLM(contractData?.requiredRent ?? BigInt(0))}</span>
                </div>
                <div className="rent-item">
                  <span className="rent-label">Your Score</span>
                  <span className="rent-value score" style={{ 
                    color: (contractData?.tenantScore ?? 100) >= 100 ? '#10b981' : '#f59e0b' 
                  }}>
                    {contractData?.tenantScore ?? 100}
                  </span>
                </div>
              </div>
              <div className="input-group">
                <input
                  type="number"
                  value={rentAmount}
                  onChange={(e) => setRentAmount(e.target.value)}
                  placeholder="Amount in XLM"
                  step="0.01"
                  min="0"
                />
                <button 
                  onClick={loadRequiredRent} 
                  className="icon-btn"
                  title="Auto-fill required rent"
                >
                  📥
                </button>
              </div>
              <button 
                onClick={handlePayRent} 
                disabled={loading !== null || !rentAmount}
                className="primary-btn"
              >
                {loading === 'rent' ? (
                  <><span className="btn-spinner"></span> Processing...</>
                ) : (
                  '💳 Pay Rent'
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Turkey-Specific Modules - only show if contract is active */}
      {CONFIG.CONTRACT_ID && isActive && (
        <div className="modules-section">
          <h3 className="section-title">🇹🇷 Your Tenant Protection</h3>
          
          <div className="modules-grid">
            {/* Rent Increase Panel - Tenant View */}
            <RentIncreasePanel
              publicKey={publicKey}
              sign={sign}
              isLandlord={false}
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
              isLandlord={false}
            />
          </div>
        </div>
      )}

      {/* Eviction Request Alert - Show if there's an active request */}
      {CONFIG.CONTRACT_ID && isActive && activeEviction && (
        <div className="modules-section eviction-alert">
          <h3 className="section-title">
            ⚠️ Eviction Request Received
            <span className="alert-badge">AI Analysis Available</span>
          </h3>
          
          <EvictionRequestView 
            request={activeEviction}
            userRole="tenant"
            onAccept={() => {
              acceptEviction(activeEviction.id)
              addActivity('eviction_accepted', 'tenant',
                'Eviction Request Accepted',
                `Accepted eviction request. Eviction date: ${new Date(activeEviction.evictionDate).toLocaleDateString('tr-TR')}`,
                { evictionId: activeEviction.id }
              )
              addToast('Eviction request accepted.', 'info')
            }}
            onReject={(reason) => {
              rejectEviction(activeEviction.id, reason)
              addActivity('eviction_rejected', 'tenant',
                'Eviction Request Rejected',
                `Rejected eviction request. Reason: ${reason}`,
                { evictionId: activeEviction.id, reason }
              )
              addToast('Eviction request rejected.', 'success')
            }}
            onDispute={() => {
              disputeEviction(activeEviction.id)
              addActivity('eviction_disputed', 'tenant',
                'Eviction Request Disputed',
                `Disputed eviction request. Legal action may be taken.`,
                { evictionId: activeEviction.id }
              )
              addToast('Eviction request disputed. Legal action may be taken.', 'warning')
            }}
            isLoading={evictionLoading}
          />
        </div>
      )}

      {/* Damage Reports Section */}
      {CONFIG.CONTRACT_ID && isActive && (
        <div className="modules-section">
          <h3 className="section-title">🔧 Damage Reports & Repairs</h3>
          
          <div className="damage-section-grid">
            {/* Report New Damage */}
            <DamageReport 
              onSubmit={(damage) => {
                addDamage(damage)
                addActivity('damage_reported', 'tenant', 
                  `Damage Reported: ${damage.title}`,
                  `Location: ${damage.location}. Estimated cost: ${damage.estimatedCost} XLM`,
                  { damageId: `damage-${Date.now()}`, amount: damage.estimatedCost }
                )
                addToast('Damage report submitted! Waiting for landlord review.', 'success')
              }}
              isLoading={damageLoading}
            />
            
            {/* Damage List */}
            <DamageList 
              damages={damages}
              userRole="tenant"
              onAcceptCounter={(id) => {
                const damage = damages.find(d => d.id === id)
                acceptCounterOffer(id)
                if (damage?.counterOffer) {
                  addActivity('counter_offer_accepted', 'tenant',
                    'Counter Offer Accepted',
                    `Accepted landlord's counter offer of ${damage.counterOffer} XLM for ${damage.title}`,
                    { damageId: id, amount: damage.counterOffer }
                  )
                }
                addToast('Counter offer accepted! Repair will be scheduled.', 'success')
              }}
              onRejectCounter={(id) => {
                const damage = damages.find(d => d.id === id)
                rejectCounterOffer(id)
                if (damage?.counterOffer) {
                  addActivity('counter_offer_rejected', 'tenant',
                    'Counter Offer Rejected',
                    `Rejected landlord's counter offer of ${damage.counterOffer} XLM for ${damage.title}`,
                    { damageId: id, amount: damage.counterOffer }
                  )
                }
                addToast('Counter offer rejected.', 'info')
              }}
              isLoading={damageLoading}
            />
          </div>
        </div>
      )}

      {/* Activity Log */}
      {CONFIG.CONTRACT_ID && isActive && activities.length > 0 && (
        <div className="modules-section">
          <ActivityLog activities={activities} userRole="tenant" />
        </div>
      )}

      {/* Additional Features Section */}
      {CONFIG.CONTRACT_ID && isActive && (
        <div className="modules-section">
          <h3 className="section-title">📋 Additional Features</h3>
          
          <div className="features-grid">
            <AssetInventory 
              assets={assets}
              onAddAsset={addAsset}
              onUpdateAsset={updateAsset}
              userRole="tenant"
            />
            
            <UtilityBills 
              bills={bills}
              onAddBill={addBill}
              onPayBill={payBill}
              userRole="tenant"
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
