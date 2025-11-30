import './Stepper.css'

interface StepperProps {
  currentStep: number
  depositLocked: boolean
  isActive: boolean
  isEnded: boolean
  currentMonth: number
  totalMonths: number
}

const STEPS = [
  { id: 1, label: 'Create Contract', icon: '📝', description: 'Set up rental terms' },
  { id: 2, label: 'Pay Deposit', icon: '💰', description: 'Tenant pays security deposit' },
  { id: 3, label: 'Sign & Activate', icon: '✍️', description: 'Both parties confirm' },
  { id: 4, label: 'Pay Rent', icon: '🏠', description: 'Monthly payments' },
  { id: 5, label: 'Settle', icon: '🤝', description: 'End lease & return deposit' }
]

export default function Stepper({ depositLocked, isActive, isEnded, currentMonth, totalMonths }: StepperProps) {
  // Determine current step based on contract state
  let activeStep = 1
  
  if (isEnded) {
    activeStep = 5
  } else if (isActive && currentMonth >= totalMonths) {
    activeStep = 5
  } else if (isActive) {
    activeStep = 4
  } else if (depositLocked) {
    activeStep = 3
  } else {
    activeStep = 2
  }

  return (
    <div className="stepper">
      <div className="stepper-header">
        <h3>📋 Rental Journey</h3>
        <span className="step-indicator">Step {activeStep} of {STEPS.length}</span>
      </div>
      
      <div className="stepper-track">
        {STEPS.map((step, index) => {
          const isCompleted = step.id < activeStep
          const isCurrent = step.id === activeStep
          const isPending = step.id > activeStep
          
          return (
            <div 
              key={step.id} 
              className={`step ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''} ${isPending ? 'pending' : ''}`}
            >
              <div className="step-connector">
                {index > 0 && <div className={`connector-line ${isCompleted || isCurrent ? 'filled' : ''}`} />}
              </div>
              
              <div className="step-circle">
                {isCompleted ? '✓' : step.icon}
              </div>
              
              <div className="step-content">
                <span className="step-label">{step.label}</span>
                <span className="step-description">{step.description}</span>
              </div>
            </div>
          )
        })}
      </div>
      
      <div className="stepper-hint">
        {activeStep === 2 && (
          <p>💡 <strong>Next:</strong> Tenant needs to pay the security deposit to proceed.</p>
        )}
        {activeStep === 3 && (
          <p>💡 <strong>Next:</strong> Sign the contract and activate to start the lease.</p>
        )}
        {activeStep === 4 && (
          <p>💡 <strong>Current:</strong> Pay monthly rent on time to build your RentScore!</p>
        )}
        {activeStep === 5 && (
          <p>💡 <strong>Final:</strong> Settle the deposit to complete the rental agreement.</p>
        )}
      </div>
    </div>
  )
}

