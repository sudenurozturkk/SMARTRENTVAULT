import { useState, useCallback, useEffect } from 'react'
import { UtilityBill } from '../components/UtilityBills'
import { CONFIG } from '../config'

const getStorageKey = (contractId?: string) => {
  const id = contractId || CONFIG.CONTRACT_ID || 'default'
  return `smart-rent-vault-bills-${id}`
}

export function useUtilityBills(contractId?: string) {
  const [bills, setBills] = useState<UtilityBill[]>([])

  useEffect(() => {
    const storageKey = getStorageKey(contractId)
    const stored = localStorage.getItem(storageKey)
    if (stored) {
      try {
        setBills(JSON.parse(stored))
      } catch (e) {
        console.error('Failed to parse stored bills:', e)
      }
    }
  }, [contractId])

  useEffect(() => {
    const storageKey = getStorageKey(contractId)
    localStorage.setItem(storageKey, JSON.stringify(bills))
    
    window.dispatchEvent(new CustomEvent('utilityBillsUpdated', {
      detail: { bills, storageKey, contractId: contractId || CONFIG.CONTRACT_ID }
    }))
  }, [bills, contractId])

  const addBill = useCallback((bill: Omit<UtilityBill, 'id' | 'createdAt' | 'paid'>) => {
    const newBill: UtilityBill = {
      ...bill,
      id: `bill-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: Date.now(),
      paid: false
    }
    setBills(prev => [...prev, newBill])
  }, [])

  const payBill = useCallback((id: string) => {
    setBills(prev => prev.map(b => 
      b.id === id ? { ...b, paid: true, paidAt: Date.now() } : b
    ))
  }, [])

  return { bills, addBill, payBill }
}

export default useUtilityBills

