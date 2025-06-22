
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
- Extremely specific and measurable (include numbers, times, amounts when possible)
- Actionable (something concrete you can do)
- Small enough to do consistently
- Include suggested frequency (daily, weekly, monthly, quarterly)

Examples of GOOD habits:
- "Read 10 pages of industry books every morning at 7 AM"
- "Write 300 words in journal every evening before bed"
- "Do 20 push-ups immediately after waking up"
- "Review and update budget spreadsheet every Sunday at 2 PM"

Examples of BAD habits (too vague):
- "Read more"
- "Exercise regularly"
- "Be more organized"

Format your response as a JSON array with this structure:
[
  {
    "title": "Brief but specific habit title (under 60 characters)",
    "description": "Detailed, specific description with exact actions, times, or amounts",
    "frequency": "daily|weekly|monthly|quarterly"
  }
]

Make the habits EXTREMELY specific and actionable.`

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
            content: 'You are a habit formation expert who creates extremely specific, measurable habits. Always respond with valid JSON only. Focus on creating 1-2 very specific habits per success item.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 500,
      }),
    })

    if (!response.ok) {
      console.error('OpenAI API error:', response.status, response.statusText)
      const errorText = await response.text()
      console.error('OpenAI error response:', errorText)
      throw new Error(`OpenAI API error: ${response.statusText}`)
    }

    const data = await response.json()
    console.log('OpenAI response:', data)
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      throw new Error('Invalid response from OpenAI')
    }
    
    const content = data.choices[0]?.message?.content?.trim()

    if (!content) {
      throw new Error('No content received from OpenAI')
    }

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
          description: `Review progress on: ${successItem} - spend 5 minutes every evening at 8 PM writing down what you accomplished today`,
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
