import { useState, useCallback, useEffect } from 'react'
import { AssetItem } from '../components/AssetInventory'
import { CONFIG } from '../config'

const getStorageKey = (contractId?: string) => {
  const id = contractId || CONFIG.CONTRACT_ID || 'default'
  return `smart-rent-vault-assets-${id}`
}

export function useAssetInventory(contractId?: string) {
  const [assets, setAssets] = useState<AssetItem[]>([])

  useEffect(() => {
    const storageKey = getStorageKey(contractId)
    const stored = localStorage.getItem(storageKey)
    if (stored) {
      try {
        setAssets(JSON.parse(stored))
      } catch (e) {
        console.error('Failed to parse stored assets:', e)
      }
    }
  }, [contractId])

  useEffect(() => {
    const storageKey = getStorageKey(contractId)
    localStorage.setItem(storageKey, JSON.stringify(assets))
    
    window.dispatchEvent(new CustomEvent('assetInventoryUpdated', {
      detail: { assets, storageKey, contractId: contractId || CONFIG.CONTRACT_ID }
    }))
  }, [assets, contractId])

  const addAsset = useCallback((asset: Omit<AssetItem, 'id' | 'addedAt'>) => {
    const newAsset: AssetItem = {
      ...asset,
      id: `asset-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      addedAt: Date.now()
    }
    setAssets(prev => [...prev, newAsset])
  }, [])

  const updateAsset = useCallback((id: string, updates: Partial<AssetItem>) => {
    setAssets(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a))
  }, [])

  return { assets, addAsset, updateAsset }
}

export default useAssetInventory

