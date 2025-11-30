import { useState, useEffect, useCallback } from 'react'
import { CONFIG } from '../config'
import './NetworkStatus.css'

type NetworkState = 'connected' | 'connecting' | 'disconnected' | 'error'

interface NetworkInfo {
  state: NetworkState
  latency: number | null
  lastChecked: Date | null
}

export function NetworkStatus() {
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo>({
    state: 'connecting',
    latency: null,
    lastChecked: null
  })
  const [expanded, setExpanded] = useState(false)

  const checkNetwork = useCallback(async () => {
    const startTime = Date.now()
    
    try {
      const response = await fetch(`${CONFIG.RPC_URL}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'getHealth'
        })
      })

      const latency = Date.now() - startTime

      if (response.ok) {
        setNetworkInfo({
          state: 'connected',
          latency,
          lastChecked: new Date()
        })
      } else {
        throw new Error(`HTTP ${response.status}`)
      }
    } catch {
      setNetworkInfo(prev => ({
        ...prev,
        state: prev.state === 'connected' ? 'error' : 'disconnected',
        latency: null,
        lastChecked: new Date()
      }))
    }
  }, [])

  useEffect(() => {
    checkNetwork()
    const interval = setInterval(checkNetwork, 30000)
    return () => clearInterval(interval)
  }, [checkNetwork])

  const statusConfig = {
    connected: { color: '#10b981', icon: '🟢', text: 'Online' },
    connecting: { color: '#f59e0b', icon: '🟡', text: 'Connecting...' },
    disconnected: { color: '#ef4444', icon: '🔴', text: 'Offline' },
    error: { color: '#ef4444', icon: '⚠️', text: 'Error' }
  }

  const config = statusConfig[networkInfo.state]

  return (
    <div className={`network-status-container ${expanded ? 'expanded' : ''}`}>
      <button 
        className="network-badge"
        onClick={() => setExpanded(!expanded)}
        style={{ borderColor: config.color }}
      >
        <span>{config.icon}</span>
        <span>{config.text}</span>
        {networkInfo.latency !== null && (
          <span className="latency-badge">{networkInfo.latency}ms</span>
        )}
      </button>

      {expanded && (
        <div className="network-details">
          <div className="detail-item">
            <span>Network:</span>
            <span>Stellar Testnet</span>
          </div>
          {networkInfo.latency && (
            <div className="detail-item">
              <span>Latency:</span>
              <span className={networkInfo.latency > 500 ? 'slow' : 'fast'}>
                {networkInfo.latency}ms
              </span>
            </div>
          )}
          {networkInfo.lastChecked && (
            <div className="detail-item">
              <span>Last Check:</span>
              <span>{networkInfo.lastChecked.toLocaleTimeString()}</span>
            </div>
          )}
          <button className="refresh-network-btn" onClick={checkNetwork}>
            🔄 Refresh
          </button>
        </div>
      )}
    </div>
  )
}

export default NetworkStatus
