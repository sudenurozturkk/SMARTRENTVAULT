import { useState, useCallback, useEffect } from 'react'
import { Activity, ActivityType } from '../components/ActivityLog'
import { CONFIG } from '../config'

const getStorageKey = (contractId?: string) => {
  const id = contractId || CONFIG.CONTRACT_ID || 'default'
  return `smart-rent-vault-activities-${id}`
}

export function useActivityLog(contractId?: string) {
  const [activities, setActivities] = useState<Activity[]>([])

  useEffect(() => {
    const storageKey = getStorageKey(contractId)
    const stored = localStorage.getItem(storageKey)
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        setActivities(parsed)
      } catch (e) {
        console.error('Failed to parse stored activities:', e)
      }
    }
  }, [contractId])

  useEffect(() => {
    if (activities.length === 0) return
    
    const storageKey = getStorageKey(contractId)
    localStorage.setItem(storageKey, JSON.stringify(activities))
    
    window.dispatchEvent(new CustomEvent('activityLogUpdated', {
      detail: { activities, storageKey, contractId: contractId || CONFIG.CONTRACT_ID }
    }))
  }, [activities, contractId])

  // Listen for updates
  useEffect(() => {
    const storageKey = getStorageKey(contractId)
    
    const handleCustomUpdate = (e: CustomEvent) => {
      const detail = e.detail as { storageKey: string; activities: Activity[]; contractId: string }
      if (detail?.storageKey === storageKey || detail?.contractId === (contractId || CONFIG.CONTRACT_ID)) {
        setActivities(detail.activities)
      }
    }

    const checkInterval = setInterval(() => {
      const stored = localStorage.getItem(storageKey)
      if (stored) {
        try {
          const parsed = JSON.parse(stored)
          setActivities(prev => {
            if (JSON.stringify(prev) !== JSON.stringify(parsed)) {
              return parsed
            }
            return prev
          })
        } catch (e) {
          console.error('Failed to parse stored activities:', e)
        }
      }
    }, 1000)

    window.addEventListener('activityLogUpdated', handleCustomUpdate as EventListener)
    
    return () => {
      clearInterval(checkInterval)
      window.removeEventListener('activityLogUpdated', handleCustomUpdate as EventListener)
    }
  }, [contractId])

  const addActivity = useCallback((
    type: ActivityType,
    actor: 'tenant' | 'landlord' | 'system',
    title: string,
    description: string,
    metadata?: Activity['metadata']
  ) => {
    const newActivity: Activity = {
      id: `activity-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type,
      timestamp: Date.now(),
      actor,
      title,
      description,
      metadata
    }
    setActivities(prev => [newActivity, ...prev].slice(0, 100)) // Keep last 100
  }, [])

  return { activities, addActivity }
}

export default useActivityLog

