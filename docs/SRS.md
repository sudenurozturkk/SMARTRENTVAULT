# Software Requirements Specification (SRS)
# Smart Rent Vault - Decentralized Rental Escrow System

**Version:** 1.0  
**Date:** November 29, 2025  
**Author:** Smart Rent Vault Development Team  
**Document Status:** Final Draft

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Overall Description](#2-overall-description)
3. [System Features](#3-system-features)
4. [External Interface Requirements](#4-external-interface-requirements)
5. [Non-Functional Requirements](#5-non-functional-requirements)
6. [Technical Architecture](#6-technical-architecture)
7. [Data Dictionary](#7-data-dictionary)
8. [Use Cases](#8-use-cases)
9. [Known Issues & Limitations](#9-known-issues--limitations)
10. [Future Enhancements](#10-future-enhancements)
11. [Appendices](#11-appendices)

---

## 1. Introduction

### 1.1 Purpose

This Software Requirements Specification (SRS) document provides a comprehensive description of the Smart Rent Vault system, a blockchain-based rental payment and deposit management platform built on Stellar/Soroban.

### 1.2 Scope

Smart Rent Vault is a decentralized application (dApp) that manages:
- Security deposit escrow
- Monthly rent payments
- Tenant reputation scoring
- Landlord-tenant agreements
- Turkey-specific rental protections (TÜFE-based rent increases, eviction protection)

### 1.3 Definitions & Acronyms

| Term | Definition |
|------|------------|
| **Soroban** | Stellar's smart contract platform |
| **XLM** | Stellar Lumens, native cryptocurrency |
| **Stroops** | Smallest unit of XLM (1 XLM = 10^7 stroops) |
| **Freighter** | Browser extension wallet for Stellar |
| **TÜFE/CPI** | Consumer Price Index for rent increase limits |
| **RentScore™** | Proprietary tenant reputation metric |
| **Escrow** | Funds held by smart contract until conditions are met |

### 1.4 References

- [Stellar Developer Documentation](https://developers.stellar.org)
- [Soroban SDK Documentation](https://soroban.stellar.org/docs)
- [Turkish Rental Law (Türk Borçlar Kanunu)](https://www.mevzuat.gov.tr)

---

## 2. Overall Description

### 2.1 Product Perspective

Smart Rent Vault operates as a standalone dApp that interfaces with:
- **Stellar Testnet**: Blockchain infrastructure
- **Freighter Wallet**: Transaction signing
- **Web Browser**: User interface

### 2.2 Product Functions

```
┌─────────────────────────────────────────────────────────────────┐
│                    SMART RENT VAULT ECOSYSTEM                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐      │
│  │   LANDLORD   │    │   CONTRACT   │    │   TENANT     │      │
│  │              │    │              │    │              │      │
│  │ • Create     │◄──►│ • Escrow     │◄──►│ • Pay Deposit│      │
│  │ • Approve    │    │ • State Mgmt │    │ • Pay Rent   │      │
│  │ • Settle     │    │ • Events     │    │ • Sign       │      │
│  │ • Transfer   │    │ • Scoring    │    │ • Dispute    │      │
│  └──────────────┘    └──────────────┘    └──────────────┘      │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    TURKEY MODULES                          │  │
│  │  • TÜFE-based rent increase control                       │  │
│  │  • Eviction request/dispute system                        │  │
│  │  • Protection scores for both parties                     │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 2.3 User Classes and Characteristics

| User Class | Description | Technical Level |
|------------|-------------|-----------------|
| **Landlord** | Property owner creating rental agreements | Basic crypto knowledge |
| **Tenant** | Renter paying deposits and monthly rent | Basic crypto knowledge |
| **System Admin** | Deploys and maintains contracts | Advanced |

### 2.4 Operating Environment

- **Browser**: Chrome, Firefox, Edge (with Freighter extension)
- **Network**: Stellar Testnet (Mainnet ready)
- **Wallet**: Freighter v5.0+

### 2.5 Design and Implementation Constraints

1. **Soroban Symbol Limit**: DataKey enum variants limited to 9 characters
2. **Transaction Fees**: All operations require XLM for network fees
3. **No Fiat Integration**: All values in XLM/stroops
4. **Single Token**: Currently supports only native XLM

---

## 3. System Features

### 3.1 Contract Initialization (FR-001)

**Priority:** High  
**Description:** Landlord creates a new rental agreement

**Functional Requirements:**
- FR-001.1: System SHALL accept landlord address, tenant address, token address, monthly rent, deposit amount, and total months
- FR-001.2: System SHALL validate monthly rent > 0
- FR-001.3: System SHALL validate total months between 1-120
- FR-001.4: System SHALL prevent re-initialization of existing contract
- FR-001.5: System SHALL set initial status to DRAFT

**Input:**
```rust
landlord: Address
tenant: Address
token: Address
monthly_rent: i128
deposit_amount: i128
total_months: u32
```

**Output:** `Result<(), RentError>`

---

### 3.2 Deposit Payment (FR-002)

**Priority:** High  
**Description:** Tenant pays security deposit to escrow

**Functional Requirements:**
- FR-002.1: Only tenant SHALL be able to pay deposit
- FR-002.2: Amount MUST be >= required deposit
- FR-002.3: System SHALL transfer funds to contract address
- FR-002.4: System SHALL set deposit_locked = true
- FR-002.5: System SHALL prevent double deposit payment

**Pre-conditions:**
- Contract initialized
- Deposit not already paid

**Post-conditions:**
- Funds held in contract
- deposit_locked = true

---

### 3.3 Contract Activation (FR-003)

**Priority:** High  
**Description:** Start the active lease period

**Functional Requirements:**
- FR-003.1: Either landlord OR tenant can activate
- FR-003.2: Deposit MUST be locked before activation
- FR-003.3: Contract MUST be in DRAFT status
- FR-003.4: System SHALL change status to ACTIVE

---

### 3.4 Rent Payment (FR-004)

**Priority:** High  
**Description:** Tenant pays monthly rent

**Functional Requirements:**
- FR-004.1: Only tenant SHALL pay rent
- FR-004.2: Contract MUST be ACTIVE
- FR-004.3: Amount MUST equal required_rent (monthly_rent - discount)
- FR-004.4: System SHALL increment current_month
- FR-004.5: System SHALL update RentScore (+3 on-time, -5 late)
- FR-004.6: System SHALL support late fee calculation

**Variants:**
- `pay_rent`: Standard payment
- `pay_rent_with_late_fee`: Payment with late penalty

---

### 3.5 Rent Approval (FR-005)

**Priority:** High  
**Description:** Landlord approves and receives rent

**Functional Requirements:**
- FR-005.1: Only landlord SHALL approve rent
- FR-005.2: Month MUST be paid but not yet approved
- FR-005.3: System SHALL transfer funds to landlord
- FR-005.4: System SHALL mark month as APPROVED

---

### 3.6 Deposit Settlement (FR-006)

**Priority:** High  
**Description:** End lease and distribute deposit

**Functional Requirements:**
- FR-006.1: Only landlord SHALL settle deposit
- FR-006.2: landlord_amount + tenant_amount MUST equal deposit_amount
- FR-006.3: System SHALL transfer respective amounts
- FR-006.4: System SHALL set status to ENDED

---

### 3.7 On-Chain Signatures (FR-007)

**Priority:** Medium  
**Description:** Both parties sign contract on blockchain

**Functional Requirements:**
- FR-007.1: Landlord and tenant can sign independently
- FR-007.2: If landlord == tenant, single sign marks both
- FR-007.3: System SHALL store contract hash
- FR-007.4: System SHALL emit signature events

---

### 3.8 RentScore System (FR-008)

**Priority:** Medium  
**Description:** Tenant reputation tracking

**Calculation:**
```
RentScore = 100 + (on_time_payments × 3) - (late_payments × 5)
Range: 0-150
```

**Functional Requirements:**
- FR-008.1: Base score SHALL be 100
- FR-008.2: On-time payment SHALL add +3
- FR-008.3: Late payment SHALL subtract -5
- FR-008.4: Score SHALL be clamped to 0-150

---

### 3.9 Badge System (FR-009)

**Priority:** Low  
**Description:** Gamification achievements

**Badge Types:**
| Badge | Condition |
|-------|-----------|
| Perfect | 6+ on-time, 0 late |
| LongTerm | 12+ months |
| Early | 1+ on-time payment |
| Trusted | Contract settled successfully |
| Respond | Landlord approves rent |

---

### 3.10 Turkey Rent Increase Protection (FR-010)

**Priority:** High  
**Description:** TÜFE-based rent increase control

**Functional Requirements:**
- FR-010.1: Landlord proposes rent increase with new amount
- FR-010.2: System SHALL calculate increase percentage
- FR-010.3: For Turkey (Country::TR), increase MUST NOT exceed CPI rate
- FR-010.4: Illegal attempts SHALL be recorded
- FR-010.5: Tenant can accept or reject increase
- FR-010.6: Rejection with reason=1 marks as illegal

---

### 3.11 Eviction Protection System (FR-011)

**Priority:** High  
**Description:** Protect tenants from unfair eviction

**Eviction Reasons (Turkish Law):**
| Code | Reason | Description |
|------|--------|-------------|
| SelfUse | Kendim oturacağım | Personal use |
| Renov | Tadilat | Major renovation |
| Sale | Satış | Property sale |
| Misuse | Kötü kullanım | Lease violation |
| NonPay | Ödeme yapmama | Non-payment |

**Functional Requirements:**
- FR-011.1: Landlord can request eviction with reason
- FR-011.2: Tenant can dispute eviction
- FR-011.3: Dispute blocks immediate eviction
- FR-011.4: Resolution requires landlord action

---

### 3.12 Protection Scores (FR-012)

**Priority:** Medium  
**Description:** Trust scores for both parties

**Tenant Protection Score:**
```
Score = 100 + (on_time × 5) - (disputes × 10) + (illegal_increases × 10)
```

**Landlord Protection Score:**
```
Score = 100 + (legal_increases × 5) - (illegal_increases × 30) - (disputes × 20)
```

---

## 4. External Interface Requirements

### 4.1 User Interfaces

**Landlord Dashboard:**
- Contract creation form
- Rent approval interface
- Deposit settlement controls
- Rent increase proposal panel
- Eviction management

**Tenant Dashboard:**
- Deposit payment
- Rent payment with auto-fill
- Contract signing
- Rent increase response panel
- Eviction dispute button

### 4.2 Hardware Interfaces

None - Web-based application

### 4.3 Software Interfaces

| Interface | Protocol | Purpose |
|-----------|----------|---------|
| Stellar RPC | JSON-RPC | Blockchain interaction |
| Freighter | Window API | Transaction signing |
| Browser | HTTP/HTTPS | Frontend delivery |

### 4.4 Communication Interfaces

- **RPC Endpoint**: `https://soroban-testnet.stellar.org`
- **Network Passphrase**: `Test SDF Network ; September 2015`

---

## 5. Non-Functional Requirements

### 5.1 Performance Requirements

| Metric | Requirement |
|--------|-------------|
| Transaction confirmation | < 5 seconds |
| UI response time | < 200ms |
| Data refresh | < 2 seconds |
| Max concurrent users | Unlimited (blockchain) |

### 5.2 Security Requirements

- SEC-001: All state-changing functions require `require_auth()`
- SEC-002: Only authorized addresses can call restricted functions
- SEC-003: No private keys stored in frontend
- SEC-004: All transactions signed by user wallet

### 5.3 Reliability Requirements

- REL-001: Smart contract is immutable once deployed
- REL-002: State persists on blockchain
- REL-003: Frontend can be redeployed without data loss

### 5.4 Availability Requirements

- Dependent on Stellar network uptime (99.9%+)
- Frontend can be hosted on any web server

### 5.5 Maintainability Requirements

- Modular component architecture
- Typed state management (TypeScript)
- Comprehensive error codes

---

## 6. Technical Architecture

### 6.1 Smart Contract Structure

```
contract/src/lib.rs
├── Error Definitions (RentError enum)
├── Type Definitions
│   ├── ContractStatus
│   ├── RentPaymentStatus
│   ├── BadgeType
│   ├── EvictRsn
│   └── Country
├── DataKey Enum (Storage Keys)
├── State Helper Functions
│   ├── Landlord/Tenant management
│   ├── Rent/Deposit management
│   ├── Score/Badge management
│   └── Turkey-specific helpers
└── RentContract Implementation
    ├── Core Functions (init, pay, approve, settle)
    ├── Advanced Functions (sign, transfer, discount)
    ├── Turkey Functions (increase, eviction)
    └── View Functions (getters)
```

### 6.2 Frontend Structure

```
frontend/src/
├── App.tsx (Router, Wallet)
├── config.ts (Environment config)
├── sorobanClient.ts (Contract interaction)
├── hooks/
│   └── useFreighterWallet.ts
├── pages/
│   ├── LandlordDashboard.tsx
│   └── TenantDashboard.tsx
└── components/
    ├── ContractInfo.tsx
    ├── Stepper.tsx
    ├── TransactionHistory.tsx
    ├── Toast.tsx
    ├── RentIncreasePanel.tsx
    ├── EvictionPanel.tsx
    └── ProtectionScoreCard.tsx
```

### 6.3 State Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   DRAFT     │────▶│   ACTIVE    │────▶│   ENDED     │
│             │     │             │     │             │
│ deposit=no  │     │ deposit=yes │     │ deposit=no  │
│ month=0     │     │ month=1..N  │     │ settled     │
└─────────────┘     └─────────────┘     └─────────────┘
       │                   │
       │                   ▼
       │            ┌─────────────┐
       └───────────▶│  PENDING    │
                    │  TRANSFER   │
                    └─────────────┘
```

---

## 7. Data Dictionary

### 7.1 Contract State Variables

| Key | Type | Description |
|-----|------|-------------|
| Lndlrd | Address | Landlord wallet address |
| Tenant | Address | Tenant wallet address |
| Token | Address | Payment token (XLM) |
| MRent | i128 | Monthly rent in stroops |
| DepAmt | i128 | Deposit amount in stroops |
| CurMth | u32 | Current month (0-based) |
| TotMth | u32 | Total lease months |
| DepLck | bool | Is deposit locked? |
| Status | ContractStatus | Current contract status |
| TSc | i32 | Tenant RentScore |
| LSign | bool | Landlord signed? |
| TSign | bool | Tenant signed? |

### 7.2 Turkey-Specific Variables

| Key | Type | Description |
|-----|------|-------------|
| Cntry | Country | TR or Global |
| CPIRate | u32 | CPI rate in basis points |
| PndInc | i128 | Pending increase amount |
| IncPct | u32 | Increase percentage |
| IncSt | u32 | Increase status (0-3) |
| EvFlag | bool | Eviction requested? |
| EvRsn | EvictRsn | Eviction reason |
| Dispute | bool | Dispute active? |
| TProt | u32 | Tenant protection score |
| LProt | u32 | Landlord protection score |

---

## 8. Use Cases

### UC-001: Complete Rental Cycle

**Actor:** Landlord, Tenant  
**Precondition:** Both have funded Stellar wallets

**Main Flow:**
1. Landlord creates contract with terms
2. Tenant pays security deposit
3. Both parties sign contract
4. Landlord/Tenant activates contract
5. Monthly: Tenant pays rent → Landlord approves
6. At lease end: Landlord settles deposit

**Alternative Flows:**
- 5a: Tenant pays late → Late fee applied
- 6a: Damage found → Landlord keeps portion

### UC-002: Rent Increase (Turkey)

**Actor:** Landlord, Tenant  
**Precondition:** Contract active, Country = TR

**Main Flow:**
1. Landlord proposes new rent amount
2. System checks against CPI rate
3. If legal: Tenant accepts → Rent updated
4. If illegal: System records attempt → Tenant rejects

### UC-003: Eviction Dispute

**Actor:** Landlord, Tenant  
**Precondition:** Contract active

**Main Flow:**
1. Landlord requests eviction with reason
2. Tenant disputes eviction
3. Dispute blocks immediate action
4. Landlord resolves (tenant wins/loses)
5. If tenant wins: Eviction cancelled

---

## 9. Known Issues & Limitations

### 9.1 Current Issues

| ID | Severity | Description | Status |
|----|----------|-------------|--------|
| BUG-001 | Medium | Sign Contract UI doesn't update immediately | Workaround: localStorage fallback |
| BUG-002 | Low | Debug console logs in production code | To be removed |
| BUG-003 | Low | Same address as landlord/tenant causes edge cases | Fixed with dual-sign |

### 9.2 Limitations

1. **Single Token**: Only native XLM supported
2. **No Oracle**: CPI rate manually updated
3. **No IPFS**: Documents not stored on-chain
4. **No Notifications**: No email/push alerts
5. **Testnet Only**: Not production deployed

### 9.3 Technical Debt

- Remove debug console.log statements
- Consolidate localStorage usage
- Add comprehensive error boundaries
- Implement retry logic for failed transactions

---

## 10. Future Enhancements

### Phase 2 (Q1 2026)

| Feature | Priority | Effort |
|---------|----------|--------|
| IPFS document storage | High | Medium |
| Multi-token support (USDC) | High | Medium |
| Oracle integration for CPI | Medium | High |
| Email notifications | Medium | Low |

### Phase 3 (Q2 2026)

| Feature | Priority | Effort |
|---------|----------|--------|
| Mobile app (React Native) | High | High |
| Multi-tenant (room sharing) | Medium | High |
| Insurance integration | Medium | High |
| Mainnet deployment | High | Medium |

### Phase 4 (Q3 2026)

| Feature | Priority | Effort |
|---------|----------|--------|
| AI-powered dispute resolution | Low | High |
| Cross-chain support | Low | Very High |
| DAO governance | Low | High |

---

## 11. Appendices

### A. Error Codes

| Code | Name | Description |
|------|------|-------------|
| 1 | AlreadyInitialized | Contract already set up |
| 2 | NotInitialized | Contract not yet created |
| 3 | Unauthorized | Caller not permitted |
| 4 | DepositAlreadyPaid | Deposit already locked |
| 5 | DepositNotPaid | Deposit required first |
| 6 | InsufficientAmount | Amount too low |
| 7 | InvalidAmount | Amount invalid |
| 8 | LeaseNotActive | Contract not active |
| 9 | LeaseAlreadyTerminated | Contract already ended |
| 14 | RentAlreadyPaidForMonth | Month already paid |
| 15 | RentNotPaidForMonth | Payment missing |
| 16 | RentAlreadyApprovedForMonth | Already approved |
| 17 | DepositSumMismatch | Settlement amounts wrong |
| 19 | RentAmountMismatch | Wrong rent amount |
| 23 | IncreaseExceedsCPI | Turkey: illegal increase |
| 26 | EvictionPending | Eviction in progress |
| 28 | DisputeActive | Cannot proceed during dispute |

### B. Event Reference

| Event | Data | Description |
|-------|------|-------------|
| init | (landlord, tenant, rent, deposit, months) | Contract created |
| deposit | amount | Deposit paid |
| activate | () | Contract activated |
| rent | (month, amount, discount) | Rent paid |
| approve | (month, amount) | Rent approved |
| settle | (landlord_amt, tenant_amt) | Deposit settled |
| signed | (address, role) | Contract signed |
| incprop | (new_rent, pct, is_legal) | Increase proposed |
| evict | reason | Eviction requested |
| dispute | () | Dispute started |

### C. Test Coverage

```
✅ test_init_contract_success
✅ test_init_contract_already_initialized
✅ test_init_contract_invalid_rent
✅ test_init_contract_invalid_months
✅ test_pay_deposit_success
✅ test_pay_deposit_unauthorized
✅ test_pay_deposit_already_paid
✅ test_pay_deposit_insufficient_amount
✅ test_activate_contract
✅ test_activate_contract_without_deposit
✅ test_pay_rent_success
✅ test_pay_rent_not_active
✅ test_pay_rent_wrong_amount
✅ test_pay_rent_with_discount
✅ test_pay_rent_with_late_fee
✅ test_approve_rent_success
✅ test_approve_rent_unauthorized
✅ test_approve_rent_invalid_month
✅ test_settle_deposit_split
✅ test_settle_deposit_sum_mismatch
✅ test_sign_contract
✅ test_tenant_transfer
✅ test_badges
✅ test_rent_score_changes
✅ test_full_rental_cycle
```

---

**Document Revision History:**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-11-29 | Development Team | Initial release |

---

*This document is confidential and intended for Rise In Hackathon 2025 evaluation.*

