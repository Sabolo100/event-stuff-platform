import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { renderQuotePdf } from "@/lib/pdf";

/** GET /api/quotes/:id/pdf?tier=basic|middle|premium — generate PDF */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const tier = req.nextUrl.searchParams.get("tier") ?? "middle";

  const supabase = createServerClient();

  const { data: quote, error } = await supabase
    .from("quotes")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !quote) {
    return NextResponse.json({ error: "Quote not found" }, { status: 404 });
  }

  if (!quote.tiers) {
    return NextResponse.json({ error: "Quote has no tiers" }, { status: 400 });
  }

  const tierData = quote.tiers[tier as keyof typeof quote.tiers];
  if (!tierData) {
    return NextResponse.json({ error: "Invalid tier" }, { status: 400 });
  }

  const pdfBuffer = await renderQuotePdf(tierData, quote.brief, quote.valid_until);

  return new Response(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="EventStuff_${tier}_${id.slice(0, 8)}.pdf"`,
    },
  });
}
