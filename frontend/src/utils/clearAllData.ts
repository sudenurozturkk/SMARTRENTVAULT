/**
 * Clears all localStorage, sessionStorage, cookie and cache data
 */
import { logger } from './logger'

export function clearAllData() {
  try {
    // Clear localStorage
    localStorage.clear()
    logger.log('✅ localStorage cleared')
    
    // Clear sessionStorage
    sessionStorage.clear()
    logger.log('✅ sessionStorage cleared')
    
    // Clear all cookies
    document.cookie.split(";").forEach(function(c) { 
      document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/"); 
    })
    logger.log('✅ cookies cleared')
    
    // Clear IndexedDB
    if ('indexedDB' in window) {
      indexedDB.databases().then(databases => {
        databases.forEach(db => {
          indexedDB.deleteDatabase(db.name)
        })
      })
      logger.log('✅ IndexedDB cleared')
    }
    
    // Clear caches
    if ('caches' in window) {
      caches.keys().then(names => {
        names.forEach(name => caches.delete(name))
      })
      logger.log('✅ caches cleared')
    }
    
    return true
  } catch (error) {
    logger.error('❌ Error clearing data:', error)
    return false
  }
}

/**
 * Clears only smart-rent-vault related data
 */
export function clearSmartRentData() {
  try {
    const keysToRemove: string[] = []
    
    // Find all localStorage keys
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && (
        key.startsWith('smart-rent-vault') ||
        key.includes('tenant_signed') ||
        key.includes('landlord_signed') ||
        key.includes('contract') ||
        key.includes('freighter')
      )) {
        keysToRemove.push(key)
      }
    }
    
    // Remove found keys
    keysToRemove.forEach(key => {
      try {
        localStorage.removeItem(key)
      } catch (e) {
        logger.warn(`Failed to remove key: ${key}`, e)
      }
    })
    
    // Clear sessionStorage
    sessionStorage.clear()
    
    // Clear cookies
    document.cookie.split(";").forEach(function(c) { 
      if (c.includes('system_reset') || c.includes('smart-rent')) {
        document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/")
      }
    })
    
    logger.log(`✅ Cleared ${keysToRemove.length} localStorage keys`)
    return true
  } catch (error) {
    logger.error('❌ Error clearing smart-rent data:', error)
    return false
  }
}

