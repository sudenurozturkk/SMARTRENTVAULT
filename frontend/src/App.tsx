import { Routes, Route, NavLink } from 'react-router-dom'
import { useFreighterWallet } from './hooks/useFreighterWallet'
import TenantDashboard from './pages/TenantDashboard'
import LandlordDashboard from './pages/LandlordDashboard'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ThemeToggle } from './components/ThemeToggle'
import { NetworkStatus } from './components/NetworkStatus'
import { formatAddress } from './config'
import './App.css'

function App() {
  const { isConnected, publicKey, connect, disconnect, isLoading } = useFreighterWallet()

  const handleDisconnect = () => {
    disconnect()
    window.location.reload()
  }

  const handleReset = () => {
    // Set force reset flag
    sessionStorage.setItem('force_reset_all', 'true')
    // Clear all data
    localStorage.clear()
    sessionStorage.clear()
    // Clear cookies
    document.cookie.split(";").forEach(function(c) { 
      document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/"); 
    })
    // Reload page
    window.location.reload()
  }

  return (
    <ErrorBoundary>
      <div className="app">
        <header className="header">
          <h1>🏠 Smart Rent Vault</h1>
          <nav>
            <NavLink to="/tenant">Tenant</NavLink>
            <NavLink to="/landlord">Landlord</NavLink>
          </nav>
          <div className="wallet-section">
            <ThemeToggle size="small" />
            {isConnected && publicKey ? (
              <div className="wallet-connected">
                <span className="wallet-address" title={publicKey}>
                  {formatAddress(publicKey, 6)}
                </span>
                <button onClick={handleDisconnect} className="disconnect-btn" title="Disconnect wallet">
                  🔌 Disconnect
                </button>
                <button onClick={handleReset} className="reset-btn" title="Reset everything">
                  🔄 Reset
                </button>
              </div>
            ) : (
              <button onClick={connect} disabled={isLoading} className="wallet-btn">
                {isLoading ? '⏳ Connecting...' : '🔗 Connect Wallet'}
              </button>
            )}
          </div>
        </header>
        <main>
          <ErrorBoundary>
            <Routes>
              <Route path="/tenant" element={<TenantDashboard />} />
              <Route path="/landlord" element={<LandlordDashboard />} />
              <Route path="/" element={<Home />} />
            </Routes>
          </ErrorBoundary>
        </main>
        <NetworkStatus />
      </div>
    </ErrorBoundary>
  )
}

function Home() {
  return (
    <div className="home">
      <h2>Welcome to Smart Rent Vault</h2>
      <p>Decentralized rental escrow powered by Stellar/Soroban blockchain</p>
      <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem', justifyContent: 'center' }}>
        <NavLink to="/tenant">
          <button>🔑 I'm a Tenant</button>
        </NavLink>
        <NavLink to="/landlord">
          <button className="secondary">🏠 I'm a Landlord</button>
        </NavLink>
      </div>
    </div>
  )
}

export default App
