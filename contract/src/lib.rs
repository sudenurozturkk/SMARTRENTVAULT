#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype, contracterror,
    token, Address, Env, symbol_short, Vec, String,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum RentError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    Unauthorized = 3,
    DepositAlreadyPaid = 4,
    DepositNotPaid = 5,
    InsufficientAmount = 6,
    InvalidAmount = 7,
    LeaseNotActive = 8,
    LeaseAlreadyTerminated = 9,
    NoRentToWithdraw = 10,
    InvalidMonthCount = 11,
    LeaseExpired = 12,
    RentAlreadyPaidForMonth = 14,
    RentNotPaidForMonth = 15,
    RentAlreadyApprovedForMonth = 16,
    DepositSumMismatch = 17,
    InvalidMonth = 18,
    RentAmountMismatch = 19,
    TransferPending = 20,
    NoTransferPending = 21,
    InvalidNewTenant = 22,
    // Turkey-specific errors
    IncreaseExceedsCPI = 23,    // Increase exceeds CPI limit
    IncreaseAlreadyPending = 24,
    NoIncreasePending = 25,
    EvictionPending = 26,
    NoEvictionPending = 27,
    DisputeActive = 28,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum ContractStatus {
    Draft = 0,
    Active = 1,
    Ended = 2,
    PendingTransfer = 3,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum RentPaymentStatus {
    Pending,
    Paid,
    Approved,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum BadgeType {
    Perfect,
    Respond,
    LongTerm,
    Early,
    Trusted,
}

// Eviction reasons (Turkish Obligations Law)
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum EvictRsn {
    SelfUse,     // Self-use
    Renov,       // Renovation
    Sale,        // Sale
    Misuse,      // Misuse
    NonPay,      // Non-payment
}

// Country code
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Country {
    TR,          // Turkey - CPI rules apply
    Global,      // Other - Free market
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Lndlrd,
    Tenant,
    Token,
    MRent,
    DepAmt,
    CurMth,
    TotMth,
    DepLck,
    NxtDsc,
    Status,
    TotPaid,
    Init,
    RSt(u32),
    RAmt(u32),
    LFRate,
    TotLF,
    RLF(u32),
    TSc,
    LSc,
    OnTime,
    Late,
    PndTen,
    PndDep,
    LSign,
    TSign,
    CHash,
    TBdg,
    LBdg,
    // Turkey-specific / Rent Increase
    Cntry,       // Country code
    CPIRate,     // Current CPI/TÜFE rate (basis points, e.g., 2400 = 24%)
    PndInc,      // Pending rent increase amount
    IncPct,      // Proposed increase percentage
    IncSt,       // Increase status: 0=none, 1=pending, 2=accepted, 3=rejected
    // Eviction system
    EvRsn,       // Eviction reason
    EvFlag,      // Eviction requested flag
    Dispute,     // Dispute active flag
    EvTime,      // Eviction request timestamp
    // Protection scores
    TProt,       // Tenant protection score
    LProt,       // Landlord protection score
    DispCnt,     // Dispute count
    LegalInc,    // Legal increase count
    IllegInc,    // Illegal increase attempts
}

// ============ State Helpers ============

fn is_initialized(env: &Env) -> bool {
    env.storage().instance().get(&DataKey::Init).unwrap_or(false)
}

fn set_initialized(env: &Env, value: bool) {
    env.storage().instance().set(&DataKey::Init, &value);
}

fn set_landlord(env: &Env, addr: &Address) {
    env.storage().instance().set(&DataKey::Lndlrd, addr);
}

fn get_landlord(env: &Env) -> Option<Address> {
    env.storage().instance().get(&DataKey::Lndlrd)
}

fn require_landlord(env: &Env) -> Result<Address, RentError> {
    get_landlord(env).ok_or(RentError::NotInitialized)
}

fn set_tenant(env: &Env, addr: &Address) {
    env.storage().instance().set(&DataKey::Tenant, addr);
}

fn get_tenant(env: &Env) -> Option<Address> {
    env.storage().instance().get(&DataKey::Tenant)
}

fn require_tenant(env: &Env) -> Result<Address, RentError> {
    get_tenant(env).ok_or(RentError::NotInitialized)
}

fn set_token(env: &Env, addr: &Address) {
    env.storage().instance().set(&DataKey::Token, addr);
}

fn require_token(env: &Env) -> Result<Address, RentError> {
    env.storage().instance().get(&DataKey::Token).ok_or(RentError::NotInitialized)
}

fn set_monthly_rent(env: &Env, amount: i128) {
    env.storage().instance().set(&DataKey::MRent, &amount);
}

fn get_monthly_rent(env: &Env) -> i128 {
    env.storage().instance().get(&DataKey::MRent).unwrap_or(0)
}

fn set_deposit_amount(env: &Env, amount: i128) {
    env.storage().instance().set(&DataKey::DepAmt, &amount);
}

fn get_deposit_amount(env: &Env) -> i128 {
    env.storage().instance().get(&DataKey::DepAmt).unwrap_or(0)
}

fn set_current_month(env: &Env, month: u32) {
    env.storage().instance().set(&DataKey::CurMth, &month);
}

fn get_current_month(env: &Env) -> u32 {
    env.storage().instance().get(&DataKey::CurMth).unwrap_or(0)
}

fn increment_current_month(env: &Env) -> u32 {
    let next = get_current_month(env) + 1;
    set_current_month(env, next);
    next
}

fn set_total_months(env: &Env, months: u32) {
    env.storage().instance().set(&DataKey::TotMth, &months);
}

fn get_total_months(env: &Env) -> u32 {
    env.storage().instance().get(&DataKey::TotMth).unwrap_or(12)
}

fn set_deposit_locked(env: &Env, locked: bool) {
    env.storage().instance().set(&DataKey::DepLck, &locked);
}

fn is_deposit_locked(env: &Env) -> bool {
    env.storage().instance().get(&DataKey::DepLck).unwrap_or(false)
}

fn set_next_rent_discount(env: &Env, discount: i128) {
    env.storage().instance().set(&DataKey::NxtDsc, &discount);
}

fn get_next_rent_discount(env: &Env) -> i128 {
    env.storage().instance().get(&DataKey::NxtDsc).unwrap_or(0)
}

fn consume_next_rent_discount(env: &Env) -> i128 {
    let discount = get_next_rent_discount(env);
    if discount > 0 { set_next_rent_discount(env, 0); }
    discount
}

fn set_contract_status(env: &Env, status: ContractStatus) {
    env.storage().instance().set(&DataKey::Status, &status);
}

fn get_contract_status(env: &Env) -> ContractStatus {
    env.storage().instance().get(&DataKey::Status).unwrap_or(ContractStatus::Draft)
}

fn is_contract_active(env: &Env) -> bool {
    get_contract_status(env) == ContractStatus::Active
}

fn is_contract_ended(env: &Env) -> bool {
    get_contract_status(env) == ContractStatus::Ended
}

fn is_contract_draft(env: &Env) -> bool {
    get_contract_status(env) == ContractStatus::Draft
}

fn set_total_rent_paid(env: &Env, amount: i128) {
    env.storage().instance().set(&DataKey::TotPaid, &amount);
}

fn get_total_rent_paid(env: &Env) -> i128 {
    env.storage().instance().get(&DataKey::TotPaid).unwrap_or(0)
}

fn add_to_total_rent_paid(env: &Env, amount: i128) {
    set_total_rent_paid(env, get_total_rent_paid(env) + amount);
}

fn set_rent_status(env: &Env, month: u32, status: RentPaymentStatus) {
    env.storage().instance().set(&DataKey::RSt(month), &status);
}

fn get_rent_status(env: &Env, month: u32) -> RentPaymentStatus {
    env.storage().instance().get(&DataKey::RSt(month)).unwrap_or(RentPaymentStatus::Pending)
}

fn set_rent_paid_amount(env: &Env, month: u32, amount: i128) {
    env.storage().instance().set(&DataKey::RAmt(month), &amount);
}

fn get_rent_paid_amount(env: &Env, month: u32) -> i128 {
    env.storage().instance().get(&DataKey::RAmt(month)).unwrap_or(0)
}

fn is_lease_expired(env: &Env) -> bool {
    get_current_month(env) >= get_total_months(env)
}

fn get_remaining_months(env: &Env) -> u32 {
    let current = get_current_month(env);
    let total = get_total_months(env);
    if current >= total { 0 } else { total - current }
}

// ============ Late Fee Helpers ============

fn set_late_fee_rate(env: &Env, rate: i128) {
    env.storage().instance().set(&DataKey::LFRate, &rate);
}

fn get_late_fee_rate(env: &Env) -> i128 {
    env.storage().instance().get(&DataKey::LFRate).unwrap_or(0)
}

fn add_late_fee(env: &Env, month: u32, fee: i128) {
    env.storage().instance().set(&DataKey::RLF(month), &fee);
    let total: i128 = env.storage().instance().get(&DataKey::TotLF).unwrap_or(0);
    env.storage().instance().set(&DataKey::TotLF, &(total + fee));
}

fn get_total_late_fees(env: &Env) -> i128 {
    env.storage().instance().get(&DataKey::TotLF).unwrap_or(0)
}

// ============ RentScore Helpers ============

fn get_tenant_score(env: &Env) -> i32 {
    env.storage().instance().get(&DataKey::TSc).unwrap_or(100)
}

fn set_tenant_score(env: &Env, score: i32) {
    let clamped = if score > 150 { 150 } else if score < 0 { 0 } else { score };
    env.storage().instance().set(&DataKey::TSc, &clamped);
}

fn add_on_time_payment(env: &Env) {
    let count: u32 = env.storage().instance().get(&DataKey::OnTime).unwrap_or(0);
    env.storage().instance().set(&DataKey::OnTime, &(count + 1));
    set_tenant_score(env, get_tenant_score(env) + 3);
}

fn add_late_payment(env: &Env) {
    let count: u32 = env.storage().instance().get(&DataKey::Late).unwrap_or(0);
    env.storage().instance().set(&DataKey::Late, &(count + 1));
    set_tenant_score(env, get_tenant_score(env) - 5);
}

fn get_on_time_payments(env: &Env) -> u32 {
    env.storage().instance().get(&DataKey::OnTime).unwrap_or(0)
}

fn get_late_payments(env: &Env) -> u32 {
    env.storage().instance().get(&DataKey::Late).unwrap_or(0)
}

// ============ Tenant Transfer Helpers ============

fn set_pending_new_tenant(env: &Env, addr: &Address) {
    env.storage().instance().set(&DataKey::PndTen, addr);
}

fn get_pending_new_tenant(env: &Env) -> Option<Address> {
    env.storage().instance().get(&DataKey::PndTen)
}

fn clear_pending_transfer(env: &Env) {
    env.storage().instance().remove(&DataKey::PndTen);
    env.storage().instance().remove(&DataKey::PndDep);
}

// ============ Signature Helpers ============

fn set_landlord_signed(env: &Env, signed: bool) {
    env.storage().instance().set(&DataKey::LSign, &signed);
}

fn is_landlord_signed(env: &Env) -> bool {
    env.storage().instance().get(&DataKey::LSign).unwrap_or(false)
}

fn set_tenant_signed(env: &Env, signed: bool) {
    env.storage().instance().set(&DataKey::TSign, &signed);
}

fn is_tenant_signed(env: &Env) -> bool {
    env.storage().instance().get(&DataKey::TSign).unwrap_or(false)
}

fn set_contract_hash(env: &Env, hash: &String) {
    env.storage().instance().set(&DataKey::CHash, hash);
}

fn get_contract_hash(env: &Env) -> Option<String> {
    env.storage().instance().get(&DataKey::CHash)
}

// ============ Badge Helpers ============

fn add_tenant_badge(env: &Env, badge: BadgeType) {
    let mut badges: Vec<BadgeType> = env.storage().instance()
        .get(&DataKey::TBdg)
        .unwrap_or(Vec::new(env));
    
    let mut exists = false;
    for i in 0..badges.len() {
        if badges.get(i) == Some(badge) {
            exists = true;
            break;
        }
    }
    
    if !exists {
        badges.push_back(badge);
        env.storage().instance().set(&DataKey::TBdg, &badges);
    }
}

fn add_landlord_badge(env: &Env, badge: BadgeType) {
    let mut badges: Vec<BadgeType> = env.storage().instance()
        .get(&DataKey::LBdg)
        .unwrap_or(Vec::new(env));
    
    let mut exists = false;
    for i in 0..badges.len() {
        if badges.get(i) == Some(badge) {
            exists = true;
            break;
        }
    }
    
    if !exists {
        badges.push_back(badge);
        env.storage().instance().set(&DataKey::LBdg, &badges);
    }
}

fn get_tenant_badges(env: &Env) -> Vec<BadgeType> {
    env.storage().instance().get(&DataKey::TBdg).unwrap_or(Vec::new(env))
}

fn get_landlord_badges(env: &Env) -> Vec<BadgeType> {
    env.storage().instance().get(&DataKey::LBdg).unwrap_or(Vec::new(env))
}

// ============ Turkey-Specific Helpers ============

fn set_country(env: &Env, country: Country) {
    env.storage().instance().set(&DataKey::Cntry, &country);
}

fn get_country(env: &Env) -> Country {
    env.storage().instance().get(&DataKey::Cntry).unwrap_or(Country::Global)
}

fn set_cpi_rate(env: &Env, rate: u32) {
    env.storage().instance().set(&DataKey::CPIRate, &rate);
}

fn get_cpi_rate(env: &Env) -> u32 {
    env.storage().instance().get(&DataKey::CPIRate).unwrap_or(2500) // Default 25%
}

fn set_pending_increase(env: &Env, amount: i128, percentage: u32) {
    env.storage().instance().set(&DataKey::PndInc, &amount);
    env.storage().instance().set(&DataKey::IncPct, &percentage);
    env.storage().instance().set(&DataKey::IncSt, &1u32); // Pending
}

fn get_pending_increase(env: &Env) -> (i128, u32) {
    let amount: i128 = env.storage().instance().get(&DataKey::PndInc).unwrap_or(0);
    let pct: u32 = env.storage().instance().get(&DataKey::IncPct).unwrap_or(0);
    (amount, pct)
}

fn get_increase_status(env: &Env) -> u32 {
    env.storage().instance().get(&DataKey::IncSt).unwrap_or(0)
}

fn set_increase_status(env: &Env, status: u32) {
    env.storage().instance().set(&DataKey::IncSt, &status);
}

fn clear_pending_increase(env: &Env) {
    env.storage().instance().remove(&DataKey::PndInc);
    env.storage().instance().remove(&DataKey::IncPct);
    env.storage().instance().set(&DataKey::IncSt, &0u32);
}

// ============ Eviction Helpers ============

fn set_eviction_request(env: &Env, reason: EvictRsn) {
    env.storage().instance().set(&DataKey::EvRsn, &reason);
    env.storage().instance().set(&DataKey::EvFlag, &true);
    env.storage().instance().set(&DataKey::EvTime, &env.ledger().timestamp());
}

fn get_eviction_reason(env: &Env) -> Option<EvictRsn> {
    env.storage().instance().get(&DataKey::EvRsn)
}

fn is_eviction_requested(env: &Env) -> bool {
    env.storage().instance().get(&DataKey::EvFlag).unwrap_or(false)
}

fn clear_eviction(env: &Env) {
    env.storage().instance().remove(&DataKey::EvRsn);
    env.storage().instance().set(&DataKey::EvFlag, &false);
    env.storage().instance().remove(&DataKey::EvTime);
}

fn set_dispute_active(env: &Env, active: bool) {
    env.storage().instance().set(&DataKey::Dispute, &active);
    if active {
        let count: u32 = env.storage().instance().get(&DataKey::DispCnt).unwrap_or(0);
        env.storage().instance().set(&DataKey::DispCnt, &(count + 1));
    }
}

fn is_dispute_active(env: &Env) -> bool {
    env.storage().instance().get(&DataKey::Dispute).unwrap_or(false)
}

fn get_dispute_count(env: &Env) -> u32 {
    env.storage().instance().get(&DataKey::DispCnt).unwrap_or(0)
}

// ============ Protection Score Helpers ============

fn get_tenant_protection_score(env: &Env) -> u32 {
    // Base 100, affected by:
    // +10 for each on-time payment
    // -20 for each dispute
    // -30 for illegal increase attempts against them
    let on_time = get_on_time_payments(env) as i32;
    let disputes = get_dispute_count(env) as i32;
    let illegal = get_illegal_increase_count(env) as i32;
    
    let score = 100 + (on_time * 5) - (disputes * 10) + (illegal * 10); // illegal increases = tenant protected
    if score > 150 { 150 } else if score < 0 { 0 } else { score as u32 }
}

fn get_landlord_protection_score(env: &Env) -> u32 {
    // Base 100, affected by:
    // +5 for each legal increase
    // -30 for each illegal increase attempt
    // -20 for each dispute
    let legal = get_legal_increase_count(env) as i32;
    let illegal = get_illegal_increase_count(env) as i32;
    let disputes = get_dispute_count(env) as i32;
    
    let score = 100 + (legal * 5) - (illegal * 30) - (disputes * 20);
    if score > 150 { 150 } else if score < 0 { 0 } else { score as u32 }
}

fn add_legal_increase(env: &Env) {
    let count: u32 = env.storage().instance().get(&DataKey::LegalInc).unwrap_or(0);
    env.storage().instance().set(&DataKey::LegalInc, &(count + 1));
}

fn add_illegal_increase_attempt(env: &Env) {
    let count: u32 = env.storage().instance().get(&DataKey::IllegInc).unwrap_or(0);
    env.storage().instance().set(&DataKey::IllegInc, &(count + 1));
}

fn get_legal_increase_count(env: &Env) -> u32 {
    env.storage().instance().get(&DataKey::LegalInc).unwrap_or(0)
}

fn get_illegal_increase_count(env: &Env) -> u32 {
    env.storage().instance().get(&DataKey::IllegInc).unwrap_or(0)
}

fn check_and_award_badges(env: &Env) {
    let on_time = get_on_time_payments(env);
    let current_month = get_current_month(env);
    
    if on_time >= 6 && get_late_payments(env) == 0 {
        add_tenant_badge(env, BadgeType::Perfect);
    }
    
    if current_month >= 12 {
        add_tenant_badge(env, BadgeType::LongTerm);
    }
    
    if on_time >= 1 {
        add_tenant_badge(env, BadgeType::Early);
    }
}

#[contract]
pub struct RentContract;

#[contractimpl]
impl RentContract {
    pub fn init_contract(
        env: Env,
        landlord: Address,
        tenant: Address,
        token: Address,
        monthly_rent: i128,
        deposit_amount: i128,
        total_months: u32,
    ) -> Result<(), RentError> {
        if is_initialized(&env) { return Err(RentError::AlreadyInitialized); }
        if monthly_rent <= 0 || deposit_amount < 0 { return Err(RentError::InvalidAmount); }
        if total_months == 0 || total_months > 120 { return Err(RentError::InvalidMonthCount); }

        set_landlord(&env, &landlord);
        set_tenant(&env, &tenant);
        set_token(&env, &token);
        set_monthly_rent(&env, monthly_rent);
        set_deposit_amount(&env, deposit_amount);
        set_total_months(&env, total_months);
        set_current_month(&env, 0);
        set_deposit_locked(&env, false);
        set_next_rent_discount(&env, 0);
        set_contract_status(&env, ContractStatus::Draft);
        set_total_rent_paid(&env, 0);
        set_late_fee_rate(&env, 5);
        set_tenant_score(&env, 100);
        set_country(&env, Country::Global); // Default: Global (no CPI limits)
        set_cpi_rate(&env, 2500); // Default 25% for Turkey
        set_initialized(&env, true);

        env.events().publish((symbol_short!("init"),), (landlord, tenant, monthly_rent, deposit_amount, total_months));
        Ok(())
    }

    /// Set country for rent increase rules
    /// TR = Turkey (TÜFE/CPI limits apply)
    /// Global = Free market (no limits)
    pub fn set_country(env: Env, caller: Address, country: Country) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        let landlord = require_landlord(&env)?;
        if caller != landlord { return Err(RentError::Unauthorized); }
        caller.require_auth();
        
        set_country(&env, country);
        env.events().publish((symbol_short!("country"),), country);
        Ok(())
    }

    /// Update CPI/TÜFE rate (basis points: 2500 = 25%)
    /// In production, this would be called by an oracle
    pub fn update_cpi_rate(env: Env, caller: Address, rate: u32) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        let landlord = require_landlord(&env)?;
        if caller != landlord { return Err(RentError::Unauthorized); }
        caller.require_auth();
        
        set_cpi_rate(&env, rate);
        env.events().publish((symbol_short!("cpi"),), rate);
        Ok(())
    }

    pub fn pay_deposit(env: Env, caller: Address, amount: i128) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        let tenant = require_tenant(&env)?;
        if caller != tenant { return Err(RentError::Unauthorized); }
        caller.require_auth();
        if is_deposit_locked(&env) { return Err(RentError::DepositAlreadyPaid); }
        let required = get_deposit_amount(&env);
        if amount < required { return Err(RentError::InsufficientAmount); }

        let token_addr = require_token(&env)?;
        token::Client::new(&env, &token_addr).transfer(&caller, &env.current_contract_address(), &required);
        set_deposit_locked(&env, true);

        env.events().publish((symbol_short!("deposit"),), required);
        Ok(())
    }

    pub fn activate_contract(env: Env, caller: Address) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if !is_deposit_locked(&env) { return Err(RentError::DepositNotPaid); }
        if !is_contract_draft(&env) { return Err(RentError::LeaseNotActive); }
        let landlord = require_landlord(&env)?;
        let tenant = require_tenant(&env)?;
        if caller != landlord && caller != tenant { return Err(RentError::Unauthorized); }
        caller.require_auth();

        set_contract_status(&env, ContractStatus::Active);
        env.events().publish((symbol_short!("activate"),), ());
        Ok(())
    }

    pub fn pay_rent(env: Env, caller: Address, amount: i128) -> Result<u32, RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if !is_contract_active(&env) { return Err(RentError::LeaseNotActive); }
        if is_lease_expired(&env) { return Err(RentError::LeaseExpired); }
        let tenant = require_tenant(&env)?;
        if caller != tenant { return Err(RentError::Unauthorized); }
        caller.require_auth();

        let next_month = get_current_month(&env) + 1;
        if get_rent_status(&env, next_month) != RentPaymentStatus::Pending {
            return Err(RentError::RentAlreadyPaidForMonth);
        }

        let monthly_rent = get_monthly_rent(&env);
        let discount = consume_next_rent_discount(&env);
        let required = if discount >= monthly_rent { 0 } else { monthly_rent - discount };
        if amount != required { return Err(RentError::RentAmountMismatch); }

        if required > 0 {
            let token_addr = require_token(&env)?;
            token::Client::new(&env, &token_addr).transfer(&caller, &env.current_contract_address(), &required);
        }

        let new_month = increment_current_month(&env);
        add_to_total_rent_paid(&env, required);
        set_rent_status(&env, new_month, RentPaymentStatus::Paid);
        set_rent_paid_amount(&env, new_month, required);
        
        add_on_time_payment(&env);
        check_and_award_badges(&env);

        env.events().publish((symbol_short!("rent"),), (new_month, required, discount));
        Ok(new_month)
    }

    pub fn pay_rent_with_late_fee(env: Env, caller: Address, amount: i128, is_late: bool) -> Result<u32, RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if !is_contract_active(&env) { return Err(RentError::LeaseNotActive); }
        if is_lease_expired(&env) { return Err(RentError::LeaseExpired); }
        let tenant = require_tenant(&env)?;
        if caller != tenant { return Err(RentError::Unauthorized); }
        caller.require_auth();

        let next_month = get_current_month(&env) + 1;
        if get_rent_status(&env, next_month) != RentPaymentStatus::Pending {
            return Err(RentError::RentAlreadyPaidForMonth);
        }

        let monthly_rent = get_monthly_rent(&env);
        let discount = consume_next_rent_discount(&env);
        let base_rent = if discount >= monthly_rent { 0 } else { monthly_rent - discount };
        
        let late_fee = if is_late {
            let rate = get_late_fee_rate(&env);
            (base_rent * rate) / 100
        } else {
            0
        };
        
        let total_required = base_rent + late_fee;
        if amount != total_required { return Err(RentError::RentAmountMismatch); }

        if total_required > 0 {
            let token_addr = require_token(&env)?;
            token::Client::new(&env, &token_addr).transfer(&caller, &env.current_contract_address(), &total_required);
        }

        let new_month = increment_current_month(&env);
        add_to_total_rent_paid(&env, total_required);
        set_rent_status(&env, new_month, RentPaymentStatus::Paid);
        set_rent_paid_amount(&env, new_month, total_required);
        
        if late_fee > 0 {
            add_late_fee(&env, new_month, late_fee);
            add_late_payment(&env);
        } else {
            add_on_time_payment(&env);
        }
        
        check_and_award_badges(&env);

        env.events().publish((symbol_short!("rent"),), (new_month, total_required, late_fee));
        Ok(new_month)
    }

    pub fn approve_rent_for_month(env: Env, caller: Address, month: u32) -> Result<i128, RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if !is_contract_active(&env) { return Err(RentError::LeaseNotActive); }
        let landlord = require_landlord(&env)?;
        if caller != landlord { return Err(RentError::Unauthorized); }
        caller.require_auth();

        let current = get_current_month(&env);
        if month == 0 || month > current { return Err(RentError::InvalidMonth); }

        match get_rent_status(&env, month) {
            RentPaymentStatus::Pending => return Err(RentError::RentNotPaidForMonth),
            RentPaymentStatus::Approved => return Err(RentError::RentAlreadyApprovedForMonth),
            RentPaymentStatus::Paid => {}
        }

        let amount = get_rent_paid_amount(&env, month);
        if amount > 0 {
            let token_addr = require_token(&env)?;
            token::Client::new(&env, &token_addr).transfer(&env.current_contract_address(), &landlord, &amount);
        }

        set_rent_status(&env, month, RentPaymentStatus::Approved);
        add_landlord_badge(&env, BadgeType::Respond);
        
        env.events().publish((symbol_short!("approve"),), (month, amount));
        Ok(amount)
    }

    pub fn settle_deposit(env: Env, caller: Address, landlord_amount: i128, tenant_amount: i128) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if is_contract_ended(&env) { return Err(RentError::LeaseAlreadyTerminated); }
        let landlord = require_landlord(&env)?;
        if caller != landlord { return Err(RentError::Unauthorized); }
        caller.require_auth();
        if landlord_amount < 0 || tenant_amount < 0 { return Err(RentError::InvalidAmount); }
        let deposit = get_deposit_amount(&env);
        if landlord_amount + tenant_amount != deposit { return Err(RentError::DepositSumMismatch); }

        let tenant = require_tenant(&env)?;
        let token_addr = require_token(&env)?;
        let token_client = token::Client::new(&env, &token_addr);

        if landlord_amount > 0 {
            token_client.transfer(&env.current_contract_address(), &landlord, &landlord_amount);
        }
        if tenant_amount > 0 {
            token_client.transfer(&env.current_contract_address(), &tenant, &tenant_amount);
        }

        set_contract_status(&env, ContractStatus::Ended);
        set_deposit_locked(&env, false);
        
        add_tenant_badge(&env, BadgeType::Trusted);
        add_landlord_badge(&env, BadgeType::Trusted);

        env.events().publish((symbol_short!("settle"),), (landlord_amount, tenant_amount));
        Ok(())
    }

    pub fn apply_discount(env: Env, caller: Address, amount: i128) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if amount < 0 { return Err(RentError::InvalidAmount); }
        let landlord = require_landlord(&env)?;
        if caller != landlord { return Err(RentError::Unauthorized); }
        caller.require_auth();

        set_next_rent_discount(&env, get_next_rent_discount(&env) + amount);
        env.events().publish((symbol_short!("discount"),), amount);
        Ok(())
    }

    pub fn set_late_fee_rate(env: Env, caller: Address, rate: i128) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if rate < 0 || rate > 50 { return Err(RentError::InvalidAmount); }
        let landlord = require_landlord(&env)?;
        if caller != landlord { return Err(RentError::Unauthorized); }
        caller.require_auth();

        set_late_fee_rate(&env, rate);
        env.events().publish((symbol_short!("latefee"),), rate);
        Ok(())
    }

    // ============ TURKEY: RENT INCREASE SYSTEM ============

    /// Landlord proposes a rent increase
    /// For Turkey: Must not exceed CPI rate
    /// Returns: (is_legal, max_allowed_percentage, proposed_percentage)
    pub fn propose_rent_increase(env: Env, caller: Address, new_rent: i128) -> Result<(bool, u32, u32), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if !is_contract_active(&env) { return Err(RentError::LeaseNotActive); }
        if get_increase_status(&env) == 1 { return Err(RentError::IncreaseAlreadyPending); }
        
        let landlord = require_landlord(&env)?;
        if caller != landlord { return Err(RentError::Unauthorized); }
        caller.require_auth();
        
        let current_rent = get_monthly_rent(&env);
        if new_rent <= current_rent { return Err(RentError::InvalidAmount); }
        
        // Calculate increase percentage (basis points)
        let increase_amount = new_rent - current_rent;
        let increase_pct = ((increase_amount * 10000) / current_rent) as u32;
        
        let country = get_country(&env);
        let cpi_rate = get_cpi_rate(&env);
        
        let is_legal = match country {
            Country::TR => increase_pct <= cpi_rate,
            Country::Global => true, // No limit
        };
        
        if !is_legal {
            // Record illegal attempt
            add_illegal_increase_attempt(&env);
            env.events().publish((symbol_short!("illegal"),), (increase_pct, cpi_rate));
        }
        
        // Store pending increase
        set_pending_increase(&env, new_rent, increase_pct);
        
        env.events().publish((symbol_short!("incprop"),), (new_rent, increase_pct, is_legal));
        Ok((is_legal, cpi_rate, increase_pct))
    }

    /// Tenant accepts the rent increase
    pub fn accept_rent_increase(env: Env, caller: Address) -> Result<i128, RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if get_increase_status(&env) != 1 { return Err(RentError::NoIncreasePending); }
        
        let tenant = require_tenant(&env)?;
        if caller != tenant { return Err(RentError::Unauthorized); }
        caller.require_auth();
        
        let (new_rent, _pct) = get_pending_increase(&env);
        
        // Apply the increase
        set_monthly_rent(&env, new_rent);
        set_increase_status(&env, 2); // Accepted
        add_legal_increase(&env);
        
        env.events().publish((symbol_short!("incacc"),), new_rent);
        Ok(new_rent)
    }

    /// Tenant rejects the rent increase (especially if illegal in Turkey)
    pub fn reject_rent_increase(env: Env, caller: Address, reason: u32) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if get_increase_status(&env) != 1 { return Err(RentError::NoIncreasePending); }
        
        let tenant = require_tenant(&env)?;
        if caller != tenant { return Err(RentError::Unauthorized); }
        caller.require_auth();
        
        // reason: 0 = general rejection, 1 = illegal (exceeds CPI)
        set_increase_status(&env, 3); // Rejected
        
        if reason == 1 {
            // Illegal increase rejection - this is recorded
            env.events().publish((symbol_short!("increj"),), (symbol_short!("illegal"),));
        } else {
            env.events().publish((symbol_short!("increj"),), (symbol_short!("general"),));
        }
        
        clear_pending_increase(&env);
        Ok(())
    }

    // ============ TURKEY: EVICTION PROTECTION SYSTEM ============

    /// Landlord requests eviction with a reason
    pub fn request_eviction(env: Env, caller: Address, reason: EvictRsn) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if !is_contract_active(&env) { return Err(RentError::LeaseNotActive); }
        if is_eviction_requested(&env) { return Err(RentError::EvictionPending); }
        
        let landlord = require_landlord(&env)?;
        if caller != landlord { return Err(RentError::Unauthorized); }
        caller.require_auth();
        
        set_eviction_request(&env, reason);
        
        env.events().publish((symbol_short!("evict"),), reason);
        Ok(())
    }

    /// Tenant disputes the eviction request
    pub fn dispute_eviction(env: Env, caller: Address) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if !is_eviction_requested(&env) { return Err(RentError::NoEvictionPending); }
        
        let tenant = require_tenant(&env)?;
        if caller != tenant { return Err(RentError::Unauthorized); }
        caller.require_auth();
        
        set_dispute_active(&env, true);
        
        env.events().publish((symbol_short!("dispute"),), ());
        Ok(())
    }

    /// Resolve eviction (by landlord after dispute resolution)
    pub fn resolve_eviction(env: Env, caller: Address, tenant_wins: bool) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if !is_eviction_requested(&env) { return Err(RentError::NoEvictionPending); }
        
        let landlord = require_landlord(&env)?;
        if caller != landlord { return Err(RentError::Unauthorized); }
        caller.require_auth();
        
        if tenant_wins {
            // Tenant wins - eviction cancelled, dispute resolved
            clear_eviction(&env);
            set_dispute_active(&env, false);
            // Boost tenant protection score (handled in get_tenant_protection_score)
            env.events().publish((symbol_short!("evres"),), (symbol_short!("tenant"),));
        } else {
            // Landlord wins - proceed with eviction
            set_dispute_active(&env, false);
            // Note: Actual eviction would require settle_deposit to be called
            env.events().publish((symbol_short!("evres"),), (symbol_short!("lndlrd"),));
        }
        
        Ok(())
    }

    /// Cancel eviction request (by landlord)
    pub fn cancel_eviction(env: Env, caller: Address) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if !is_eviction_requested(&env) { return Err(RentError::NoEvictionPending); }
        
        let landlord = require_landlord(&env)?;
        if caller != landlord { return Err(RentError::Unauthorized); }
        caller.require_auth();
        
        clear_eviction(&env);
        set_dispute_active(&env, false);
        
        env.events().publish((symbol_short!("evcanc"),), ());
        Ok(())
    }

    // ============ TENANT TRANSFER ============

    pub fn initiate_tenant_transfer(env: Env, caller: Address, new_tenant: Address) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if !is_contract_active(&env) { return Err(RentError::LeaseNotActive); }
        let landlord = require_landlord(&env)?;
        if caller != landlord { return Err(RentError::Unauthorized); }
        caller.require_auth();
        
        let current_tenant = require_tenant(&env)?;
        if new_tenant == current_tenant { return Err(RentError::InvalidNewTenant); }

        set_pending_new_tenant(&env, &new_tenant);
        set_contract_status(&env, ContractStatus::PendingTransfer);
        
        env.events().publish((symbol_short!("transfer"),), (current_tenant, new_tenant.clone()));
        Ok(())
    }

    pub fn accept_tenant_transfer(env: Env, caller: Address, deposit_amount: i128) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if get_contract_status(&env) != ContractStatus::PendingTransfer {
            return Err(RentError::NoTransferPending);
        }
        
        let new_tenant = get_pending_new_tenant(&env).ok_or(RentError::NoTransferPending)?;
        if caller != new_tenant { return Err(RentError::Unauthorized); }
        caller.require_auth();
        
        let required_deposit = get_deposit_amount(&env);
        if deposit_amount < required_deposit { return Err(RentError::InsufficientAmount); }

        let token_addr = require_token(&env)?;
        let token_client = token::Client::new(&env, &token_addr);
        token_client.transfer(&caller, &env.current_contract_address(), &required_deposit);

        let old_tenant = require_tenant(&env)?;
        token_client.transfer(&env.current_contract_address(), &old_tenant, &required_deposit);

        set_tenant(&env, &new_tenant);
        clear_pending_transfer(&env);
        set_contract_status(&env, ContractStatus::Active);
        set_tenant_score(&env, 100);
        
        env.events().publish((symbol_short!("switched"),), new_tenant);
        Ok(())
    }

    pub fn cancel_tenant_transfer(env: Env, caller: Address) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        if get_contract_status(&env) != ContractStatus::PendingTransfer {
            return Err(RentError::NoTransferPending);
        }
        
        let landlord = require_landlord(&env)?;
        if caller != landlord { return Err(RentError::Unauthorized); }
        caller.require_auth();

        clear_pending_transfer(&env);
        set_contract_status(&env, ContractStatus::Active);
        
        env.events().publish((symbol_short!("cancel"),), ());
        Ok(())
    }

    // ============ ON-CHAIN SIGNATURES ============

    pub fn sign_contract(env: Env, caller: Address, contract_hash: String) -> Result<(), RentError> {
        if !is_initialized(&env) { return Err(RentError::NotInitialized); }
        caller.require_auth();
        
        let landlord = require_landlord(&env)?;
        let tenant = require_tenant(&env)?;
        
        if get_contract_hash(&env).is_none() {
            set_contract_hash(&env, &contract_hash);
        }
        
        // If landlord and tenant are the same address, sign both
        if landlord == tenant && caller == landlord {
            set_landlord_signed(&env, true);
            set_tenant_signed(&env, true);
            env.events().publish((symbol_short!("signed"),), (caller.clone(), symbol_short!("both")));
        } else if caller == landlord {
            set_landlord_signed(&env, true);
            env.events().publish((symbol_short!("signed"),), (caller.clone(), symbol_short!("landlord")));
        } else if caller == tenant {
            set_tenant_signed(&env, true);
            env.events().publish((symbol_short!("signed"),), (caller.clone(), symbol_short!("tenant")));
        } else {
            return Err(RentError::Unauthorized);
        }
        
        Ok(())
    }

    // ============ VIEW FUNCTIONS ============

    pub fn get_landlord(env: Env) -> Result<Address, RentError> { require_landlord(&env) }
    pub fn get_tenant(env: Env) -> Result<Address, RentError> { require_tenant(&env) }
    pub fn get_monthly_rent(env: Env) -> i128 { get_monthly_rent(&env) }
    pub fn get_deposit_amount(env: Env) -> i128 { get_deposit_amount(&env) }
    pub fn get_current_month(env: Env) -> u32 { get_current_month(&env) }
    pub fn get_total_months(env: Env) -> u32 { get_total_months(&env) }
    pub fn get_remaining_months(env: Env) -> u32 { get_remaining_months(&env) }
    pub fn is_deposit_locked(env: Env) -> bool { is_deposit_locked(&env) }
    pub fn get_next_discount(env: Env) -> i128 { get_next_rent_discount(&env) }
    pub fn get_status(env: Env) -> ContractStatus { get_contract_status(&env) }
    pub fn get_total_rent_paid(env: Env) -> i128 { get_total_rent_paid(&env) }
    pub fn is_active(env: Env) -> bool { is_contract_active(&env) }
    pub fn get_rent_status_for_month(env: Env, month: u32) -> RentPaymentStatus { get_rent_status(&env, month) }
    pub fn get_rent_amount_for_month(env: Env, month: u32) -> i128 { get_rent_paid_amount(&env, month) }
    pub fn get_required_rent(env: Env) -> i128 {
        let rent = get_monthly_rent(&env);
        let discount = get_next_rent_discount(&env);
        if discount >= rent { 0 } else { rent - discount }
    }
    pub fn get_balance(env: Env) -> Result<i128, RentError> {
        let token_addr = require_token(&env)?;
        Ok(token::Client::new(&env, &token_addr).balance(&env.current_contract_address()))
    }
    
    pub fn get_late_fee_rate(env: Env) -> i128 { get_late_fee_rate(&env) }
    pub fn get_total_late_fees(env: Env) -> i128 { get_total_late_fees(&env) }
    pub fn get_tenant_score(env: Env) -> i32 { get_tenant_score(&env) }
    pub fn get_on_time_payments(env: Env) -> u32 { get_on_time_payments(&env) }
    pub fn get_late_payments(env: Env) -> u32 { get_late_payments(&env) }
    pub fn get_tenant_badges(env: Env) -> Vec<BadgeType> { get_tenant_badges(&env) }
    pub fn get_landlord_badges(env: Env) -> Vec<BadgeType> { get_landlord_badges(&env) }
    pub fn is_landlord_signed(env: Env) -> bool { is_landlord_signed(&env) }
    pub fn is_tenant_signed(env: Env) -> bool { is_tenant_signed(&env) }
    pub fn get_contract_hash(env: Env) -> Option<String> { get_contract_hash(&env) }
    pub fn get_pending_new_tenant(env: Env) -> Option<Address> { get_pending_new_tenant(&env) }
    pub fn is_fully_signed(env: Env) -> bool { is_landlord_signed(&env) && is_tenant_signed(&env) }
    
    // ============ TURKEY-SPECIFIC VIEW FUNCTIONS ============
    
    pub fn get_country(env: Env) -> Country { get_country(&env) }
    pub fn get_cpi_rate(env: Env) -> u32 { get_cpi_rate(&env) }
    pub fn get_pending_increase(env: Env) -> (i128, u32) { get_pending_increase(&env) }
    pub fn get_increase_status(env: Env) -> u32 { get_increase_status(&env) }
    
    /// Check if a proposed increase is legal under current rules
    pub fn check_increase_legal(env: Env, new_rent: i128) -> (bool, u32, u32) {
        let current_rent = get_monthly_rent(&env);
        if new_rent <= current_rent { return (false, 0, 0); }
        
        let increase_amount = new_rent - current_rent;
        let increase_pct = ((increase_amount * 10000) / current_rent) as u32;
        let cpi_rate = get_cpi_rate(&env);
        
        let is_legal = match get_country(&env) {
            Country::TR => increase_pct <= cpi_rate,
            Country::Global => true,
        };
        
        (is_legal, cpi_rate, increase_pct)
    }
    
    /// Get maximum allowed rent after increase (for Turkey)
    pub fn get_max_legal_rent(env: Env) -> i128 {
        let current_rent = get_monthly_rent(&env);
        let cpi_rate = get_cpi_rate(&env);
        current_rent + ((current_rent * cpi_rate as i128) / 10000)
    }
    
    // ============ EVICTION VIEW FUNCTIONS ============
    
    pub fn is_eviction_requested(env: Env) -> bool { is_eviction_requested(&env) }
    pub fn get_eviction_reason(env: Env) -> Option<EvictRsn> { get_eviction_reason(&env) }
    pub fn is_dispute_active(env: Env) -> bool { is_dispute_active(&env) }
    pub fn get_dispute_count(env: Env) -> u32 { get_dispute_count(&env) }
    
    // ============ PROTECTION SCORE VIEW FUNCTIONS ============
    
    pub fn get_tenant_protection_score(env: Env) -> u32 { get_tenant_protection_score(&env) }
    pub fn get_landlord_protection_score(env: Env) -> u32 { get_landlord_protection_score(&env) }
    pub fn get_legal_increase_count(env: Env) -> u32 { get_legal_increase_count(&env) }
    pub fn get_illegal_increase_count(env: Env) -> u32 { get_illegal_increase_count(&env) }
}

#[cfg(test)]
mod test;
