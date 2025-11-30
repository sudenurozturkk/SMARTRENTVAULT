import { useState, useCallback, useEffect, useRef } from 'react'
import { EvictionRequest } from '../components/EvictionRequestView'
import { EvictionRequestData } from '../components/EvictionRequestForm'
import { analyzeEvictionRequest, EvictionAnalysis } from '../services/geminiService'
import { CONFIG } from '../config'

const REASON_LABELS: Record<string, string> = {
  SelfUse: 'Self Use',
  Renov: 'Renovation',
  Sale: 'Sale',
  Misuse: 'Misuse',
  NonPay: 'Non-Payment'
}

const getStorageKey = (contractId?: string) => {
  const id = contractId || CONFIG.CONTRACT_ID || 'default'
  return `smart-rent-vault-evictions-${id}`
}

export function useEvictionRequests(contractId?: string) {
  const [requests, setRequests] = useState<EvictionRequest[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const contractIdRef = useRef<string>(contractId || CONFIG.CONTRACT_ID || 'default')

  useEffect(() => {
    contractIdRef.current = contractId || CONFIG.CONTRACT_ID || 'default'
    const currentContractId = contractIdRef.current
    const storageKey = getStorageKey(currentContractId)
    
    const stored = localStorage.getItem(storageKey)
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        setRequests(parsed)
      } catch (e) {
        console.error('Failed to parse stored eviction requests:', e)
      }
    }
  }, [contractId, CONFIG.CONTRACT_ID])

  useEffect(() => {
    if (requests.length === 0) return
    
    const currentContractId = contractId || CONFIG.CONTRACT_ID || 'default'
    const storageKey = getStorageKey(currentContractId)
    localStorage.setItem(storageKey, JSON.stringify(requests))
    
    window.dispatchEvent(new CustomEvent('evictionRequestsUpdated', {
      detail: { requests, storageKey, contractId: currentContractId }
    }))
  }, [requests, contractId])

  useEffect(() => {
    const currentContractId = contractId || CONFIG.CONTRACT_ID || 'default'
    const storageKey = getStorageKey(currentContractId)
    
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === storageKey && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue)
          setRequests(parsed)
        } catch (e) {
          console.error('Failed to parse stored eviction requests:', e)
        }
      }
    }

    const handleCustomUpdate = (e: CustomEvent) => {
      const detail = e.detail as { storageKey: string; requests: EvictionRequest[]; contractId: string }
      if (detail?.storageKey === storageKey || detail?.contractId === currentContractId) {
        setRequests(detail.requests)
      }
    }

    let broadcastChannel: BroadcastChannel | null = null
    try {
      broadcastChannel = new BroadcastChannel('eviction-requests-channel')
      broadcastChannel.onmessage = (e) => {
        const { storageKey: msgKey, requests: msgRequests, contractId: msgContractId } = e.data
        if (msgKey === storageKey || msgContractId === currentContractId) {
          setRequests(msgRequests)
        }
      }
    } catch (e) {
      console.warn('BroadcastChannel not supported:', e)
    }

    const checkInterval = setInterval(() => {
      const stored = localStorage.getItem(storageKey)
      if (stored) {
        try {
          const parsed = JSON.parse(stored)
          setRequests(prev => {
            const prevStr = JSON.stringify(prev)
            const parsedStr = JSON.stringify(parsed)
            if (prevStr !== parsedStr) {
              return parsed
            }
            return prev
          })
        } catch (e) {
          console.error('Failed to parse stored eviction requests:', e)
        }
      }
    }, 1000)

    window.addEventListener('storage', handleStorageChange)
    window.addEventListener('evictionRequestsUpdated', handleCustomUpdate as EventListener)
    
    return () => {
      clearInterval(checkInterval)
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('evictionRequestsUpdated', handleCustomUpdate as EventListener)
      if (broadcastChannel) {
        broadcastChannel.close()
      }
    }
  }, [contractId])

  const submitRequest = useCallback(async (data: EvictionRequestData): Promise<EvictionAnalysis | null> => {
    setIsAnalyzing(true)
    const currentContractId = contractId || CONFIG.CONTRACT_ID || 'default'
    const storageKey = getStorageKey(currentContractId)
    
    try {
      // Analyze with AI
      const analysis = await analyzeEvictionRequest(
        data.reason,
        data.message,
        data.hasOtherProperty,
        data.evictionDate
      )

      // Create request
      const newRequest: EvictionRequest = {
        id: `eviction-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        reason: data.reason,
        reasonLabel: REASON_LABELS[data.reason] || data.reason,
        message: data.message,
        hasOtherProperty: data.hasOtherProperty,
        evictionDate: data.evictionDate,
        createdAt: Date.now(),
        status: 'pending',
        analysis
      }

      setRequests(prev => {
        const updated = [newRequest, ...prev]
        localStorage.setItem(storageKey, JSON.stringify(updated))
        
        window.dispatchEvent(new CustomEvent('evictionRequestsUpdated', {
          detail: { requests: updated, storageKey, contractId: currentContractId }
        }))
        
        try {
          const channel = new BroadcastChannel('eviction-requests-channel')
          channel.postMessage({ type: 'update', requests: updated, contractId: currentContractId })
          channel.close()
        } catch (e) {
          // BroadcastChannel not supported
        }
        
        return updated
      })

      return analysis
    } catch (error) {
      console.error('Error submitting eviction request:', error)
      return null
    } finally {
      setIsAnalyzing(false)
    }
  }, [contractId])

  const acceptRequest = useCallback((id: string) => {
    setIsLoading(true)
    const currentContractId = contractId || CONFIG.CONTRACT_ID || 'default'
    const storageKey = getStorageKey(currentContractId)
    
    setTimeout(() => {
      setRequests(prev => {
        const updated = prev.map(r => 
          r.id === id ? { ...r, status: 'accepted' as const } : r
        )
        localStorage.setItem(storageKey, JSON.stringify(updated))
        
        window.dispatchEvent(new CustomEvent('evictionRequestsUpdated', {
          detail: { requests: updated, storageKey, contractId: currentContractId }
        }))
        
        try {
          const channel = new BroadcastChannel('eviction-requests-channel')
          channel.postMessage({ type: 'update', requests: updated, contractId: currentContractId })
          channel.close()
        } catch (e) {
          // BroadcastChannel not supported
        }
        
        return updated
      })
      setIsLoading(false)
    }, 500)
  }, [contractId])

  const rejectRequest = useCallback((id: string, reason: string) => {
    setIsLoading(true)
    const currentContractId = contractId || CONFIG.CONTRACT_ID || 'default'
    const storageKey = getStorageKey(currentContractId)
    
    setTimeout(() => {
      setRequests(prev => {
        const updated = prev.map(r => 
          r.id === id ? { ...r, status: 'rejected' as const } : r
        )
        localStorage.setItem(storageKey, JSON.stringify(updated))
        
        window.dispatchEvent(new CustomEvent('evictionRequestsUpdated', {
          detail: { requests: updated, storageKey, contractId: currentContractId }
        }))
        
        try {
          const channel = new BroadcastChannel('eviction-requests-channel')
          channel.postMessage({ type: 'update', requests: updated, contractId: currentContractId })
          channel.close()
        } catch (e) {
          // BroadcastChannel not supported
        }
        
        return updated
      })
      setIsLoading(false)
    }, 500)
  }, [contractId])

  const disputeRequest = useCallback((id: string) => {
    setIsLoading(true)
    const currentContractId = contractId || CONFIG.CONTRACT_ID || 'default'
    const storageKey = getStorageKey(currentContractId)
    
    setTimeout(() => {
      setRequests(prev => {
        const updated = prev.map(r => 
          r.id === id ? { ...r, status: 'disputed' as const } : r
        )
        localStorage.setItem(storageKey, JSON.stringify(updated))
        
        window.dispatchEvent(new CustomEvent('evictionRequestsUpdated', {
          detail: { requests: updated, storageKey, contractId: currentContractId }
        }))
        
        try {
          const channel = new BroadcastChannel('eviction-requests-channel')
          channel.postMessage({ type: 'update', requests: updated, contractId: currentContractId })
          channel.close()
        } catch (e) {
          // BroadcastChannel not supported
        }
        
        return updated
      })
      setIsLoading(false)
    }, 500)
  }, [contractId])

  const activeRequest = requests.find(r => r.status === 'pending') || null

  return {
    requests,
    activeRequest,
    isLoading,
    isAnalyzing,
    submitRequest,
    acceptRequest,
    rejectRequest,
    disputeRequest
  }
}

export default useEvictionRequests

