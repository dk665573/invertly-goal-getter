
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import 'https://deno.land/x/xhr@0.1.0/mod.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { successItem } = await req.json()

    if (!successItem) {
      return new Response(
        JSON.stringify({ error: 'Success item is required' }),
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

    const prompt = `Based on this success action: "${successItem}"

Generate 2-3 specific, actionable daily habits that would help implement this success action. Each habit should be:
- Very specific and measurable
- Actionable (something you can do daily)
- Time-bound when possible
- Include suggested frequency (daily, weekly, monthly, quarterly)

Format your response as a JSON array with this structure:
[
  {
    "title": "Brief habit title (under 50 characters)",
    "description": "Detailed description of the habit",
    "frequency": "daily|weekly|monthly|quarterly"
  }
]

Make sure the habits are concrete actions that directly support achieving the success action.`

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openAIApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a habit formation expert. Generate specific, actionable habits that help people achieve their success actions. Always respond with valid JSON only.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 800,
      }),
    })

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.statusText}`)
    }

    const data = await response.json()
    const content = data.choices[0]?.message?.content?.trim()

    if (!content) {
      throw new Error('No content received from OpenAI')
    }

    let habits
    try {
      habits = JSON.parse(content)
    } catch (parseError) {
      console.error('Failed to parse OpenAI response:', content)
      // Fallback habits if parsing fails
      habits = [
        {
          title: "Daily progress review",
          description: `Review progress on: ${successItem}`,
          frequency: "daily"
        },
        {
          title: "Weekly planning session", 
          description: `Plan specific actions for: ${successItem}`,
          frequency: "weekly"
        }
      ]
    }

    return new Response(
      JSON.stringify({ habits }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error) {
    console.error('Error in generate-habits function:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})
