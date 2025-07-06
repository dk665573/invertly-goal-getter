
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
    const { successes } = await req.json()
    console.log('Received successes:', successes)

    const openAIApiKey = Deno.env.get('OPENAI_API_KEY')
    console.log('OpenAI API Key exists:', !!openAIApiKey)

    if (!openAIApiKey) {
      throw new Error('OpenAI API key not configured')
    }

    const prompt = `You are a habit formation expert. Based on these success strategies, create EXACTLY 5 highly specific, actionable daily habits that directly support achieving these goals.

Success strategies:
${successes.map((success: string, index: number) => `${index + 1}. ${success}`).join('\n')}

CRITICAL REQUIREMENTS:
1. Each habit must be DIRECTLY relevant to the success strategies provided above
2. Habits should be small, specific daily actions (not big goals)
3. Each habit should take 5-30 minutes to complete
4. Focus on habits that prevent the failures mentioned in the strategies
5. Make habits measurable and concrete
6. Avoid generic habits - make them specific to the context of these strategies
7. Each habit should clearly connect to preventing failure or achieving success
8. Return EXACTLY 5 habits, no more, no less
9. DO NOT use dashes, bullet points, or numbering - return only plain text descriptions

Format: Return only the habit descriptions, one per line, without any formatting characters.

Examples of good habits based on success strategies:
If strategy mentions "track food intake" → "Log every meal and snack in a food diary within 10 minutes of eating"
If strategy mentions "regular exercise schedule" → "Complete a 20-minute morning workout at 7 AM before breakfast"
If strategy mentions "manage stress triggers" → "Practice 5 minutes of deep breathing when feeling overwhelmed before taking any action"

Generate habits that are this specific and directly tied to the provided success strategies:`

    console.log('Making OpenAI API call for habits')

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
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 1000,
        temperature: 0.7,
      }),
    })

    console.log('OpenAI response status:', response.status)

    const data = await response.json()
    console.log('OpenAI response data:', JSON.stringify(data, null, 2))

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${data.error?.message || 'Unknown error'}`)
    }

    const habitText = data.choices[0].message.content.trim()
    const habits = habitText.split('\n')
      .map((habit: string) => habit.trim())
      .filter((habit: string) => habit.length > 0)
      .map((habit: string) => habit.replace(/^[-•*]\s*/, '')) // Remove dashes, bullets, or asterisks at the start
      .slice(0, 5) // Ensure exactly 5 habits

    console.log('Generated habits:', habits)

    return new Response(
      JSON.stringify({ habits }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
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
