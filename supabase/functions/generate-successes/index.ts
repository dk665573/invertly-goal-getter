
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
    const { goal, failures } = await req.json()

    const prompt = `Given the goal: "${goal}" and these specific failure scenarios:
${failures.map((failure: string, index: number) => `${index + 1}. ${failure}`).join('\n')}

For each failure scenario, generate a specific, actionable success strategy that directly addresses and overcomes that particular failure. Each success action should be:
- Concrete and implementable
- Directly targeted at the root cause of the failure
- Actionable (starts with a verb)
- Specific to the context of the goal

Do NOT just say "do the opposite" - instead provide strategic, practical actions.

Examples:
Failure: "Delaying action due to fear, perfectionism, or overthinking"
Success: "Take imperfect action within 24 hours and iterate based on feedback"

Failure: "Lack of consistent daily practice"
Success: "Schedule 15-minute daily practice sessions at the same time each day"

Return exactly 5 success actions, one per line, without numbering or bullet points.`

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.7
      })
    })

    if (!response.ok) {
      console.error('OpenAI API error:', response.status, response.statusText)
      throw new Error('OpenAI API request failed')
    }

    const data = await response.json()
    console.log('OpenAI response:', data)
    
    const generatedSuccesses = data.choices[0].message.content
      .split('\n')
      .filter((line: string) => line.trim())
      .map((line: string) => line.replace(/^\d+\.\s*/, '').trim()) // Remove any numbering
      .slice(0, 5)

    // Pad with empty strings if we got less than 5
    while (generatedSuccesses.length < 5) {
      generatedSuccesses.push('')
    }

    console.log('Generated successes:', generatedSuccesses)

    return new Response(
      JSON.stringify({ successes: generatedSuccesses }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in generate-successes:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
