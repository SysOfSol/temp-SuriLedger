import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const askSuri = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      prompt: z.string().min(1).max(2000),
      context: z.string().max(20000).optional().default(""),
    }),
  )
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) {
      return { answer: "AI service is currently unavailable." };
    }

    try {
      const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            {
              role: "system",
              content: `You are Suri, a helpful financial assistant for the SuriLedger app in Suriname.
Answer concisely and professionally in the language the user uses (Dutch or English).
Use SRD as the primary currency unless asked otherwise.
Current Ledger Context:
${data.context}`,
            },
            { role: "user", content: data.prompt },
          ],
        }),
      });

      if (!res.ok) {
        console.error("AI gateway error:", res.status, await res.text());
        return { answer: "Sorry, the AI service returned an error." };
      }

      const json = await res.json();
      return { answer: json.choices?.[0]?.message?.content ?? "No answer generated." };
    } catch (err) {
      console.error("AI Error:", err);
      return { answer: "Sorry, I encountered an error while processing your request." };
    }
  });
