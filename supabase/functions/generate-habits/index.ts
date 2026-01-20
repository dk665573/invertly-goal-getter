import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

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

    const { successes } = await req.json()
    console.log('Received successes:', successes)

    const openAIApiKey = Deno.env.get('OPENAI_API_KEY')
    console.log('OpenAI API Key exists:', !!openAIApiKey)

    if (!openAIApiKey) {
      console.log('No OpenAI API key, using fallback habits')
      const fallbackHabits = [
        "Review and update your daily schedule every morning to stay organized",
        "Set aside 30 minutes each day for focused learning in your field", 
        "Practice mindfulness or meditation for 10 minutes daily to reduce stress",
        "Write down three priorities for tomorrow before ending your workday",
        "Take a 5-minute break every hour to stretch and refresh your mind"
      ]
      return new Response(
        JSON.stringify({ habits: fallbackHabits }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Filter out empty successes
    const validSuccesses = successes.filter((success: string) => success && success.trim() !== '')
    
    if (validSuccesses.length === 0) {
      console.log('No valid successes provided, using generic habits')
      const genericHabits = [
        "Set clear daily goals and review them each morning",
        "Track your progress with a simple daily checklist",
        "Dedicate 20 minutes each day to skill improvement",
        "Practice regular reflection on what went well each day",
        "Maintain consistent daily routines for better productivity"
      ]
      return new Response(
        JSON.stringify({ habits: genericHabits }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const prompt = `You are a habit formation expert. Based on these success strategies, create EXACTLY 5 highly specific, actionable habits that directly support achieving these goals.

Success strategies:
${validSuccesses.map((success: string, index: number) => `${index + 1}. ${success}`).join('\n')}

CRITICAL REQUIREMENTS:
1. Each habit must be DIRECTLY relevant to the success strategies provided above
2. Habits should be small, specific actions (not big goals)
3. Each habit should take 5-30 minutes to complete
4. Focus on habits that prevent the failures mentioned in the strategies
5. Make habits measurable and concrete
6. Avoid generic habits - make them specific to the context of these strategies
7. Each habit should clearly connect to preventing failure or achieving success
8. Return EXACTLY 5 habits, no more, no less
9. DO NOT use dashes, bullet points, or numbering - return only plain text descriptions

FREQUENCY INSTRUCTIONS - VERY IMPORTANT:
- For habits that should be done DAILY, include words like: "daily", "every day", "each morning", "each evening", "morning", "evening", "minutes daily", "practice daily"
- For habits that should be done WEEKLY, include words like: "weekly", "every week", "once a week", "weekly review", "plan for the week"
- For habits that should be done MONTHLY, include words like: "monthly", "every month", "monthly review", "monthly budget", "monthly assessment"
- For habits that should be done QUARTERLY, include words like: "quarterly", "quarterly review", "every quarter", "quarterly assessment"

Ensure you vary the frequencies across the 5 habits - include at least 2-3 daily habits, 1 weekly habit, and 1 monthly/quarterly habit.

Format: Return only the habit descriptions, one per line, without any formatting characters.

Examples of good habits with proper frequency indicators:
- "Log every meal and snack in a food diary daily within 10 minutes of eating"
- "Complete a 20-minute morning workout routine daily before breakfast"
- "Conduct a weekly review of progress and plan priorities for the upcoming week"
- "Review and adjust your monthly budget and financial goals every month"
- "Practice 5 minutes of deep breathing daily when feeling overwhelmed"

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

    if (!response.ok) {
      const errorText = await response.text()
      console.error('OpenAI API error:', response.status, errorText)
      
      // Return fallback habits on API error
      const fallbackHabits = validSuccesses.slice(0, 5).map((success: string, index: number) => {
        return `Practice the strategy: ${success.substring(0, 80)}${success.length > 80 ? '...' : ''}`
      })
      
      // Ensure we have exactly 5 habits
      while (fallbackHabits.length < 5) {
        fallbackHabits.push(`Daily habit ${fallbackHabits.length + 1}: Focus on consistent progress`)
      }

      return new Response(
        JSON.stringify({ habits: fallbackHabits }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const data = await response.json()
    console.log('OpenAI response received')

    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      throw new Error('Invalid OpenAI response structure')
    }

    const habitText = data.choices[0].message.content.trim()
    let habits = habitText.split('\n')
      .map((habit: string) => habit.trim())
      .filter((habit: string) => habit.length > 0)
      .map((habit: string) => habit.replace(/^[-•*\d+\.\s]+/, '')) // Remove any formatting
      .slice(0, 5) // Ensure exactly 5 habits

    // Ensure we have exactly 5 habits
    while (habits.length < 5) {
      habits.push(`Daily practice: ${validSuccesses[habits.length % validSuccesses.length].substring(0, 60)}`)
    }

    console.log('Generated habits:', habits)

    return new Response(
      JSON.stringify({ habits }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in generate-habits function:', error)
    
    // Final fallback habits
    const emergencyHabits = [
      "Set aside 15 minutes each morning for planning your day",
      "Take 5 minutes to reflect on your progress before bed",
      "Practice one small improvement daily in your main focus area",
      "Schedule regular check-ins with yourself on your goals",
      "Maintain a simple daily routine that supports your objectives"
    ]
    
    return new Response(
      JSON.stringify({ habits: emergencyHabits }),
      { 
        status: 200, // Return 200 instead of 500 so frontend doesn't error
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})
