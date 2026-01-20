import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const MAX_GOAL_LENGTH = 500;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Authenticate the user
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.claims.sub;
    console.log('Authenticated user:', userId);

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

    // Validate input length to prevent abuse
    if (goal.length > MAX_GOAL_LENGTH) {
      return new Response(
        JSON.stringify({ error: `Goal must be less than ${MAX_GOAL_LENGTH} characters` }),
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
        failuresList.map((failure: string) => `Counter: ${failure.substring(0, 80)}`) :
        [
          `Set daily routine for: ${goal}`,
          `Create accountability for: ${goal}`,
          `Break down ${goal} into tasks`,
          `Track progress on: ${goal}`,
          `Build habits for: ${goal}`
        ];
      
      return new Response(
        JSON.stringify({ successes: fallbackSuccesses.slice(0, 5) }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let prompt
    if (failuresList.length > 0) {
      prompt = `Given the goal: "${goal}" and these failure scenarios:
${failuresList.map((failure: string, index: number) => `${index + 1}. ${failure}`).join('\n')}

For each failure, generate a CONCISE, specific success action that directly counters it. Each success action should be:
- Direct opposite/antidote to the specific failure
- Concrete and actionable (1-2 sentences max)
- Specific to achieving: "${goal}"

Return exactly 5 success actions, one per line, without numbering.`
    } else {
      prompt = `Given the goal: "${goal}", generate exactly 5 specific, actionable success actions to achieve this goal.

Each action should be:
- Concrete and actionable (1-2 sentences max)
- Specific to the goal context
- Different from the others

Return exactly 5 success actions, one per line, without numbering.`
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
        max_tokens: 350,
        temperature: 0.7
      })
    })

    console.log('OpenAI response status:', response.status)

    if (!response.ok) {
      console.error('OpenAI API error:', response.status, response.statusText)
      const errorText = await response.text()
      console.error('OpenAI error response:', errorText)
      
      const fallbackSuccesses = failuresList.length > 0 ? 
        failuresList.map((failure: string, index: number) => {
          if (failure.toLowerCase().includes('routine') || failure.toLowerCase().includes('planning')) {
            return `Establish structured daily routine for ${goal}`
          } else if (failure.toLowerCase().includes('distract')) {
            return `Create distraction-free environment for ${goal}`
          } else if (failure.toLowerCase().includes('track') || failure.toLowerCase().includes('progress')) {
            return `Set up progress tracking for ${goal}`
          } else if (failure.toLowerCase().includes('procrastinat')) {
            return `Break ${goal} into immediate actionable steps`
          } else {
            return `Develop specific strategy for: ${goal}`
          }
        }) :
        [
          `Set daily routine for: ${goal}`,
          `Create accountability for: ${goal}`,
          `Break down ${goal} into tasks`,
          `Track progress on: ${goal}`,
          `Build habits for: ${goal}`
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
      const fallbackSuccesses = [
        `Set daily routine for: ${goal}`,
        `Create accountability for: ${goal}`,
        `Break down ${goal} into tasks`,
        `Track progress on: ${goal}`,
        `Build habits for: ${goal}`
      ];
      
      return new Response(
        JSON.stringify({ successes: fallbackSuccesses }),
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
        `Set daily routine for: ${goal}`,
        `Create accountability for: ${goal}`,
        `Break down ${goal} into tasks`,
        `Track progress on: ${goal}`,
        `Build habits for: ${goal}`
      ];
      generatedSuccesses.push(fallbackSuccesses[generatedSuccesses.length] || '');
    }

    return new Response(
      JSON.stringify({ successes: generatedSuccesses }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in generate-successes:', error)
    const fallbackSuccesses = [
      `Set daily routine for your goal`,
      `Create accountability for your goal`,
      `Break down your goal into tasks`,
      `Track progress on your goal`,
      `Build habits for your goal`
    ];
    
    return new Response(
      JSON.stringify({ successes: fallbackSuccesses }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
