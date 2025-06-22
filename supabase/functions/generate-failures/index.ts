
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
    console.log('Received goal:', goal)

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
    console.log('OpenAI API Key exists:', !!openAIApiKey)
    
    if (!openAIApiKey) {
      console.log('No OpenAI API key, using fallback')
      const fallbackFailures = [
        `Lack of consistent daily routine for achieving: ${goal}`,
        `Getting distracted from focus on: ${goal}`,
        `Not tracking progress properly toward: ${goal}`,
        `Procrastinating on important tasks for: ${goal}`,
        `Insufficient preparation and planning for: ${goal}`
      ];
      
      return new Response(
        JSON.stringify({ failures: fallbackFailures }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const prompt = `Given the goal: "${goal}", generate exactly 5 specific, realistic ways someone could fail at achieving this goal. 

Each failure should be:
- Specific and detailed (not generic)
- Realistic and common
- Actionable (something that can be addressed)
- Different from the others

Focus on behavioral, strategic, and practical failures rather than external circumstances.

Return exactly 5 failures, one per line, without numbering or bullet points.`

    console.log('Making OpenAI API call')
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

    console.log('OpenAI response status:', response.status)

    if (!response.ok) {
      console.error('OpenAI API error:', response.status, response.statusText)
      const errorText = await response.text()
      console.error('OpenAI error response:', errorText)
      
      const fallbackFailures = [
        `Lack of consistent daily routine for achieving: ${goal}`,
        `Getting distracted from focus on: ${goal}`,
        `Not tracking progress properly toward: ${goal}`,
        `Procrastinating on important tasks for: ${goal}`,
        `Insufficient preparation and planning for: ${goal}`
      ];
      
      return new Response(
        JSON.stringify({ failures: fallbackFailures }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const data = await response.json()
    console.log('OpenAI response data:', JSON.stringify(data, null, 2))
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      console.error('Invalid OpenAI response structure')
      const fallbackFailures = [
        `Lack of consistent daily routine for achieving: ${goal}`,
        `Getting distracted from focus on: ${goal}`,
        `Not tracking progress properly toward: ${goal}`,
        `Procrastinating on important tasks for: ${goal}`,
        `Insufficient preparation and planning for: ${goal}`
      ];
      
      return new Response(
        JSON.stringify({ failures: fallbackFailures }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    
    const generatedFailures = data.choices[0].message.content
      .split('\n')
      .filter((line: string) => line.trim())
      .map((line: string) => line.replace(/^\d+\.\s*/, '').replace(/^-\s*/, '').trim())
      .slice(0, 5)

    console.log('Generated failures:', generatedFailures)

    // Ensure we have exactly 5 failures
    while (generatedFailures.length < 5) {
      const fallbackFailures = [
        `Lack of consistent daily routine for achieving: ${goal}`,
        `Getting distracted from focus on: ${goal}`,
        `Not tracking progress properly toward: ${goal}`,
        `Procrastinating on important tasks for: ${goal}`,
        `Insufficient preparation and planning for: ${goal}`
      ];
      generatedFailures.push(fallbackFailures[generatedFailures.length] || '');
    }

    return new Response(
      JSON.stringify({ failures: generatedFailures }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in generate-failures:', error)
    const { goal: errorGoal } = await req.json().catch(() => ({ goal: 'your goal' }));
    const fallbackFailures = [
      `Lack of consistent daily routine for achieving: ${errorGoal}`,
      `Getting distracted from focus on: ${errorGoal}`,
      `Not tracking progress properly toward: ${errorGoal}`,
      `Procrastinating on important tasks for: ${errorGoal}`,
      `Insufficient preparation and planning for: ${errorGoal}`
    ];
    
    return new Response(
      JSON.stringify({ failures: fallbackFailures }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
