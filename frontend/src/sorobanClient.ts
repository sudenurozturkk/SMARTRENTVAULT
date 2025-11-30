import * as StellarSdk from '@stellar/stellar-sdk'
import { CONFIG } from './config'
import { logger } from './utils/logger'

const server = new StellarSdk.SorobanRpc.Server(CONFIG.RPC_URL)

async function getAccount(publicKey: string) {
  return await server.getAccount(publicKey)
}

interface TxResult {
  success: boolean
  hash: string
  error?: string
}

async function buildAndSubmit(
  publicKey: string,
  method: string,
  args: StellarSdk.xdr.ScVal[],
  signFn: (xdr: string) => Promise<string>
): Promise<TxResult> {
  if (!CONFIG.CONTRACT_ID) {
    throw new Error('Contract ID not configured. Please set VITE_CONTRACT_ID in .env')
  }

  const account = await getAccount(publicKey)
  const contract = new StellarSdk.Contract(CONFIG.CONTRACT_ID)

  const tx = new StellarSdk.TransactionBuilder(account, {
    fee: '100000',
    networkPassphrase: CONFIG.NETWORK_PASSPHRASE
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(300)
    .build()

  // Simulate first to catch errors early
  let prepared
  try {
    prepared = await server.prepareTransaction(tx)
  } catch (e: any) {
    // Extract error from simulation
    const errorMsg = e?.message || 'Transaction simulation failed'
    // Check for contract errors
    const match = errorMsg.match(/Error\(Contract, #(\d+)\)/)
    if (match) {
      const errorCodes: Record<string, string> = {
        '1': 'Contract already initialized',
        '2': 'Contract not initialized',
        '3': 'Unauthorized - only landlord can do this',
        '4': 'Deposit already paid',
        '5': 'Deposit not paid yet',
        '6': 'Insufficient amount',
        '7': 'Invalid amount',
        '8': 'Lease not active',
        '9': 'Lease already ended',
        '14': 'Rent already paid for this month',
        '15': 'Rent not paid for this month',
        '16': 'Rent already approved',
        '17': 'Deposit sum mismatch',
        '19': 'Rent amount mismatch'
      }
      throw new Error(errorCodes[match[1]] || `Contract error #${match[1]}`)
    }
    throw new Error(errorMsg)
  }

  const xdr = prepared.toXDR()
  const signedXdr = await signFn(xdr)
  const signedTx = StellarSdk.TransactionBuilder.fromXDR(signedXdr, CONFIG.NETWORK_PASSPHRASE)
  const response = await server.sendTransaction(signedTx)

  // Get transaction hash
  const txHash = response.hash

  if (response.status === 'PENDING') {
    // Wait for transaction to complete
    let result = await server.getTransaction(txHash)
    let attempts = 0
    const maxAttempts = 30
    
    while (result.status === 'NOT_FOUND' && attempts < maxAttempts) {
      await new Promise(r => setTimeout(r, 1000))
      result = await server.getTransaction(txHash)
      attempts++
    }

    if (result.status === 'SUCCESS') {
      return { success: true, hash: txHash }
    } else if (result.status === 'FAILED') {
      // Try to extract error message
      let errorMsg = 'Transaction failed'
      try {
        const meta = result.resultMetaXdr
        if (meta) {
          errorMsg = `Transaction failed: ${result.status}`
        }
      } catch (e) {
        // Ignore parse errors
      }
      throw new Error(errorMsg)
    } else if (result.status === 'NOT_FOUND') {
      throw new Error('Transaction not found after timeout')
    }
    
    return { success: true, hash: txHash }
  } else if (response.status === 'ERROR') {
    throw new Error(`Transaction error: ${response.errorResult?.toXDR('base64') || 'Unknown error'}`)
  }
  
  return { success: true, hash: txHash }
}

async function simulateCall(publicKey: string, method: string, args: StellarSdk.xdr.ScVal[] = []) {
  if (!CONFIG.CONTRACT_ID) return null

  try {
    const account = await getAccount(publicKey)
    const contract = new StellarSdk.Contract(CONFIG.CONTRACT_ID)

    const tx = new StellarSdk.TransactionBuilder(account, {
      fee: '100000',
      networkPassphrase: CONFIG.NETWORK_PASSPHRASE
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(300)
      .build()

    const sim = await server.simulateTransaction(tx)
    if ('result' in sim && sim.result) {
      try {
        const retval = sim.result.retval
        // Handle Result<T, E> types - check if it's an Ok variant
        const scVal = retval as any
        if (scVal._switch && scVal._switch.name === 'scvVoid') {
          return null
        }
        return StellarSdk.scValToNative(retval)
      } catch (parseError) {
        // If parsing fails, the call was likely successful but returned void or Result::Ok(())
        logger.debug(`Parse warning for ${method}:`, parseError)
        return null
      }
    }
  } catch (e) {
    // Silently handle errors for view functions
    if (!method.startsWith('get_') && !method.startsWith('is_')) {
      logger.error(`Error calling ${method}:`, e)
    }
  }
  return null
}

export async function initContract(
  publicKey: string,
  landlord: string,
  tenant: string,
  token: string,
  monthlyRent: bigint,
  depositAmount: bigint,
  totalMonths: number,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'init_contract', [
    StellarSdk.Address.fromString(landlord).toScVal(),
    StellarSdk.Address.fromString(tenant).toScVal(),
    StellarSdk.Address.fromString(token).toScVal(),
    StellarSdk.nativeToScVal(monthlyRent, { type: 'i128' }),
    StellarSdk.nativeToScVal(depositAmount, { type: 'i128' }),
    StellarSdk.nativeToScVal(totalMonths, { type: 'u32' })
  ], signFn)
}

export async function payDeposit(
  publicKey: string,
  amount: bigint,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'pay_deposit', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(amount, { type: 'i128' })
  ], signFn)
}

export async function activateContract(
  publicKey: string,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'activate_contract', [
    StellarSdk.Address.fromString(publicKey).toScVal()
  ], signFn)
}

export async function payRent(
  publicKey: string,
  amount: bigint,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'pay_rent', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(amount, { type: 'i128' })
  ], signFn)
}

export async function payRentWithLateFee(
  publicKey: string,
  amount: bigint,
  isLate: boolean,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'pay_rent_with_late_fee', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(amount, { type: 'i128' }),
    StellarSdk.nativeToScVal(isLate, { type: 'bool' })
  ], signFn)
}

export async function approveRentForMonth(
  publicKey: string,
  month: number,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'approve_rent_for_month', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(month, { type: 'u32' })
  ], signFn)
}

export async function settleDeposit(
  publicKey: string,
  landlordAmount: bigint,
  tenantAmount: bigint,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'settle_deposit', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(landlordAmount, { type: 'i128' }),
    StellarSdk.nativeToScVal(tenantAmount, { type: 'i128' })
  ], signFn)
}

export async function applyDiscount(
  publicKey: string,
  amount: bigint,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'apply_discount', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(amount, { type: 'i128' })
  ], signFn)
}

export async function setLateFeeRate(
  publicKey: string,
  rate: bigint,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'set_late_fee_rate', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(rate, { type: 'i128' })
  ], signFn)
}

// Tenant Transfer Functions
export async function initiateTenantTransfer(
  publicKey: string,
  newTenant: string,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'initiate_tenant_transfer', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.Address.fromString(newTenant).toScVal()
  ], signFn)
}

export async function acceptTenantTransfer(
  publicKey: string,
  depositAmount: bigint,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'accept_tenant_transfer', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(depositAmount, { type: 'i128' })
  ], signFn)
}

export async function cancelTenantTransfer(
  publicKey: string,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'cancel_tenant_transfer', [
    StellarSdk.Address.fromString(publicKey).toScVal()
  ], signFn)
}

// Contract Signing
export async function signContract(
  publicKey: string,
  contractHash: string,
  signFn: (xdr: string) => Promise<string>
) {
  // Convert string to Soroban String type using xdr
  const stringScVal = StellarSdk.xdr.ScVal.scvString(contractHash)
  
  return buildAndSubmit(publicKey, 'sign_contract', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    stringScVal
  ], signFn)
}

export interface ContractData {
  status: number | null
  currentMonth: number | null
  totalMonths: number | null
  monthlyRent: bigint | null
  depositAmount: bigint | null
  totalRentPaid: bigint | null
  depositLocked: boolean | null
  requiredRent: bigint | null
  landlord: string | null
  tenant: string | null
  // New fields
  tenantScore: number | null
  onTimePayments: number | null
  latePayments: number | null
  lateFeeRate: bigint | null
  totalLateFees: bigint | null
  isLandlordSigned: boolean | null
  isTenantSigned: boolean | null
  pendingNewTenant: string | null
  tenantBadges: string[] | null
  landlordBadges: string[] | null
  // Turkey-specific fields
  country: number | null // 0 = TR, 1 = Global
  cpiRate: number | null // basis points (2500 = 25%)
  pendingIncrease: { amount: bigint; percentage: number } | null
  increaseStatus: number | null // 0=none, 1=pending, 2=accepted, 3=rejected
  maxLegalRent: bigint | null
  // Eviction fields
  evictionRequested: boolean | null
  evictionReason: number | null
  disputeActive: boolean | null
  disputeCount: number | null
  // Protection scores
  tenantProtectionScore: number | null
  landlordProtectionScore: number | null
  legalIncreaseCount: number | null
  illegalIncreaseCount: number | null
}

export async function getContractData(publicKey: string): Promise<ContractData> {
  const [
    status,
    currentMonth,
    totalMonths,
    monthlyRent,
    depositAmount,
    totalRentPaid,
    depositLocked,
    requiredRent,
    landlord,
    tenant,
    tenantScore,
    onTimePayments,
    latePayments,
    lateFeeRate,
    totalLateFees,
    isLandlordSigned,
    isTenantSigned,
    pendingNewTenant,
    tenantBadges,
    landlordBadges,
    // Turkey-specific
    country,
    cpiRate,
    pendingIncrease,
    increaseStatus,
    maxLegalRent,
    evictionRequested,
    evictionReason,
    disputeActive,
    disputeCount,
    tenantProtectionScore,
    landlordProtectionScore,
    legalIncreaseCount,
    illegalIncreaseCount
  ] = await Promise.all([
    simulateCall(publicKey, 'get_status'),
    simulateCall(publicKey, 'get_current_month'),
    simulateCall(publicKey, 'get_total_months'),
    simulateCall(publicKey, 'get_monthly_rent'),
    simulateCall(publicKey, 'get_deposit_amount'),
    simulateCall(publicKey, 'get_total_rent_paid'),
    simulateCall(publicKey, 'is_deposit_locked'),
    simulateCall(publicKey, 'get_required_rent'),
    simulateCall(publicKey, 'get_landlord').catch(() => null),
    simulateCall(publicKey, 'get_tenant').catch(() => null),
    simulateCall(publicKey, 'get_tenant_score').catch(() => null),
    simulateCall(publicKey, 'get_on_time_payments').catch(() => null),
    simulateCall(publicKey, 'get_late_payments').catch(() => null),
    simulateCall(publicKey, 'get_late_fee_rate').catch(() => null),
    simulateCall(publicKey, 'get_total_late_fees').catch(() => null),
    simulateCall(publicKey, 'is_landlord_signed').catch(() => null),
    simulateCall(publicKey, 'is_tenant_signed').catch(() => null),
    simulateCall(publicKey, 'get_pending_new_tenant').catch(() => null),
    simulateCall(publicKey, 'get_tenant_badges').catch(() => null),
    simulateCall(publicKey, 'get_landlord_badges').catch(() => null),
    // Turkey-specific
    simulateCall(publicKey, 'get_country').catch(() => null),
    simulateCall(publicKey, 'get_cpi_rate').catch(() => null),
    simulateCall(publicKey, 'get_pending_increase').catch(() => null),
    simulateCall(publicKey, 'get_increase_status').catch(() => null),
    simulateCall(publicKey, 'get_max_legal_rent').catch(() => null),
    simulateCall(publicKey, 'is_eviction_requested').catch(() => null),
    simulateCall(publicKey, 'get_eviction_reason').catch(() => null),
    simulateCall(publicKey, 'is_dispute_active').catch(() => null),
    simulateCall(publicKey, 'get_dispute_count').catch(() => null),
    simulateCall(publicKey, 'get_tenant_protection_score').catch(() => null),
    simulateCall(publicKey, 'get_landlord_protection_score').catch(() => null),
    simulateCall(publicKey, 'get_legal_increase_count').catch(() => null),
    simulateCall(publicKey, 'get_illegal_increase_count').catch(() => null)
  ])

  const safeBigInt = (val: any): bigint | null => {
    if (val === null || val === undefined) return null
    try {
      return BigInt(val)
    } catch {
      return null
    }
  }

  // Parse pending increase tuple
  let parsedPendingIncrease: { amount: bigint; percentage: number } | null = null
  if (Array.isArray(pendingIncrease) && pendingIncrease.length >= 2) {
    parsedPendingIncrease = {
      amount: safeBigInt(pendingIncrease[0]) ?? BigInt(0),
      percentage: typeof pendingIncrease[1] === 'number' ? pendingIncrease[1] : 0
    }
  }

  return {
    status: typeof status === 'number' ? status : null,
    currentMonth: typeof currentMonth === 'number' ? currentMonth : null,
    totalMonths: typeof totalMonths === 'number' ? totalMonths : null,
    monthlyRent: safeBigInt(monthlyRent),
    depositAmount: safeBigInt(depositAmount),
    totalRentPaid: safeBigInt(totalRentPaid),
    depositLocked: typeof depositLocked === 'boolean' ? depositLocked : null,
    requiredRent: safeBigInt(requiredRent),
    landlord: typeof landlord === 'string' ? landlord : null,
    tenant: typeof tenant === 'string' ? tenant : null,
    tenantScore: typeof tenantScore === 'number' ? tenantScore : null,
    onTimePayments: typeof onTimePayments === 'number' ? onTimePayments : null,
    latePayments: typeof latePayments === 'number' ? latePayments : null,
    lateFeeRate: safeBigInt(lateFeeRate),
    totalLateFees: safeBigInt(totalLateFees),
    isLandlordSigned: isLandlordSigned === true,
    isTenantSigned: isTenantSigned === true,
    pendingNewTenant: typeof pendingNewTenant === 'string' ? pendingNewTenant : null,
    tenantBadges: Array.isArray(tenantBadges) ? tenantBadges : null,
    landlordBadges: Array.isArray(landlordBadges) ? landlordBadges : null,
    // Turkey-specific
    country: typeof country === 'number' ? country : null,
    cpiRate: typeof cpiRate === 'number' ? cpiRate : null,
    pendingIncrease: parsedPendingIncrease,
    increaseStatus: typeof increaseStatus === 'number' ? increaseStatus : null,
    maxLegalRent: safeBigInt(maxLegalRent),
    evictionRequested: typeof evictionRequested === 'boolean' ? evictionRequested : null,
    evictionReason: typeof evictionReason === 'number' ? evictionReason : null,
    disputeActive: typeof disputeActive === 'boolean' ? disputeActive : null,
    disputeCount: typeof disputeCount === 'number' ? disputeCount : null,
    tenantProtectionScore: typeof tenantProtectionScore === 'number' ? tenantProtectionScore : null,
    landlordProtectionScore: typeof landlordProtectionScore === 'number' ? landlordProtectionScore : null,
    legalIncreaseCount: typeof legalIncreaseCount === 'number' ? legalIncreaseCount : null,
    illegalIncreaseCount: typeof illegalIncreaseCount === 'number' ? illegalIncreaseCount : null
  }
}

export async function getRentStatusForMonth(publicKey: string, month: number) {
  try {
    const result = await simulateCall(publicKey, 'get_rent_status_for_month', [
      StellarSdk.nativeToScVal(month, { type: 'u32' })
    ])
    return result
  } catch {
    return null
  }
}

// ============ INFLATION/TÜFE MODULE ============

export async function updateInflation(
  publicKey: string,
  newRate: bigint,
  source: string,
  increaseType: number, // 0=None, 1=Fixed, 2=CPI, 3=Custom
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'update_inflation', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(newRate, { type: 'i128' }),
    StellarSdk.xdr.ScVal.scvString(source),
    StellarSdk.nativeToScVal(increaseType, { type: 'u32' })
  ], signFn)
}

export async function getInflationInfo(publicKey: string) {
  try {
    const result = await simulateCall(publicKey, 'get_inflation_info')
    return result
  } catch {
    return null
  }
}

// ============ ASSET INVENTORY MODULE ============

export async function addAsset(
  publicKey: string,
  name: string,
  ipfsHash: string,
  condition: number, // 0=Excellent, 1=Good, 2=Fair, 3=Poor
  value: bigint,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'add_asset', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.xdr.ScVal.scvString(name),
    StellarSdk.xdr.ScVal.scvString(ipfsHash),
    StellarSdk.nativeToScVal(condition, { type: 'u32' }),
    StellarSdk.nativeToScVal(value, { type: 'i128' })
  ], signFn)
}

export async function updateAssetCondition(
  publicKey: string,
  assetId: number,
  newCondition: number,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'update_asset_condition', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(assetId, { type: 'u32' }),
    StellarSdk.nativeToScVal(newCondition, { type: 'u32' })
  ], signFn)
}

export async function removeAsset(
  publicKey: string,
  assetId: number,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'remove_asset', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(assetId, { type: 'u32' })
  ], signFn)
}

export async function getAssetIds(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_asset_ids')
  } catch {
    return []
  }
}

export async function getAsset(publicKey: string, assetId: number) {
  try {
    return await simulateCall(publicKey, 'get_asset', [
      StellarSdk.nativeToScVal(assetId, { type: 'u32' })
    ])
  } catch {
    return null
  }
}

// ============ MAINTENANCE MODULE ============

export async function reportMaintenance(
  publicKey: string,
  ipfsHash: string,
  description: string,
  estimatedCost: bigint,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'report_maintenance', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.xdr.ScVal.scvString(ipfsHash),
    StellarSdk.xdr.ScVal.scvString(description),
    StellarSdk.nativeToScVal(estimatedCost, { type: 'i128' })
  ], signFn)
}

export async function approveMaintenance(
  publicKey: string,
  maintenanceId: number,
  applyDiscount: boolean,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'approve_maintenance', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(maintenanceId, { type: 'u32' }),
    StellarSdk.nativeToScVal(applyDiscount, { type: 'bool' })
  ], signFn)
}

export async function resolveMaintenance(
  publicKey: string,
  maintenanceId: number,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'resolve_maintenance', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(maintenanceId, { type: 'u32' })
  ], signFn)
}

export async function rejectMaintenance(
  publicKey: string,
  maintenanceId: number,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'reject_maintenance', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(maintenanceId, { type: 'u32' })
  ], signFn)
}

export async function getMaintenanceIds(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_maintenance_ids')
  } catch {
    return []
  }
}

export async function getMaintenance(publicKey: string, maintenanceId: number) {
  try {
    return await simulateCall(publicKey, 'get_maintenance', [
      StellarSdk.nativeToScVal(maintenanceId, { type: 'u32' })
    ])
  } catch {
    return null
  }
}

// ============ INVOICE MODULE ============

export async function createInvoice(
  publicKey: string,
  month: number,
  amount: bigint,
  ipfsHash: string,
  description: string,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'create_invoice', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(month, { type: 'u32' }),
    StellarSdk.nativeToScVal(amount, { type: 'i128' }),
    StellarSdk.xdr.ScVal.scvString(ipfsHash),
    StellarSdk.xdr.ScVal.scvString(description)
  ], signFn)
}

export async function payInvoice(
  publicKey: string,
  invoiceId: number,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'pay_invoice', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(invoiceId, { type: 'u32' })
  ], signFn)
}

export async function setAutopay(
  publicKey: string,
  enabled: boolean,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'set_autopay', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(enabled, { type: 'bool' })
  ], signFn)
}

export async function getInvoiceIds(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_invoice_ids')
  } catch {
    return []
  }
}

export async function getInvoice(publicKey: string, invoiceId: number) {
  try {
    return await simulateCall(publicKey, 'get_invoice', [
      StellarSdk.nativeToScVal(invoiceId, { type: 'u32' })
    ])
  } catch {
    return null
  }
}

export async function isAutopayEnabled(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'is_autopay_enabled')
  } catch {
    return false
  }
}

// ============ INSURANCE MODULE ============

export async function enableInsurance(
  publicKey: string,
  provider: string,
  premium: bigint,
  coverage: bigint,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'enable_insurance', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.xdr.ScVal.scvString(provider),
    StellarSdk.nativeToScVal(premium, { type: 'i128' }),
    StellarSdk.nativeToScVal(coverage, { type: 'i128' })
  ], signFn)
}

export async function disableInsurance(
  publicKey: string,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'disable_insurance', [
    StellarSdk.Address.fromString(publicKey).toScVal()
  ], signFn)
}

export async function fileInsuranceClaim(
  publicKey: string,
  claimAmount: bigint,
  claimReason: string,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'file_insurance_claim', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(claimAmount, { type: 'i128' }),
    StellarSdk.xdr.ScVal.scvString(claimReason)
  ], signFn)
}

export async function getInsuranceInfo(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_insurance_info')
  } catch {
    return null
  }
}

// ============ ROOM MODULE ============

export async function setRoomInfo(
  publicKey: string,
  roomId: number,
  description: string,
  isShared: boolean,
  sharedRatio: number,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'set_room_info', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(roomId, { type: 'u32' }),
    StellarSdk.xdr.ScVal.scvString(description),
    StellarSdk.nativeToScVal(isShared, { type: 'bool' }),
    StellarSdk.nativeToScVal(sharedRatio, { type: 'u32' })
  ], signFn)
}

export async function getRoomInfo(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_room_info')
  } catch {
    return null
  }
}

// ============ TURKEY: RENT INCREASE FUNCTIONS ============

export async function setCountry(
  publicKey: string,
  country: number, // 0 = TR, 1 = Global
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'set_country', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(country, { type: 'u32' })
  ], signFn)
}

export async function updateCpiRate(
  publicKey: string,
  rate: number, // basis points (2500 = 25%)
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'update_cpi_rate', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(rate, { type: 'u32' })
  ], signFn)
}

export async function proposeRentIncrease(
  publicKey: string,
  newRent: bigint,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'propose_rent_increase', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(newRent, { type: 'i128' })
  ], signFn)
}

export async function acceptRentIncrease(
  publicKey: string,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'accept_rent_increase', [
    StellarSdk.Address.fromString(publicKey).toScVal()
  ], signFn)
}

export async function rejectRentIncrease(
  publicKey: string,
  reason: number, // 0 = general, 1 = illegal
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'reject_rent_increase', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(reason, { type: 'u32' })
  ], signFn)
}

export async function checkIncreaseLegal(publicKey: string, newRent: bigint) {
  try {
    return await simulateCall(publicKey, 'check_increase_legal', [
      StellarSdk.nativeToScVal(newRent, { type: 'i128' })
    ])
  } catch {
    return null
  }
}

export async function getMaxLegalRent(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_max_legal_rent')
  } catch {
    return null
  }
}

// ============ EVICTION FUNCTIONS ============

export async function requestEviction(
  publicKey: string,
  reason: number, // 0=SelfUse, 1=Renov, 2=Sale, 3=Misuse, 4=NonPay
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'request_eviction', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(reason, { type: 'u32' })
  ], signFn)
}

export async function disputeEviction(
  publicKey: string,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'dispute_eviction', [
    StellarSdk.Address.fromString(publicKey).toScVal()
  ], signFn)
}

export async function resolveEviction(
  publicKey: string,
  tenantWins: boolean,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'resolve_eviction', [
    StellarSdk.Address.fromString(publicKey).toScVal(),
    StellarSdk.nativeToScVal(tenantWins, { type: 'bool' })
  ], signFn)
}

export async function cancelEviction(
  publicKey: string,
  signFn: (xdr: string) => Promise<string>
) {
  return buildAndSubmit(publicKey, 'cancel_eviction', [
    StellarSdk.Address.fromString(publicKey).toScVal()
  ], signFn)
}

// ============ VIEW FUNCTIONS FOR TURKEY FEATURES ============

export async function getCountry(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_country')
  } catch {
    return null
  }
}

export async function getCpiRate(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_cpi_rate')
  } catch {
    return null
  }
}

export async function getPendingIncrease(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_pending_increase')
  } catch {
    return null
  }
}

export async function getIncreaseStatus(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_increase_status')
  } catch {
    return null
  }
}

export async function isEvictionRequested(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'is_eviction_requested')
  } catch {
    return false
  }
}

export async function getEvictionReason(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_eviction_reason')
  } catch {
    return null
  }
}

export async function isDisputeActive(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'is_dispute_active')
  } catch {
    return false
  }
}

export async function getDisputeCount(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_dispute_count')
  } catch {
    return 0
  }
}

export async function getTenantProtectionScore(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_tenant_protection_score')
  } catch {
    return 100
  }
}

export async function getLandlordProtectionScore(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_landlord_protection_score')
  } catch {
    return 100
  }
}

export async function getLegalIncreaseCount(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_legal_increase_count')
  } catch {
    return 0
  }
}

export async function getIllegalIncreaseCount(publicKey: string) {
  try {
    return await simulateCall(publicKey, 'get_illegal_increase_count')
  } catch {
    return 0
  }
}
