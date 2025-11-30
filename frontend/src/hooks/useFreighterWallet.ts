import { useState, useEffect, useCallback } from 'react'
import { isConnected, getPublicKey, signTransaction, setAllowed } from '@stellar/freighter-api'
import { logger } from '../utils/logger'

const STORAGE_KEY = 'smart_rent_vault_wallet'

export function useFreighterWallet() {
  const [publicKey, setPublicKey] = useState<string | null>(null)
  const [connected, setConnected] = useState(false)
  const [loading, setLoading] = useState(true)

  const checkConnection = useCallback(async () => {
    try {
      // Check if user manually disconnected
      const wasDisconnected = localStorage.getItem(STORAGE_KEY) === 'disconnected'
      if (wasDisconnected) {
        setLoading(false)
        return
      }

      const isFreighterConnected = await isConnected()
      if (isFreighterConnected) {
        const key = await getPublicKey()
        setPublicKey(key)
        setConnected(true)
        localStorage.setItem(STORAGE_KEY, 'connected')
      }
    } catch (e) {
      logger.error('Connection check failed:', e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    checkConnection()
  }, [checkConnection])

  const connect = useCallback(async () => {
    try {
      setLoading(true)
      await setAllowed()
      const key = await getPublicKey()
      setPublicKey(key)
      setConnected(true)
      localStorage.setItem(STORAGE_KEY, 'connected')
    } catch (e) {
      logger.error('Connection failed:', e)
    } finally {
      setLoading(false)
    }
  }, [])

  const disconnect = useCallback(() => {
    setPublicKey(null)
    setConnected(false)
    localStorage.setItem(STORAGE_KEY, 'disconnected')
    // Clear any cached contract data
    sessionStorage.clear()
  }, [])

  const sign = useCallback(async (xdr: string): Promise<string> => {
    const signed = await signTransaction(xdr, {
      networkPassphrase: 'Test SDF Network ; September 2015'
    })
    return signed
  }, [])

  return {
    publicKey,
    isConnected: connected,
    isLoading: loading,
    connect,
    disconnect,
    sign
  }
}

