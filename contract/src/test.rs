#![cfg(test)]

use super::*;
use soroban_sdk::{testutils::Address as _, token::StellarAssetClient, Env};

fn setup_env() -> (Env, Address, Address, Address, RentContractClient<'static>) {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register_contract(None, RentContract);
    let client = RentContractClient::new(&env, &contract_id);
    let landlord = Address::generate(&env);
    let tenant = Address::generate(&env);
    let token = env.register_stellar_asset_contract_v2(landlord.clone()).address();
    (env, landlord, tenant, token, client)
}

fn init_contract(client: &RentContractClient, landlord: &Address, tenant: &Address, token: &Address) {
    client.init_contract(landlord, tenant, token, &1000, &2000, &12);
}

fn mint_tokens(env: &Env, token: &Address, to: &Address, amount: i128) {
    let admin_client = StellarAssetClient::new(env, token);
    admin_client.mint(to, &amount);
}

#[test]
fn test_init_contract() {
    let (_, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    assert_eq!(client.get_landlord(), landlord);
    assert_eq!(client.get_tenant(), tenant);
    assert_eq!(client.get_monthly_rent(), 1000);
    assert_eq!(client.get_deposit_amount(), 2000);
    assert_eq!(client.get_total_months(), 12);
    assert_eq!(client.get_current_month(), 0);
    assert!(!client.is_deposit_locked());
    assert_eq!(client.get_status(), ContractStatus::Draft);
    assert_eq!(client.get_tenant_score(), 100);
}

#[test]
fn test_pay_deposit() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 10000);
    
    client.pay_deposit(&tenant, &2000);
    assert!(client.is_deposit_locked());
}

#[test]
fn test_activate_contract() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 10000);
    
    client.pay_deposit(&tenant, &2000);
    client.activate_contract(&landlord);
    
    assert!(client.is_active());
    assert_eq!(client.get_status(), ContractStatus::Active);
}

#[test]
fn test_pay_rent() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 10000);
    
    client.pay_deposit(&tenant, &2000);
    client.activate_contract(&landlord);
    
    let month = client.pay_rent(&tenant, &1000);
    assert_eq!(month, 1);
    assert_eq!(client.get_current_month(), 1);
    assert_eq!(client.get_total_rent_paid(), 1000);
    assert_eq!(client.get_rent_status_for_month(&1), RentPaymentStatus::Paid);
    assert_eq!(client.get_on_time_payments(), 1);
}

#[test]
fn test_pay_rent_with_late_fee() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 20000);
    
    client.pay_deposit(&tenant, &2000);
    client.activate_contract(&landlord);
    
    // Pay with late fee (5% of 1000 = 50)
    let month = client.pay_rent_with_late_fee(&tenant, &1050, &true);
    assert_eq!(month, 1);
    assert_eq!(client.get_total_rent_paid(), 1050);
    assert_eq!(client.get_total_late_fees(), 50);
    assert_eq!(client.get_late_payments(), 1);
}

#[test]
fn test_approve_rent_for_month() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 10000);
    
    client.pay_deposit(&tenant, &2000);
    client.activate_contract(&landlord);
    client.pay_rent(&tenant, &1000);
    
    let amount = client.approve_rent_for_month(&landlord, &1);
    assert_eq!(amount, 1000);
    assert_eq!(client.get_rent_status_for_month(&1), RentPaymentStatus::Approved);
}

#[test]
fn test_settle_deposit() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 10000);
    
    client.pay_deposit(&tenant, &2000);
    client.activate_contract(&landlord);
    
    client.settle_deposit(&landlord, &500, &1500);
    
    assert_eq!(client.get_status(), ContractStatus::Ended);
    assert!(!client.is_deposit_locked());
}

#[test]
fn test_apply_discount() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 10000);
    
    client.pay_deposit(&tenant, &2000);
    client.activate_contract(&landlord);
    
    client.apply_discount(&landlord, &200);
    assert_eq!(client.get_next_discount(), 200);
    assert_eq!(client.get_required_rent(), 800);
    
    // Pay discounted rent
    client.pay_rent(&tenant, &800);
    assert_eq!(client.get_next_discount(), 0);
}

#[test]
fn test_tenant_transfer() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 10000);
    
    client.pay_deposit(&tenant, &2000);
    client.activate_contract(&landlord);
    
    let new_tenant = Address::generate(&env);
    mint_tokens(&env, &token, &new_tenant, 10000);
    
    // Initiate transfer
    client.initiate_tenant_transfer(&landlord, &new_tenant);
    assert_eq!(client.get_status(), ContractStatus::PendingTransfer);
    assert_eq!(client.get_pending_new_tenant(), Some(new_tenant.clone()));
    
    // New tenant accepts
    client.accept_tenant_transfer(&new_tenant, &2000);
    assert_eq!(client.get_tenant(), new_tenant);
    assert_eq!(client.get_status(), ContractStatus::Active);
    assert_eq!(client.get_tenant_score(), 100); // Reset for new tenant
}

#[test]
fn test_cancel_tenant_transfer() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 10000);
    
    client.pay_deposit(&tenant, &2000);
    client.activate_contract(&landlord);
    
    let new_tenant = Address::generate(&env);
    client.initiate_tenant_transfer(&landlord, &new_tenant);
    client.cancel_tenant_transfer(&landlord);
    
    assert_eq!(client.get_status(), ContractStatus::Active);
    assert_eq!(client.get_pending_new_tenant(), None);
}

#[test]
fn test_sign_contract() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    let hash = String::from_str(&env, "abc123hash");
    
    assert!(!client.is_landlord_signed());
    assert!(!client.is_tenant_signed());
    
    client.sign_contract(&landlord, &hash);
    assert!(client.is_landlord_signed());
    assert!(!client.is_tenant_signed());
    
    client.sign_contract(&tenant, &hash);
    assert!(client.is_fully_signed());
}

#[test]
fn test_badges() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 50000);
    
    client.pay_deposit(&tenant, &2000);
    client.activate_contract(&landlord);
    
    // Pay 6 months on time
    for _ in 0..6 {
        client.pay_rent(&tenant, &1000);
    }
    
    let badges = client.get_tenant_badges();
    assert!(badges.len() >= 1); // Should have EarlyPayer at least
}

#[test]
fn test_set_late_fee_rate() {
    let (_, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    assert_eq!(client.get_late_fee_rate(), 5); // Default 5%
    
    client.set_late_fee_rate(&landlord, &10);
    assert_eq!(client.get_late_fee_rate(), 10);
}

#[test]
fn test_rent_score_changes() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 50000);
    
    client.pay_deposit(&tenant, &2000);
    client.activate_contract(&landlord);
    
    assert_eq!(client.get_tenant_score(), 100);
    
    // On-time payment: +3
    client.pay_rent(&tenant, &1000);
    assert_eq!(client.get_tenant_score(), 103);
    
    // Late payment: -5
    client.pay_rent_with_late_fee(&tenant, &1050, &true);
    assert_eq!(client.get_tenant_score(), 98);
}

#[test]
#[should_panic(expected = "Error(Contract, #1)")]
fn test_double_init() {
    let (_, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    init_contract(&client, &landlord, &tenant, &token);
}

#[test]
#[should_panic(expected = "Error(Contract, #3)")]
fn test_unauthorized_pay_deposit() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &landlord, 10000);
    
    // Landlord trying to pay deposit (should fail)
    client.pay_deposit(&landlord, &2000);
}

#[test]
#[should_panic(expected = "Error(Contract, #22)")]
fn test_invalid_tenant_transfer() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 10000);
    
    client.pay_deposit(&tenant, &2000);
    client.activate_contract(&landlord);
    
    // Try to transfer to same tenant
    client.initiate_tenant_transfer(&landlord, &tenant);
}

#[test]
fn test_full_rental_cycle() {
    let (env, landlord, tenant, token, client) = setup_env();
    init_contract(&client, &landlord, &tenant, &token);
    
    mint_tokens(&env, &token, &tenant, 50000);
    
    // 1. Pay deposit
    client.pay_deposit(&tenant, &2000);
    assert!(client.is_deposit_locked());
    
    // 2. Sign contract
    let hash = String::from_str(&env, "contract_hash_123");
    client.sign_contract(&landlord, &hash);
    client.sign_contract(&tenant, &hash);
    assert!(client.is_fully_signed());
    
    // 3. Activate
    client.activate_contract(&landlord);
    assert!(client.is_active());
    
    // 4. Pay 3 months rent
    for i in 1..=3u32 {
        client.pay_rent(&tenant, &1000);
        assert_eq!(client.get_current_month(), i);
    }
    
    // 5. Landlord approves all
    for i in 1..=3u32 {
        client.approve_rent_for_month(&landlord, &i);
    }
    
    // 6. Settle deposit
    client.settle_deposit(&landlord, &0, &2000);
    assert_eq!(client.get_status(), ContractStatus::Ended);
    
    // Check badges
    let tenant_badges = client.get_tenant_badges();
    let landlord_badges = client.get_landlord_badges();
    assert!(tenant_badges.len() >= 1);
    assert!(landlord_badges.len() >= 1);
}
