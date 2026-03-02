import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Allowed price IDs to prevent abuse
const ALLOWED_PRICES = new Set([
  "price_1SzKzPF5Qm2KSUAAHlz2Dh7R", // R$ 5,90
  "price_1SzL3eF5Qm2KSUAA8Nhs69pe", // R$ 7,90
  "price_1SzL46F5Qm2KSUAAoBGpMm5k", // R$ 9,90
  "price_1SzKA6F5Qm2KSUAA7bkZ4OCo", // R$ 19,90 (reforma)
]);

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const { email, priceId } = await req.json();

    // Use provided priceId or fall back to reforma default
    const selectedPrice = priceId || "price_1SzKA6F5Qm2KSUAA7bkZ4OCo";

    if (!ALLOWED_PRICES.has(selectedPrice)) {
      return new Response(
        JSON.stringify({ error: "Preço inválido" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      line_items: [
        {
          price: selectedPrice,
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${req.headers.get("origin")}/reforma-sucesso`,
      cancel_url: `${req.headers.get("origin")}/`,
    };

    if (email) {
      sessionParams.customer_email = email;
    }

    const session = await stripe.checkout.sessions.create(sessionParams);

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Payment error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erro no pagamento" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
