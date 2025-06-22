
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

    if (!goal) {
      return new Response(
        JSON.stringify({ error: 'Goal is required' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    const openAIApiKey = Deno.env.get('OPENAI_API_KEY')
    const failuresList = Array.isArray(failures) ? failures.filter(f => f && f.trim()) : []
    
    if (!openAIApiKey) {
      // Generate dynamic fallback based on goal and failures
      const fallbackSuccesses = failuresList.length > 0 ? 
        failuresList.map(failure => `Create specific action plan to overcome: ${failure}`) :
        [
          `Set up structured daily routine for achieving: ${goal}`,
          `Establish accountability system for: ${goal}`,
          `Break down ${goal} into manageable daily tasks`,
          `Create progress tracking system for: ${goal}`,
          `Develop consistent habits that support: ${goal}`
        ];
      
      return new Response(
        JSON.stringify({ successes: fallbackSuccesses.slice(0, 5) }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const prompt = `Given the goal: "${goal}" and these specific failure scenarios:
${failuresList.map((failure, index) => `${index + 1}. ${failure}`).join('\n')}

For each failure scenario, generate a specific, actionable success strategy that directly addresses and overcomes that particular failure. Each success action should be:
- Concrete and implementable
- Directly targeted at the root cause of the failure
- Actionable (starts with a verb)
- Specific to the context of the goal

Return exactly 5 success actions, one per line, without numbering or bullet points.`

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
        max_tokens: 500,
        temperature: 0.7
      })
    })

    if (!response.ok) {
      // Generate dynamic fallback based on goal and failures
      const fallbackSuccesses = failuresList.length > 0 ? 
        failuresList.map(failure => `Create specific action plan to overcome: ${failure}`) :
        [
          `Set up structured daily routine for achieving: ${goal}`,
          `Establish accountability system for: ${goal}`,
          `Break down ${goal} into manageable daily tasks`,
          `Create progress tracking system for: ${goal}`,
          `Develop consistent habits that support: ${goal}`
        ];
      
      return new Response(
        JSON.stringify({ successes: fallbackSuccesses.slice(0, 5) }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const data = await response.json()
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      // Generate dynamic fallback based on goal and failures
      const fallbackSuccesses = failuresList.length > 0 ? 
        failuresList.map(failure => `Create specific action plan to overcome: ${failure}`) :
        [
          `Set up structured daily routine for achieving: ${goal}`,
          `Establish accountability system for: ${goal}`, 
          `Break down ${goal} into manageable daily tasks`,
          `Create progress tracking system for: ${goal}`,
          `Develop consistent habits that support: ${goal}`
        ];
      
      return new Response(
        JSON.stringify({ successes: fallbackSuccesses.slice(0, 5) }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    
    const generatedSuccesses = data.choices[0].message.content
      .split('\n')
      .filter((line: string) => line.trim())
      .map((line: string) => line.replace(/^\d+\.\s*/, '').trim())
      .slice(0, 5)

    while (generatedSuccesses.length < 5) {
      generatedSuccesses.push('')
    }

    return new Response(
      JSON.stringify({ successes: generatedSuccesses }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in generate-successes:', error)
    // Generate dynamic fallback based on goal
    const goal = 'your goal';
    const fallbackSuccesses = [
      `Set up structured daily routine for achieving: ${goal}`,
      `Establish accountability system for: ${goal}`,
      `Break down ${goal} into manageable daily tasks`, 
      `Create progress tracking system for: ${goal}`,
      `Develop consistent habits that support: ${goal}`
    ];
    
    return new Response(
      JSON.stringify({ successes: fallbackSuccesses }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
