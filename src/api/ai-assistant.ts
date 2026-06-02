import { NextResponse } from 'next/server';
import { OpenAI } from 'openai';

// API Route voor SuriLedger AI Assistent
// Beveiligd: Valideert toegang en fungeert als proxy voor API-communicatie
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { userTier, financialContext, userQuestion } = body;

    // 1. Autorisatie check
    const hierarchy: Record<string, number> = { free: 0, plus: 1, growth: 2, corporate: 3 };
    if (hierarchy[userTier] < hierarchy['plus']) {
      return NextResponse.json({ error: 'Upgrade naar Pro voor toegang tot AI.' }, { status: 403 });
    }

    // 2. AI configuratie
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY, 
    });

    // 3. AI communicatie met context
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `Je bent de SuriLedger Assistent. Gebruik de volgende financiële context van de gebruiker: ${JSON.stringify(financialContext)}. Beantwoord vragen beknopt en professioneel.`
        },
        { role: 'user', content: userQuestion }
      ]
    });

    return NextResponse.json({ answer: completion.choices[0].message.content });

  } catch (error) {
    console.error('AI Proxy Error:', error);
    return NextResponse.json({ error: 'Assistent is tijdelijk onbeschikbaar.' }, { status: 500 });
  }
}
