// Form validation utilities

export interface ValidationRule {
  validate: (value: any) => boolean
  message: string
}

export interface ValidationResult {
  isValid: boolean
  errors: Record<string, string>
}

// Common validation rules
export const rules = {
  required: (message = 'This field is required'): ValidationRule => ({
    validate: (value) => value !== undefined && value !== null && value !== '',
    message
  }),

  minLength: (min: number, message?: string): ValidationRule => ({
    validate: (value) => typeof value === 'string' && value.length >= min,
    message: message || `Minimum ${min} characters required`
  }),

  maxLength: (max: number, message?: string): ValidationRule => ({
    validate: (value) => typeof value === 'string' && value.length <= max,
    message: message || `Maximum ${max} characters allowed`
  }),

  min: (min: number, message?: string): ValidationRule => ({
    validate: (value) => typeof value === 'number' && value >= min,
    message: message || `Minimum value is ${min}`
  }),

  max: (max: number, message?: string): ValidationRule => ({
    validate: (value) => typeof value === 'number' && value <= max,
    message: message || `Maximum value is ${max}`
  }),

  positive: (message = 'Value must be positive'): ValidationRule => ({
    validate: (value) => typeof value === 'number' && value > 0,
    message
  }),

  integer: (message = 'Value must be a whole number'): ValidationRule => ({
    validate: (value) => Number.isInteger(value),
    message
  }),

  stellarAddress: (message = 'Invalid Stellar address'): ValidationRule => ({
    validate: (value) => {
      if (typeof value !== 'string') return false
      return /^G[A-Z2-7]{55}$/.test(value)
    },
    message
  }),

  email: (message = 'Invalid email address'): ValidationRule => ({
    validate: (value) => {
      if (typeof value !== 'string') return false
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
    },
    message
  }),

  pattern: (regex: RegExp, message = 'Invalid format'): ValidationRule => ({
    validate: (value) => typeof value === 'string' && regex.test(value),
    message
  })
}

// Validate a single field
export function validateField(value: any, fieldRules: ValidationRule[]): string | null {
  for (const rule of fieldRules) {
    if (!rule.validate(value)) {
      return rule.message
    }
  }
  return null
}

// Validate entire form
export function validateForm(
  data: Record<string, any>,
  schema: Record<string, ValidationRule[]>
): ValidationResult {
  const errors: Record<string, string> = {}
  let isValid = true

  for (const [field, fieldRules] of Object.entries(schema)) {
    const error = validateField(data[field], fieldRules)
    if (error) {
      errors[field] = error
      isValid = false
    }
  }

  return { isValid, errors }
}

// Contract-specific validation schemas
export const schemas = {
  initContract: {
    tenantAddress: [rules.required(), rules.stellarAddress()],
    tokenAddress: [rules.required(), rules.stellarAddress()],
    monthlyRent: [rules.required(), rules.positive('Monthly rent must be positive')],
    depositAmount: [rules.required(), rules.min(0, 'Deposit cannot be negative')],
    totalMonths: [rules.required(), rules.positive(), rules.integer(), rules.max(120, 'Maximum 120 months')]
  },

  payDeposit: {
    amount: [rules.required(), rules.positive('Deposit amount must be positive')]
  },

  payRent: {
    amount: [rules.required(), rules.positive('Rent amount must be positive')]
  },

  settleDeposit: {
    landlordAmount: [rules.required(), rules.min(0)],
    tenantAmount: [rules.required(), rules.min(0)]
  },

  rentIncrease: {
    newRent: [rules.required(), rules.positive('New rent must be positive')]
  },

  tenantTransfer: {
    newTenantAddress: [rules.required(), rules.stellarAddress('Invalid new tenant address')]
  }
}

// Format validation error for display
export function formatValidationError(errors: Record<string, string>): string {
  return Object.values(errors).join('. ')
}

export default {
  rules,
  validateField,
  validateForm,
  schemas,
  formatValidationError
}
