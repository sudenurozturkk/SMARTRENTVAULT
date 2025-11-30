import { useState, useCallback } from 'react'

interface RetryOptions {
  maxAttempts?: number
  delayMs?: number
  backoffMultiplier?: number
  onRetry?: (attempt: number, error: Error) => void
}

interface RetryState {
  isLoading: boolean
  error: Error | null
  attempt: number
}

export function useRetry<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  options: RetryOptions = {}
) {
  const {
    maxAttempts = 3,
    delayMs = 1000,
    backoffMultiplier = 2,
    onRetry
  } = options

  const [state, setState] = useState<RetryState>({
    isLoading: false,
    error: null,
    attempt: 0
  })

  const execute = useCallback(async (...args: Parameters<T>): Promise<ReturnType<T> | null> => {
    setState({ isLoading: true, error: null, attempt: 1 })

    let lastError: Error | null = null
    let currentDelay = delayMs

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        setState(prev => ({ ...prev, attempt }))
        const result = await fn(...args)
        setState({ isLoading: false, error: null, attempt })
        return result
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error))
        
        if (attempt < maxAttempts) {
          onRetry?.(attempt, lastError)
          await new Promise(resolve => setTimeout(resolve, currentDelay))
          currentDelay *= backoffMultiplier
        }
      }
    }

    setState({ isLoading: false, error: lastError, attempt: maxAttempts })
    return null
  }, [fn, maxAttempts, delayMs, backoffMultiplier, onRetry])

  const reset = useCallback(() => {
    setState({ isLoading: false, error: null, attempt: 0 })
  }, [])

  return {
    execute,
    reset,
    ...state
  }
}

// Simple retry wrapper function
export async function retry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  delayMs = 1000
): Promise<T> {
  let lastError: Error | null = null

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))
      if (attempt < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, delayMs * attempt))
      }
    }
  }

  throw lastError
}

export default useRetry
