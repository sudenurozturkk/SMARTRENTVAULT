import { useState, useRef } from 'react'
import './DamageReport.css'

export interface DamageItem {
  id: string
  title: string
  description: string
  location: string
  images: string[] // Base64 encoded images
  estimatedCost: number
  status: 'pending' | 'approved' | 'rejected' | 'negotiating' | 'resolved'
  createdAt: number
  createdBy: 'tenant' | 'landlord'
  counterOffer?: number
  counterOfferNote?: string
  resolution?: {
    finalAmount: number
    paidBy: 'tenant' | 'landlord' | 'deposit'
    resolvedAt: number
  }
}

interface DamageReportProps {
  onSubmit: (damage: Omit<DamageItem, 'id' | 'status' | 'createdAt'>) => void
  isLoading?: boolean
}

const LOCATION_OPTIONS = [
  'Salon',
  'Yatak Odası',
  'Mutfak',
  'Banyo',
  'Tuvalet',
  'Balkon',
  'Koridor',
  'Giriş',
  'Diğer'
]

export function DamageReport({ onSubmit, isLoading }: DamageReportProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [estimatedCost, setEstimatedCost] = useState('')
  const [images, setImages] = useState<string[]>([])
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return

    if (images.length + files.length > 5) {
      setError('Maximum 5 images allowed')
      return
    }

    Array.from(files).forEach(file => {
      if (file.size > 5 * 1024 * 1024) {
        setError('Each image must be less than 5MB')
        return
      }

      const reader = new FileReader()
      reader.onload = (event) => {
        if (event.target?.result) {
          setImages(prev => [...prev, event.target!.result as string])
        }
      }
      reader.readAsDataURL(file)
    })

    setError('')
  }

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!title.trim()) {
      setError('Please enter a title')
      return
    }
    if (!description.trim()) {
      setError('Please describe the damage')
      return
    }
    if (!location) {
      setError('Please select a location')
      return
    }
    if (!estimatedCost || parseFloat(estimatedCost) <= 0) {
      setError('Please enter a valid estimated cost')
      return
    }
    if (images.length === 0) {
      setError('Please upload at least one image')
      return
    }

    onSubmit({
      title: title.trim(),
      description: description.trim(),
      location,
      images,
      estimatedCost: parseFloat(estimatedCost),
      createdBy: 'tenant'
    })

    // Reset form
    setTitle('')
    setDescription('')
    setLocation('')
    setEstimatedCost('')
    setImages([])
  }

  return (
    <div className="damage-report">
      <div className="damage-report-header">
        <h3>🔧 Report Damage</h3>
        <p>Upload photos and describe the damage to request repair</p>
      </div>

      <form onSubmit={handleSubmit} className="damage-form">
        <div className="form-group">
          <label htmlFor="damage-title">Damage Title *</label>
          <input
            id="damage-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Broken window handle"
            maxLength={100}
          />
        </div>

        <div className="form-group">
          <label htmlFor="damage-location">Location *</label>
          <select
            id="damage-location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          >
            <option value="">Select location...</option>
            {LOCATION_OPTIONS.map(loc => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="damage-description">Description *</label>
          <textarea
            id="damage-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the damage in detail..."
            rows={4}
            maxLength={500}
          />
          <span className="char-count">{description.length}/500</span>
        </div>

        <div className="form-group">
          <label htmlFor="damage-cost">Estimated Repair Cost (XLM) *</label>
          <input
            id="damage-cost"
            type="number"
            value={estimatedCost}
            onChange={(e) => setEstimatedCost(e.target.value)}
            placeholder="0.00"
            min="0"
            step="0.01"
          />
        </div>

        <div className="form-group">
          <label>Photos * (max 5)</label>
          <div className="image-upload-area">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageUpload}
              style={{ display: 'none' }}
            />
            
            <div className="image-previews">
              {images.map((img, index) => (
                <div key={index} className="image-preview">
                  <img src={img} alt={`Damage ${index + 1}`} />
                  <button
                    type="button"
                    className="remove-image"
                    onClick={() => removeImage(index)}
                  >
                    ×
                  </button>
                </div>
              ))}
              
              {images.length < 5 && (
                <button
                  type="button"
                  className="add-image-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <span className="add-icon">📷</span>
                  <span>Add Photo</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {error && <div className="form-error">{error}</div>}

        <button 
          type="submit" 
          className="submit-damage-btn"
          disabled={isLoading}
        >
          {isLoading ? '⏳ Submitting...' : '📤 Submit Damage Report'}
        </button>
      </form>
    </div>
  )
}

export default DamageReport

