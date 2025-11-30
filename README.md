# 🏠 Smart Rent Vault

> **Decentralized Rental Escrow System on Stellar/Soroban**

A blockchain-based rental payment and deposit management system that brings trust, transparency, and automation to the landlord-tenant relationship.

![Stellar](https://img.shields.io/badge/Stellar-Soroban-blue)
![React](https://img.shields.io/badge/React-18-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)
![License](https://img.shields.io/badge/License-MIT-green)

## 🎯 Problem Statement

Traditional rental agreements suffer from several issues:

- **Trust Issues**: Tenants worry about unfair deposit deductions; landlords worry about unpaid rent
- **Lack of Transparency**: No clear record of payment history and agreements
- **Manual Processes**: Bank transfers, receipts, and disputes handled manually
- **No Reputation System**: No way to verify if a tenant pays on time

## 💡 Solution

Smart Rent Vault uses Soroban smart contracts to:

1. **Escrow Deposits**: Security deposits are locked in the smart contract, released only when both parties agree
2. **Automate Rent Payments**: Monthly rent flows through the contract with full transparency
3. **Build Reputation**: RentScore™ tracks payment behavior on-chain
4. **Handle Disputes Fairly**: Discount system for maintenance issues, transparent settlement

## ✨ Features

### Core Features
- 📝 **Contract Creation**: Landlords create rental agreements with custom terms
- 💰 **Deposit Escrow**: Secure deposit locking until lease end
- 📅 **Monthly Rent Payments**: Automated rent collection with approval workflow
- 🤝 **Fair Settlement**: Split deposit based on actual damages/issues

### Advanced Features
- 📊 **RentScore™**: On-chain reputation system (100 base, +3 on-time, -5 late)
- ⏰ **Late Fee System**: Configurable late payment penalties (default 5%)
- 🎁 **Discount System**: Apply discounts for maintenance/repairs
- 🔄 **Tenant Transfer**: Seamlessly transfer lease to new tenant
- ✍️ **On-Chain Signatures**: Both parties sign contract on blockchain
- 🏅 **Badge System**: Earn badges for good behavior (Perfect Tenant, Responsive Landlord, etc.)

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend (React)                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │   Tenant    │  │  Landlord   │  │    Components       │  │
│  │  Dashboard  │  │  Dashboard  │  │  - ContractInfo     │  │
│  │             │  │             │  │  - Stepper          │  │
│  │  - Pay Dep  │  │  - Create   │  │  - TxHistory        │  │
│  │  - Pay Rent │  │  - Approve  │  │  - Toast            │  │
│  │  - Sign     │  │  - Settle   │  │                     │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
│                           │                                   │
│                    Freighter Wallet                           │
└───────────────────────────┼───────────────────────────────────┘
                            │
                   Stellar Testnet RPC
                            │
┌───────────────────────────┼───────────────────────────────────┐
│                    Soroban Smart Contract                     │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │                     RentContract                         │ │
│  │                                                          │ │
│  │  State:                    Functions:                    │ │
│  │  - landlord               - init_contract()             │ │
│  │  - tenant                 - pay_deposit()               │ │
│  │  - monthly_rent           - activate_contract()         │ │
│  │  - deposit_amount         - pay_rent()                  │ │
│  │  - current_month          - approve_rent_for_month()    │ │
│  │  - total_months           - settle_deposit()            │ │
│  │  - deposit_locked         - apply_discount()            │ │
│  │  - tenant_score           - sign_contract()             │ │
│  │  - badges[]               - initiate_tenant_transfer()  │ │
│  │  - rent_status(month)     - set_late_fee_rate()        │ │
│  └─────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────┘
```

## 📦 Tech Stack

| Layer | Technology |
|-------|------------|
| Blockchain | Stellar Testnet + Soroban |
| Smart Contract | Rust + soroban-sdk 21.0 |
| Frontend | React 18 + TypeScript + Vite |
| Wallet | Freighter |
| Styling | CSS3 with CSS Variables |

## 🚀 Quick Start

### Prerequisites

- [Rust](https://rustup.rs/) (latest stable)
- [Stellar CLI](https://developers.stellar.org/docs/tools/developer-tools#stellar-cli)
- [Node.js](https://nodejs.org/) (v18+)
- [Freighter Wallet](https://www.freighter.app/)

### 1. Clone & Setup

```bash
git clone https://github.com/yourusername/smart-rent-vault.git
cd smart-rent-vault
```

### 2. Build Smart Contract

```bash
cd contract
stellar contract build
```

### 3. Deploy to Testnet

⚠️ **IMPORTANT: Each user must deploy their own contract!** Do not use someone else's contract ID, otherwise you will see their data.

```bash
# Create a deployer identity
stellar keys generate deployer --network testnet

# Fund the account
stellar keys address deployer
# Visit https://friendbot.stellar.org?addr=YOUR_ADDRESS

# Deploy (EACH USER MUST DEPLOY THEIR OWN CONTRACT!)
stellar contract deploy \
  --wasm target/wasm32v1-none/release/smart_rent_vault.wasm \
  --source deployer \
  --network testnet

# Copy the Contract ID that appears after deployment!
# Example: CCT2NGK2JUEMXEZ2YNLQHH5OCI3SDQI2EDFXPSVHA5TDAT77ENMMKFUM
```

### 4. Initialize Contract

```bash
stellar contract invoke \
  --id YOUR_CONTRACT_ID \
  --source deployer \
  --network testnet \
  -- init_contract \
  --landlord YOUR_LANDLORD_ADDRESS \
  --tenant YOUR_TENANT_ADDRESS \
  --token CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC \
  --monthly_rent 1000000000 \
  --deposit_amount 2000000000 \
  --total_months 12
```

### 5. Run Frontend

```bash
cd frontend
cp .env.example .env
# Edit .env with your OWN CONTRACT_ID (the ID of the contract you deployed)
# VITE_CONTRACT_ID=YOUR_DEPLOYED_CONTRACT_ID

npm install
npm run dev
```

⚠️ **WARNING:** Do not write someone else's Contract ID in the `.env` file! Each user must use their own deployed contract.

Visit `http://localhost:5173`

## 📋 Contract API Reference

### State Management

| Function | Description | Access |
|----------|-------------|--------|
| `init_contract` | Initialize rental agreement | Anyone (once) |
| `pay_deposit` | Tenant pays security deposit | Tenant |
| `activate_contract` | Start the lease | Landlord/Tenant |
| `pay_rent` | Pay monthly rent | Tenant |
| `pay_rent_with_late_fee` | Pay rent with late fee | Tenant |
| `approve_rent_for_month` | Approve and receive rent | Landlord |
| `settle_deposit` | End lease and split deposit | Landlord |

### Advanced Functions

| Function | Description | Access |
|----------|-------------|--------|
| `apply_discount` | Give discount on next rent | Landlord |
| `set_late_fee_rate` | Set late payment percentage | Landlord |
| `sign_contract` | Sign agreement on-chain | Landlord/Tenant |
| `initiate_tenant_transfer` | Start tenant change | Landlord |
| `accept_tenant_transfer` | Accept and pay deposit | New Tenant |
| `cancel_tenant_transfer` | Cancel pending transfer | Landlord |

### View Functions

| Function | Returns |
|----------|---------|
| `get_status` | Contract status (Draft/Active/Ended/PendingTransfer) |
| `get_tenant_score` | RentScore (0-150) |
| `get_tenant_badges` | List of earned badges |
| `get_rent_status_for_month` | Payment status for specific month |
| `is_fully_signed` | Both parties signed? |

## 🎮 User Flow

```
┌──────────────────────────────────────────────────────────────┐
│                      RENTAL LIFECYCLE                         │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  1. CREATE         2. DEPOSIT        3. ACTIVATE              │
│  ┌─────────┐       ┌─────────┐       ┌─────────┐             │
│  │Landlord │──────▶│ Tenant  │──────▶│  Both   │             │
│  │ creates │       │  pays   │       │  sign   │             │
│  │contract │       │ deposit │       │& start  │             │
│  └─────────┘       └─────────┘       └─────────┘             │
│       │                 │                 │                   │
│       ▼                 ▼                 ▼                   │
│    DRAFT            DRAFT+            ACTIVE                  │
│                    DEPOSIT                                    │
│                                                               │
│  4. PAY RENT       5. APPROVE        6. SETTLE                │
│  ┌─────────┐       ┌─────────┐       ┌─────────┐             │
│  │ Tenant  │──────▶│Landlord │──────▶│Landlord │             │
│  │  pays   │       │approves │       │ splits  │             │
│  │ monthly │       │& receives│      │ deposit │             │
│  └─────────┘       └─────────┘       └─────────┘             │
│       │                 │                 │                   │
│       ▼                 ▼                 ▼                   │
│   ACTIVE            ACTIVE             ENDED                  │
│  Month++           Funds to           Contract                │
│  Score++           Landlord           Complete                │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

## 🧪 Testing

```bash
cd contract
cargo test
```

**Test Coverage:**
- ✅ Contract initialization
- ✅ Deposit payment & locking
- ✅ Contract activation
- ✅ Rent payment (normal & with late fee)
- ✅ Rent approval & transfer
- ✅ Deposit settlement
- ✅ Discount application
- ✅ Tenant transfer flow
- ✅ On-chain signatures
- ✅ Badge system
- ✅ RentScore changes
- ✅ Authorization checks
- ✅ Full rental cycle

## 🌍 Deployment

⚠️ **Note:** The example contract ID below is for demonstration only. Each user must deploy their own contract.

**Example Testnet Contract:** `CCT2NGK2JUEMXEZ2YNLQHH5OCI3SDQI2EDFXPSVHA5TDAT77ENMMKFUM`

**Explorer:** [View on Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCT2NGK2JUEMXEZ2YNLQHH5OCI3SDQI2EDFXPSVHA5TDAT77ENMMKFUM)

## 📚 Documentation

- [Software Requirements Specification (SRS)](docs/SRS.md) - Comprehensive technical documentation

## 🛠️ Advanced Features (v1.1)

### Developer Tools
- ✅ **Error Boundary** - Graceful error handling with recovery options
- ✅ **Retry Logic** - Automatic transaction retry with exponential backoff
- ✅ **Loading Skeletons** - Beautiful loading states for better UX
- ✅ **Form Validation** - Zod-powered validation with real-time feedback
- ✅ **Network Status** - Live connection monitoring with latency display
- ✅ **Transaction Queue** - Queue management for multiple operations
- ✅ **Accessibility (a11y)** - Screen reader support, keyboard navigation
- ✅ **Performance Hooks** - Debounce, throttle, memoization utilities
- ✅ **Theme System** - Dark/Light/System theme with persistence
- ✅ **Export Tools** - CSV, JSON, PDF export for transaction history

### Turkey-Specific Features 🇹🇷
- ✅ **TÜFE/CPI Control** - Automatic rent increase validation
- ✅ **Eviction Protection** - On-chain dispute system
- ✅ **Protection Scores** - Trust scores for both parties
- ✅ **Legal Compliance** - Turkish rental law integration

## 🔮 Future Roadmap

- [ ] **Multi-tenant Support**: Shared housing with split rent
- [ ] **IPFS Integration**: Store rental agreements and damage reports
- [ ] **Stablecoin Support**: USDC/EURC payments
- [ ] **Notification System**: Email/Telegram reminders
- [ ] **Dispute Resolution**: Third-party arbitration
- [ ] **Mobile App**: React Native version
- [ ] **Insurance Integration**: Deposit protection insurance
- [ ] **Mainnet Deployment**: Production-ready release

## 🤝 Contributing

Contributions are welcome! Please read our contributing guidelines first.

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 👥 Team

Built with ❤️ for Rise In Hackathon 2025

---

**⭐ If you find this project useful, please give it a star!**
