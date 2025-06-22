
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { goal } = await req.json()

    if (!goal || !goal.trim()) {
      return new Response(
        JSON.stringify({ error: 'Goal is required' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    const openAIApiKey = Deno.env.get('OPENAI_API_KEY')
    if (!openAIApiKey) {
      return new Response(
        JSON.stringify({ error: 'OpenAI API key not configured' }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    const prompt = `Given the goal: "${goal}", generate exactly 5 specific, realistic ways someone could fail at achieving this goal. 

Each failure should be:
- Specific and detailed (not generic)
- Realistic and common
- Actionable (something that can be addressed)
- Different from the others

Focus on behavioral, strategic, and practical failures rather than external circumstances.

Examples for context:
Goal: "Get in better shape"
- Delaying action due to fear, perfectionism, or overthinking
- Inconsistent workout schedule without accountability
- Focusing only on exercise while ignoring nutrition
- Setting unrealistic expectations and giving up after setbacks
- Lack of progress tracking and measurable milestones

Return exactly 5 failures, one per line, without numbering or bullet points.`

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${openAIApiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 400,
        temperature: 0.7
      })
    })

    if (!response.ok) {
      console.error('OpenAI API error:', response.status, response.statusText)
      const errorText = await response.text()
      console.error('OpenAI error response:', errorText)
      throw new Error(`OpenAI API request failed: ${response.status}`)
    }

    const data = await response.json()
    console.log('OpenAI response:', data)
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      throw new Error('Invalid response from OpenAI')
    }
    
    const generatedFailures = data.choices[0].message.content
      .split('\n')
      .filter((line: string) => line.trim())
      .map((line: string) => line.replace(/^\d+\.\s*/, '').trim()) // Remove any numbering
      .slice(0, 5)

    // Pad with empty strings if we got less than 5
    while (generatedFailures.length < 5) {
      generatedFailures.push('')
    }

    console.log('Generated failures:', generatedFailures)

    return new Response(
      JSON.stringify({ failures: generatedFailures }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in generate-failures:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
