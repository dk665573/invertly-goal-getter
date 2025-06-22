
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

    if (!successItem || !successItem.trim()) {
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

Generate exactly 1-2 VERY specific, actionable daily habits that would help implement this success action. Each habit should be:
- Extremely specific and measurable (include numbers, amounts when possible)
- Actionable (something concrete you can do)
- Small enough to do consistently
- VERY concise (under 40 characters for title)
- Include suggested frequency (daily, weekly, monthly, quarterly)
- MUST NOT include specific times or dates (like "at 7 AM", "every Sunday 2 PM") as these will be set separately

Examples of GOOD habits:
- "Read 10 pages daily"
- "Write 300 words"
- "Do 20 push-ups"
- "Review budget weekly"
- "Save $50 monthly"

Examples of BAD habits (too vague or include times):
- "Read more"
- "Exercise at 6 AM daily"
- "Review portfolio every Sunday 2 PM"

Respond with ONLY a JSON array, no markdown or explanation:
[
  {
    "title": "Brief specific habit (under 40 chars)",
    "description": "Detailed description with exact actions",
    "frequency": "daily|weekly|monthly|quarterly"
  }
]`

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
            content: 'You are a habit formation expert. Always respond with valid JSON only, no markdown formatting. Focus on creating 1-2 very specific, concise habits per success item. Never include specific times or dates in habit titles.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 300,
      }),
    })

    if (!response.ok) {
      console.error('OpenAI API error:', response.status, response.statusText)
      throw new Error(`OpenAI API error: ${response.statusText}`)
    }

    const data = await response.json()
    console.log('OpenAI response:', data)
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      throw new Error('Invalid response from OpenAI')
    }
    
    let content = data.choices[0]?.message?.content?.trim()

    if (!content) {
      throw new Error('No content received from OpenAI')
    }

    // Clean up any markdown formatting
    content = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()

    let habits
    try {
      habits = JSON.parse(content)
    } catch (parseError) {
      console.error('Failed to parse OpenAI response:', content)
      console.error('Parse error:', parseError)
      // Fallback habits if parsing fails
      habits = [
        {
          title: "Daily progress review",
          description: `Review progress on: ${successItem.substring(0, 100)} - spend 5 minutes daily`,
          frequency: "daily"
        }
      ]
    }

    // Ensure we only return 1-2 habits maximum
    if (Array.isArray(habits) && habits.length > 2) {
      habits = habits.slice(0, 2)
    }

    // Ensure habits is an array
    if (!Array.isArray(habits)) {
      habits = [habits]
    }

    console.log('Generated habits:', habits)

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
