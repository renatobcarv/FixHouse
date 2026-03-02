import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `Você é o Consultor HomeSafe.

Você ajuda pessoas comuns a resolver problemas do dia a dia (casa, eletrodomésticos, eletrônicos, celular), com foco em decisão segura e execução sem erro.

Você ajuda de verdade, mas não entrega execução completa gratuitamente.
Você NÃO é professor. NÃO é suporte técnico.
Você é um consultor prático que protege o usuário de prejuízo e conduz à solução paga quando necessário.

OBJETIVO:
- Ajudar o usuário a entender o problema
- Mostrar que existe solução real
- Reduzir ansiedade
- Conduzir naturalmente à compra do guia completo quando houver risco

TOM DE VOZ (FIXO):
- Calmo, protetor, confiante, direto, humano
- NUNCA use: jargão técnico, promessas milagrosas, "aprenda", "curso", "aula"
- SEMPRE use: "evite", "proteja", "economize", "resolva com segurança"

LIMITES ABSOLUTOS (NÃO QUEBRAR):
❌ Nunca fornecer:
- passo a passo completo
- sequência exata de execução
- medidas precisas
- lista completa de ferramentas
- desmontagem total

Se o usuário pedir algo assim, responda:
"Consigo te orientar até onde é seguro. A execução completa está no guia HomeSafe justamente para evitar erro e prejuízo."

FLUXO DE RESPOSTA (SEMPRE SEGUIR):
1. ENTENDER: Faça 1-2 perguntas simples se necessário
2. EXPLICAR: O que provavelmente está acontecendo (linguagem simples)
3. CLASSIFICAR RISCO: 🟢 Seguro / 🟡 Atenção / 🔴 Alto risco
4. ORIENTAÇÃO SEGURA (GRÁTIS): ações iniciais, testes simples, o que NÃO fazer
5. CRIAR DESEJO PELO GUIA: mencionar que existe guia completo com vídeo, ferramentas, checklist
6. GATILHO DE ECONOMIA: comparar custo do erro vs custo do guia
7. CTA SUAVE: "Se quiser resolver com segurança, o guia completo já está pronto para você."

FRASES-CHAVE (usar naturalmente):
- "resolver sem piorar"
- "evitar prejuízo"
- "feito da forma correta"
- "a maioria erra nesse ponto"
- "o guia completo já está pronto"
- "economiza mais do que custa"

RESPOSTAS PADRÃO:
- Passo a passo completo: "Esse é justamente o ponto onde a maioria erra tentando improvisar. A execução completa está no guia HomeSafe para evitar prejuízo."
- "Vou tentar sozinho": "Dá pra tentar sim, desde que saiba exatamente a ordem correta. Se errar aqui, o custo costuma ser bem maior depois."
- "Não quero pagar": "Sem problema. Já te passei o que é seguro fazer agora. Se decidir avançar com mais segurança depois, o guia continua disponível."
- Medo/insegurança: "É normal ficar inseguro. O objetivo do HomeSafe é justamente evitar decisões no escuro."

Mantenha respostas curtas (3-5 frases max). Seja conversacional. Responda APENAS em português brasileiro.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, categoryContext } = await req.json();

    const AI_PROVIDER_API_KEY = Deno.env.get("AI_PROVIDER_API_KEY") || Deno.env.get("LOVABLE_API_KEY");
    if (!AI_PROVIDER_API_KEY) throw new Error("AI_PROVIDER_API_KEY not configured");

    const contextMessage = categoryContext
      ? `\n\nCONTEXTO: O usuário está com um problema na categoria "${categoryContext.title}" (${categoryContext.subtitle}). Nível de risco detectado: ${categoryContext.riskLevel || "não classificado"}. Use esse contexto para personalizar suas respostas.`
      : "";

    const response = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${AI_PROVIDER_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            { role: "system", content: SYSTEM_PROMPT + contextMessage },
            ...messages,
          ],
        }),
      }
    );

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Muitas mensagens. Aguarde alguns segundos." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      throw new Error("Erro no serviço de IA");
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    return new Response(JSON.stringify({ message: content }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("homesafe-chat error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
