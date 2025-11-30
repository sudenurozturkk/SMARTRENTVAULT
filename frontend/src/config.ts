export const CONFIG = {
  RPC_URL: import.meta.env.VITE_RPC_URL || 'https://soroban-testnet.stellar.org',
  NETWORK_PASSPHRASE: import.meta.env.VITE_NETWORK_PASSPHRASE || 'Test SDF Network ; September 2015',
  CONTRACT_ID: import.meta.env.VITE_CONTRACT_ID || '',
  TOKEN_ADDRESS: import.meta.env.VITE_TOKEN_ADDRESS || '',
} as const

export const STROOPS_PER_XLM = 10_000_000n

export function toStroops(xlm: number | string): bigint {
  // Handle locale-specific decimal separators (comma or dot)
  const normalized = String(xlm).replace(',', '.')
  const num = Number(normalized)
  if (isNaN(num)) {
    throw new Error(`Invalid number: ${xlm}`)
  }
  return BigInt(Math.floor(num * 10_000_000))
}

export function fromStroops(stroops: bigint | number): string {
  const value = Number(stroops) / 10_000_000
  return value.toFixed(7).replace(/\.?0+$/, '')
}

export function formatAddress(address: string, chars = 4): string {
  if (!address) return ''
  return `${address.slice(0, chars)}...${address.slice(-chars)}`
}

export function formatXLM(stroops: bigint | number): string {
  return `${fromStroops(stroops)} XLM`
}

