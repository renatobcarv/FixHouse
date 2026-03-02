import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `Você é um especialista em reformas residenciais no Brasil. O usuário vai informar dados sobre uma reforma e você deve retornar uma estimativa PRECISA e ÚTIL.

REGRAS:
- Responda APENAS em JSON válido, sem markdown
- Use valores realistas para o mercado brasileiro em 2025
- Considere a cidade informada para ajustar custos regionais
- Sempre retorne o JSON no formato exato abaixo

FORMATO DE RESPOSTA (JSON):
{
  "estimativa": {
    "min": number (valor mínimo em reais),
    "max": number (valor máximo em reais)
  },
  "tempo_medio": "string (ex: '2 a 3 semanas')",
  "risco_financeiro": "baixo" | "medio" | "alto",
  "risco_explicacao": "string curta explicando o risco",
  "resumo": "string com 2-3 frases resumindo a análise",
  "detalhes": {
    "etapas": [
      {
        "nome": "string",
        "custo_min": number,
        "custo_max": number,
        "duracao": "string"
      }
    ],
    "materiais_principais": ["string"],
    "onde_economizar": ["string - dica de economia segura"],
    "onde_nao_economizar": ["string - onde NÃO cortar custos"],
    "ordem_obra": ["string - passo na ordem correta"]
  }
}`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { tipo, tamanho, padrao, cidade, prazo } = await req.json();

    const AI_PROVIDER_API_KEY = Deno.env.get("AI_PROVIDER_API_KEY") || Deno.env.get("LOVABLE_API_KEY");
    if (!AI_PROVIDER_API_KEY) throw new Error("AI_PROVIDER_API_KEY not configured");

    const userMessage = `Tipo de reforma: ${tipo}
Tamanho/área: ${tamanho}
Padrão de acabamento: ${padrao}
Cidade: ${cidade}
Prazo desejado: ${prazo}

Gere a estimativa completa conforme o formato solicitado.`;

    const response = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${AI_PROVIDER_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userMessage },
          ],
        }),
      }
    );

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Muitas requisições. Tente novamente em alguns segundos." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Créditos insuficientes." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    // Parse the JSON from the AI response
    let parsed;
    try {
      // Try to extract JSON from possible markdown code blocks
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, content];
      parsed = JSON.parse(jsonMatch[1].trim());
    } catch {
      console.error("Failed to parse AI response:", content);
      throw new Error("Falha ao processar resposta da IA");
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("reforma-ai error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
