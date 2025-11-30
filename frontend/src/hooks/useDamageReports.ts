import { useState, useCallback, useEffect, useRef } from 'react'
import { DamageItem } from '../components/DamageReport'
import { CONFIG } from '../config'

// Contract ID bazlı storage key - her iki taraf da aynı veriyi görür
const getStorageKey = (contractId?: string) => {
  const id = contractId || CONFIG.CONTRACT_ID || 'default'
  return `smart-rent-vault-damages-${id}`
}

export function useDamageReports(contractId?: string) {
  const [damages, setDamages] = useState<DamageItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const contractIdRef = useRef<string>(contractId || CONFIG.CONTRACT_ID || 'default')

  // Update contract ID ref when it changes
  useEffect(() => {
    const currentId = contractId || CONFIG.CONTRACT_ID || 'default'
    if (contractIdRef.current !== currentId) {
      contractIdRef.current = currentId
      // Reload data when contract changes
      const storageKey = getStorageKey(currentId)
      const stored = localStorage.getItem(storageKey)
      if (stored) {
        try {
          setDamages(JSON.parse(stored))
        } catch (e) {
          console.error('Failed to parse stored damages:', e)
        }
      } else {
        setDamages([])
      }
    }
  }, [contractId, CONFIG.CONTRACT_ID])

  // Load from localStorage on mount and when contract changes
  useEffect(() => {
    const currentId = contractId || CONFIG.CONTRACT_ID || 'default'
    const storageKey = getStorageKey(currentId)
    const stored = localStorage.getItem(storageKey)
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        setDamages(parsed)
        console.log('[DamageReports] Loaded from storage:', parsed.length, 'items')
      } catch (e) {
        console.error('Failed to parse stored damages:', e)
      }
    } else {
      setDamages([])
    }
  }, [contractId])

  // Save to localStorage on change
  useEffect(() => {
    if (damages.length === 0) return // Don't save empty array on initial load
    
    const currentId = contractId || CONFIG.CONTRACT_ID || 'default'
    const storageKey = getStorageKey(currentId)
    const dataString = JSON.stringify(damages)
    
    localStorage.setItem(storageKey, dataString)
    console.log('[DamageReports] Saved to storage:', damages.length, 'items, key:', storageKey)
    
    // Custom event gönder - aynı tab'da da çalışır
    window.dispatchEvent(new CustomEvent('damageReportsUpdated', {
      detail: { damages, storageKey, contractId: currentId }
    }))
    
    // BroadcastChannel kullan - daha güvenilir
    try {
      const channel = new BroadcastChannel('damage-reports-channel')
      channel.postMessage({ storageKey, damages, contractId: currentId })
      channel.close()
    } catch (e) {
      console.warn('BroadcastChannel not supported:', e)
    }
  }, [damages, contractId])

  // Listen for storage changes from other tabs/windows and custom events
  useEffect(() => {
    const currentId = contractId || CONFIG.CONTRACT_ID || 'default'
    const storageKey = getStorageKey(currentId)
    
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === storageKey && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue)
          console.log('[DamageReports] Storage event received:', parsed.length, 'items')
          setDamages(parsed)
        } catch (e) {
          console.error('Failed to parse storage update:', e)
        }
      }
    }

    const handleCustomUpdate = (e: CustomEvent) => {
      const detail = e.detail as { storageKey: string; damages: DamageItem[]; contractId: string }
      if (detail?.storageKey === storageKey || detail?.contractId === currentId) {
        console.log('[DamageReports] Custom event received:', detail.damages.length, 'items')
        setDamages(detail.damages)
      }
    }

    // BroadcastChannel listener
    let broadcastChannel: BroadcastChannel | null = null
    try {
      broadcastChannel = new BroadcastChannel('damage-reports-channel')
      broadcastChannel.onmessage = (e) => {
        const { storageKey: msgKey, damages: msgDamages, contractId: msgContractId } = e.data
        if (msgKey === storageKey || msgContractId === currentId) {
          console.log('[DamageReports] BroadcastChannel message received:', msgDamages.length, 'items')
          setDamages(msgDamages)
        }
      }
    } catch (e) {
      console.warn('BroadcastChannel not supported:', e)
    }

    // Periyodik kontrol (her 1 saniyede bir - daha sık)
    const checkInterval = setInterval(() => {
      const stored = localStorage.getItem(storageKey)
      if (stored) {
        try {
          const parsed = JSON.parse(stored)
          setDamages(prev => {
            // Sadece farklıysa güncelle
            const prevStr = JSON.stringify(prev)
            const parsedStr = JSON.stringify(parsed)
            if (prevStr !== parsedStr) {
              console.log('[DamageReports] Polling detected change:', parsed.length, 'items')
              return parsed
            }
            return prev
          })
        } catch (e) {
          console.error('Failed to parse stored damages:', e)
        }
      }
    }, 1000) // 1 saniye

    window.addEventListener('storage', handleStorageChange)
    window.addEventListener('damageReportsUpdated', handleCustomUpdate as EventListener)
    
    return () => {
      clearInterval(checkInterval)
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('damageReportsUpdated', handleCustomUpdate as EventListener)
      if (broadcastChannel) {
        broadcastChannel.close()
      }
    }
  }, [contractId])

  const addDamage = useCallback((damage: Omit<DamageItem, 'id' | 'status' | 'createdAt'>) => {
    setIsLoading(true)
    
    // Simulate network delay
    setTimeout(() => {
      const newDamage: DamageItem = {
        ...damage,
        id: `damage-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        status: 'pending',
        createdAt: Date.now()
      }
      
      setDamages(prev => [newDamage, ...prev])
      setIsLoading(false)
    }, 500)
  }, [])

  const approveDamage = useCallback((id: string) => {
    setIsLoading(true)
    
    setTimeout(() => {
      setDamages(prev => prev.map(d => {
        if (d.id === id) {
          return {
            ...d,
            status: 'resolved',
            resolution: {
              finalAmount: d.estimatedCost,
              paidBy: 'landlord',
              resolvedAt: Date.now()
            }
          }
        }
        return d
      }))
      setIsLoading(false)
    }, 500)
  }, [])

  const rejectDamage = useCallback((id: string, _reason: string) => {
    setIsLoading(true)
    
    setTimeout(() => {
      setDamages(prev => prev.map(d => 
        d.id === id ? { ...d, status: 'rejected' } : d
      ))
      setIsLoading(false)
    }, 500)
  }, [])

  const counterOffer = useCallback((id: string, amount: number, note: string) => {
    setIsLoading(true)
    const currentId = contractId || CONFIG.CONTRACT_ID || 'default'
    const storageKey = getStorageKey(currentId)
    
    setTimeout(() => {
      setDamages(prev => {
        const updated = prev.map(d => 
          d.id === id 
            ? { ...d, status: 'negotiating', counterOffer: amount, counterOfferNote: note }
            : d
        )
        
        // Force update to trigger storage sync
        localStorage.setItem(storageKey, JSON.stringify(updated))
        
        // Broadcast update
        window.dispatchEvent(new CustomEvent('damageReportsUpdated', {
          detail: { damages: updated, storageKey, contractId: currentId }
        }))
        
        // Use BroadcastChannel if available
        try {
          const channel = new BroadcastChannel('damage-reports-channel')
          channel.postMessage({ type: 'update', damages: updated, contractId: currentId })
          channel.close()
        } catch (e) {
          // BroadcastChannel not supported
        }
        
        return updated
      })
      setIsLoading(false)
    }, 500)
  }, [contractId])

  const acceptCounterOffer = useCallback((id: string) => {
    setIsLoading(true)
    
    setTimeout(() => {
      setDamages(prev => prev.map(d => {
        if (d.id === id && d.counterOffer) {
          return {
            ...d,
            status: 'resolved',
            resolution: {
              finalAmount: d.counterOffer,
              paidBy: 'landlord',
              resolvedAt: Date.now()
            }
          }
        }
        return d
      }))
      setIsLoading(false)
    }, 500)
  }, [])

  const rejectCounterOffer = useCallback((id: string) => {
    setIsLoading(true)
    
    setTimeout(() => {
      setDamages(prev => prev.map(d => 
        d.id === id ? { ...d, status: 'rejected' } : d
      ))
      setIsLoading(false)
    }, 500)
  }, [])

  const clearResolved = useCallback(() => {
    setDamages(prev => prev.filter(d => d.status !== 'resolved' && d.status !== 'rejected'))
  }, [])

  const pendingCount = damages.filter(d => d.status === 'pending').length
  const negotiatingCount = damages.filter(d => d.status === 'negotiating').length

  return {
    damages,
    isLoading,
    addDamage,
    approveDamage,
    rejectDamage,
    counterOffer,
    acceptCounterOffer,
    rejectCounterOffer,
    clearResolved,
    pendingCount,
    negotiatingCount
  }
}

export default useDamageReports

