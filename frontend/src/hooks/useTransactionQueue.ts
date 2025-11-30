import { useState, useCallback, useRef } from 'react'

export type TransactionStatus = 'pending' | 'processing' | 'success' | 'failed'

export interface QueuedTransaction {
  id: string
  name: string
  status: TransactionStatus
  error?: string
  timestamp: number
  hash?: string
}

export function useTransactionQueue() {
  const [queue, setQueue] = useState<QueuedTransaction[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const processingRef = useRef(false)

  const addToQueue = useCallback((name: string): string => {
    const id = `tx-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    const transaction: QueuedTransaction = {
      id,
      name,
      status: 'pending',
      timestamp: Date.now()
    }
    setQueue(prev => [...prev, transaction])
    return id
  }, [])

  const updateTransaction = useCallback((id: string, updates: Partial<QueuedTransaction>) => {
    setQueue(prev => prev.map(tx => 
      tx.id === id ? { ...tx, ...updates } : tx
    ))
  }, [])

  const processTransaction = useCallback(async <T>(
    id: string,
    fn: () => Promise<T>
  ): Promise<T | null> => {
    updateTransaction(id, { status: 'processing' })
    setIsProcessing(true)
    processingRef.current = true

    try {
      const result = await fn()
      updateTransaction(id, { status: 'success' })
      return result
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Transaction failed'
      updateTransaction(id, { status: 'failed', error: errorMessage })
      return null
    } finally {
      setIsProcessing(false)
      processingRef.current = false
    }
  }, [updateTransaction])

  const removeFromQueue = useCallback((id: string) => {
    setQueue(prev => prev.filter(tx => tx.id !== id))
  }, [])

  const clearCompleted = useCallback(() => {
    setQueue(prev => prev.filter(tx => tx.status === 'pending' || tx.status === 'processing'))
  }, [])

  const clearAll = useCallback(() => {
    if (!processingRef.current) {
      setQueue([])
    }
  }, [])

  const getTransaction = useCallback((id: string) => {
    return queue.find(tx => tx.id === id)
  }, [queue])

  const pendingCount = queue.filter(tx => tx.status === 'pending').length
  const failedCount = queue.filter(tx => tx.status === 'failed').length
  const successCount = queue.filter(tx => tx.status === 'success').length

  return {
    queue,
    isProcessing,
    addToQueue,
    updateTransaction,
    processTransaction,
    removeFromQueue,
    clearCompleted,
    clearAll,
    getTransaction,
    pendingCount,
    failedCount,
    successCount
  }
}

export default useTransactionQueue
