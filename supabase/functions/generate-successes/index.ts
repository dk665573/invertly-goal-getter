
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
    console.log('Received goal:', goal)
    console.log('Received failures:', failures)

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
    console.log('OpenAI API Key exists:', !!openAIApiKey)
    
    const failuresList = Array.isArray(failures) ? failures.filter((f: string) => f && f.trim()) : []
    
    if (!openAIApiKey) {
      console.log('No OpenAI API key, using fallback')
      const fallbackSuccesses = failuresList.length > 0 ? 
        failuresList.map((failure: string) => `Create specific action plan to overcome: ${failure}`) :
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

    let prompt
    if (failuresList.length > 0) {
      prompt = `Given the goal: "${goal}" and these specific failure scenarios:
${failuresList.map((failure: string, index: number) => `${index + 1}. ${failure}`).join('\n')}

For each failure scenario, generate a specific, actionable success strategy that directly addresses and overcomes that particular failure. Each success action should be:
- Concrete and implementable
- Directly targeted at the root cause of the failure
- Actionable (starts with a verb)
- Specific to the context of the goal

Return exactly 5 success actions, one per line, without numbering or bullet points.`
    } else {
      prompt = `Given the goal: "${goal}", generate exactly 5 specific, actionable strategies to achieve this goal successfully.

Each strategy should be:
- Concrete and implementable
- Actionable (starts with a verb)
- Specific to the context of the goal
- Different from the others

Return exactly 5 success strategies, one per line, without numbering or bullet points.`
    }

    console.log('Making OpenAI API call for successes')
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

    console.log('OpenAI response status:', response.status)

    if (!response.ok) {
      console.error('OpenAI API error:', response.status, response.statusText)
      const errorText = await response.text()
      console.error('OpenAI error response:', errorText)
      
      const fallbackSuccesses = failuresList.length > 0 ? 
        failuresList.map((failure: string) => `Create specific action plan to overcome: ${failure}`) :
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
    console.log('OpenAI response data:', JSON.stringify(data, null, 2))
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      console.error('Invalid OpenAI response structure')
      const fallbackSuccesses = failuresList.length > 0 ? 
        failuresList.map((failure: string) => `Create specific action plan to overcome: ${failure}`) :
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
      .map((line: string) => line.replace(/^\d+\.\s*/, '').replace(/^-\s*/, '').trim())
      .slice(0, 5)

    console.log('Generated successes:', generatedSuccesses)

    // Ensure we have exactly 5 successes
    while (generatedSuccesses.length < 5) {
      const fallbackSuccesses = [
        `Set up structured daily routine for achieving: ${goal}`,
        `Establish accountability system for: ${goal}`,
        `Break down ${goal} into manageable daily tasks`,
        `Create progress tracking system for: ${goal}`,
        `Develop consistent habits that support: ${goal}`
      ];
      generatedSuccesses.push(fallbackSuccesses[generatedSuccesses.length] || '');
    }

    return new Response(
      JSON.stringify({ successes: generatedSuccesses }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in generate-successes:', error)
    const { goal: errorGoal } = await req.json().catch(() => ({ goal: 'your goal' }));
    const fallbackSuccesses = [
      `Set up structured daily routine for achieving: ${errorGoal}`,
      `Establish accountability system for: ${errorGoal}`,
      `Break down ${errorGoal} into manageable daily tasks`, 
      `Create progress tracking system for: ${errorGoal}`,
      `Develop consistent habits that support: ${errorGoal}`
    ];
    
    return new Response(
      JSON.stringify({ successes: fallbackSuccesses }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
