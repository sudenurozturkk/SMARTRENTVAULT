// Data export utilities

export interface ExportOptions {
  filename?: string
  includeHeaders?: boolean
  dateFormat?: string
}

// Export to CSV
export function exportToCSV<T extends Record<string, any>>(
  data: T[],
  options: ExportOptions = {}
): void {
  if (!data.length) {
    console.warn('No data to export')
    return
  }

  const { filename = 'export', includeHeaders = true } = options
  const headers = Object.keys(data[0])
  
  let csv = ''
  
  if (includeHeaders) {
    csv += headers.map(h => `"${h}"`).join(',') + '\n'
  }
  
  for (const row of data) {
    const values = headers.map(h => {
      const value = row[h]
      if (value === null || value === undefined) return ''
      if (typeof value === 'string') return `"${value.replace(/"/g, '""')}"`
      return String(value)
    })
    csv += values.join(',') + '\n'
  }

  downloadFile(csv, `${filename}.csv`, 'text/csv;charset=utf-8;')
}

// Export to JSON
export function exportToJSON<T>(
  data: T,
  options: ExportOptions = {}
): void {
  const { filename = 'export' } = options
  const json = JSON.stringify(data, null, 2)
  downloadFile(json, `${filename}.json`, 'application/json')
}

// Download file helper
function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// Format transaction history for export
export interface TransactionExport {
  date: string
  type: string
  amount: string
  status: string
  txHash: string
}

export function formatTransactionsForExport(
  transactions: Array<{
    timestamp?: number
    type: string
    amount?: number
    status: string
    hash?: string
  }>
): TransactionExport[] {
  return transactions.map(tx => ({
    date: tx.timestamp ? new Date(tx.timestamp).toISOString() : 'N/A',
    type: tx.type,
    amount: tx.amount ? `${tx.amount} XLM` : 'N/A',
    status: tx.status,
    txHash: tx.hash || 'N/A'
  }))
}

// Export contract summary
export interface ContractSummary {
  contractId: string
  landlord: string
  tenant: string
  monthlyRent: string
  depositAmount: string
  status: string
  currentMonth: number
  totalMonths: number
  exportDate: string
}

export function exportContractSummary(
  contractData: {
    contractId?: string
    landlord?: string
    tenant?: string
    monthlyRent?: number
    depositAmount?: number
    status?: string
    currentMonth?: number
    totalMonths?: number
  },
  format: 'csv' | 'json' = 'json'
): void {
  const summary: ContractSummary = {
    contractId: contractData.contractId || 'N/A',
    landlord: contractData.landlord || 'N/A',
    tenant: contractData.tenant || 'N/A',
    monthlyRent: contractData.monthlyRent ? `${contractData.monthlyRent} XLM` : 'N/A',
    depositAmount: contractData.depositAmount ? `${contractData.depositAmount} XLM` : 'N/A',
    status: contractData.status || 'N/A',
    currentMonth: contractData.currentMonth || 0,
    totalMonths: contractData.totalMonths || 0,
    exportDate: new Date().toISOString()
  }

  const filename = `contract-summary-${Date.now()}`

  if (format === 'csv') {
    exportToCSV([summary], { filename })
  } else {
    exportToJSON(summary, { filename })
  }
}

// Copy to clipboard
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Fallback for older browsers
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const success = document.execCommand('copy')
    document.body.removeChild(textarea)
    return success
  }
}

export default {
  exportToCSV,
  exportToJSON,
  formatTransactionsForExport,
  exportContractSummary,
  copyToClipboard
}
