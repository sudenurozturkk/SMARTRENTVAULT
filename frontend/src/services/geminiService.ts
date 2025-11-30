export interface EvictionAnalysis {
  isLegal: boolean
  legalityScore: number
  riskLevel: 'low' | 'medium' | 'high'
  tenantRights: string[]
  landlordRights: string[]
  recommendations: string[]
  legalBasis?: string
}

export async function analyzeEvictionRequest(
  reason: string,
  message: string,
  hasOtherProperty: boolean,
  evictionDate: string
): Promise<EvictionAnalysis> {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY

  if (!apiKey) {
    // Mock response if API key is not set
    return {
      isLegal: true,
      legalityScore: 75,
      riskLevel: 'medium',
      tenantRights: [
        'You have the right to dispute the eviction request',
        'You can request a 2-month notice period',
        'Your deposit remains locked during disputes'
      ],
      landlordRights: [
        'Landlord can request eviction for self-use if they have no other property',
        'Landlord must provide valid reason and notice period'
      ],
      recommendations: [
        'Review the eviction reason carefully',
        'Consult with a lawyer if you believe the eviction is unfair',
        'You can dispute this request through the platform'
      ],
      legalBasis: 'Turkish Rental Law (Borçlar Kanunu)'
    }
  }

  try {
    const prompt = `You are a legal expert specializing in Turkish rental law (Borçlar Kanunu). Analyze this eviction request:

Reason: ${reason}
Message: ${message}
Landlord has other property: ${hasOtherProperty ? 'Yes' : 'No'}
Requested eviction date: ${evictionDate}

Provide a detailed legal analysis in Turkish. Consider:
1. Is this eviction request legally valid under Turkish law?
2. What are the tenant's rights in this situation?
3. What are the landlord's rights?
4. What recommendations would you give to the tenant?
5. What is the legal basis for your assessment?

Respond in JSON format with this structure:
{
  "isLegal": boolean,
  "legalityScore": number (0-100),
  "riskLevel": "low" | "medium" | "high",
  "tenantRights": string[],
  "landlordRights": string[],
  "recommendations": string[],
  "legalBasis": string
}`

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: prompt
            }]
          }]
        })
      }
    )

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.statusText}`)
    }

    const data = await response.json()
    const text = data.candidates[0]?.content?.parts[0]?.text

    if (!text) {
      throw new Error('No response from Gemini API')
    }

    // Try to extract JSON from the response
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      const analysis = JSON.parse(jsonMatch[0])
      return analysis as EvictionAnalysis
    }

    // Fallback to mock response
    return {
      isLegal: true,
      legalityScore: 75,
      riskLevel: 'medium',
      tenantRights: ['You have the right to dispute'],
      landlordRights: ['Landlord can request eviction'],
      recommendations: ['Review the request carefully'],
      legalBasis: 'Turkish Rental Law'
    }
  } catch (error) {
    console.error('Error analyzing eviction request:', error)
    // Return mock response on error
    return {
      isLegal: true,
      legalityScore: 75,
      riskLevel: 'medium',
      tenantRights: [
        'You have the right to dispute the eviction request',
        'You can request a 2-month notice period'
      ],
      landlordRights: [
        'Landlord can request eviction for valid reasons',
        'Landlord must provide proper notice'
      ],
      recommendations: [
        'Review the eviction reason carefully',
        'Consult with a lawyer if needed',
        'You can dispute this request through the platform'
      ],
      legalBasis: 'Turkish Rental Law (Borçlar Kanunu)'
    }
  }
}

