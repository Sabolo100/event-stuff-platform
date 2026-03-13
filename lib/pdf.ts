import ReactPDF, {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import React from "react";
import type { QuoteTierData } from "@/types/quote";
import type { EventBrief } from "@/types/intake";

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: "#1a1a2e",
  },
  header: {
    marginBottom: 30,
  },
  companyName: {
    fontSize: 22,
    fontFamily: "Helvetica-Bold",
    color: "#4f46e5",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 10,
    color: "#6b7280",
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
    marginVertical: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    marginBottom: 8,
    color: "#1f2937",
  },
  tierName: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    color: "#4f46e5",
    marginBottom: 4,
  },
  tagline: {
    fontSize: 11,
    fontStyle: "italic",
    color: "#6b7280",
    marginBottom: 10,
  },
  narrative: {
    fontSize: 10,
    lineHeight: 1.5,
    color: "#374151",
    marginBottom: 16,
  },
  // Table
  tableHeader: {
    flexDirection: "row" as const,
    backgroundColor: "#f3f4f6",
    padding: 8,
    borderRadius: 4,
    marginBottom: 2,
  },
  tableRow: {
    flexDirection: "row" as const,
    padding: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  colName: { flex: 3 },
  colQty: { flex: 1, textAlign: "center" as const },
  colPrice: { flex: 1.5, textAlign: "right" as const },
  colTotal: { flex: 1.5, textAlign: "right" as const },
  bold: { fontFamily: "Helvetica-Bold" },
  // Totals
  totalsBlock: {
    marginTop: 16,
    alignItems: "flex-end" as const,
  },
  totalRow: {
    flexDirection: "row" as const,
    justifyContent: "flex-end" as const,
    marginBottom: 4,
    width: 250,
  },
  totalLabel: {
    flex: 1,
    textAlign: "right" as const,
    paddingRight: 12,
    color: "#6b7280",
  },
  totalValue: {
    width: 100,
    textAlign: "right" as const,
    fontFamily: "Helvetica-Bold",
  },
  grandTotal: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    color: "#4f46e5",
  },
  // Footer
  footer: {
    position: "absolute" as const,
    bottom: 30,
    left: 40,
    right: 40,
    textAlign: "center" as const,
    fontSize: 8,
    color: "#9ca3af",
  },
  // Event info
  infoGrid: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    marginBottom: 16,
  },
  infoItem: {
    width: "50%",
    marginBottom: 6,
  },
  infoLabel: {
    fontSize: 8,
    color: "#9ca3af",
    textTransform: "uppercase" as const,
  },
  infoValue: {
    fontSize: 10,
    color: "#1f2937",
  },
});

function formatHuf(n: number): string {
  return n.toLocaleString("hu-HU") + " Ft";
}

function createQuoteDocument(
  tier: QuoteTierData,
  brief: EventBrief | null,
  validUntil: string | null,
) {
  return React.createElement(
    Document,
    null,
    React.createElement(
      Page,
      { size: "A4", style: styles.page },
      // Header
      React.createElement(
        View,
        { style: styles.header },
        React.createElement(Text, { style: styles.companyName }, "Event Stuff Kft."),
        React.createElement(
          Text,
          { style: styles.subtitle },
          "Rendezvényi bútor- és eszközbérlés | www.eventstuff.hu"
        )
      ),
      // Event info
      brief
        ? React.createElement(
            View,
            null,
            React.createElement(Text, { style: styles.sectionTitle }, "Rendezvény adatok"),
            React.createElement(
              View,
              { style: styles.infoGrid },
              React.createElement(
                View,
                { style: styles.infoItem },
                React.createElement(Text, { style: styles.infoLabel }, "ÜGYFÉL"),
                React.createElement(
                  Text,
                  { style: styles.infoValue },
                  `${brief.clientName}${brief.clientCompany ? ` (${brief.clientCompany})` : ""}`
                )
              ),
              React.createElement(
                View,
                { style: styles.infoItem },
                React.createElement(Text, { style: styles.infoLabel }, "RENDEZVÉNY"),
                React.createElement(Text, { style: styles.infoValue }, brief.eventName)
              ),
              React.createElement(
                View,
                { style: styles.infoItem },
                React.createElement(Text, { style: styles.infoLabel }, "DÁTUM"),
                React.createElement(Text, { style: styles.infoValue }, brief.eventDate)
              ),
              React.createElement(
                View,
                { style: styles.infoItem },
                React.createElement(Text, { style: styles.infoLabel }, "HELYSZÍN"),
                React.createElement(Text, { style: styles.infoValue }, brief.venueName)
              ),
              React.createElement(
                View,
                { style: styles.infoItem },
                React.createElement(Text, { style: styles.infoLabel }, "VENDÉGSZÁM"),
                React.createElement(Text, { style: styles.infoValue }, `${brief.guestCount} fő`)
              ),
              validUntil
                ? React.createElement(
                    View,
                    { style: styles.infoItem },
                    React.createElement(Text, { style: styles.infoLabel }, "ÉRVÉNYESSÉG"),
                    React.createElement(Text, { style: styles.infoValue }, validUntil)
                  )
                : null
            ),
            React.createElement(View, { style: styles.divider })
          )
        : null,
      // Tier header
      React.createElement(Text, { style: styles.tierName }, tier.name),
      React.createElement(Text, { style: styles.tagline }, tier.tagline),
      React.createElement(Text, { style: styles.narrative }, tier.narrative),
      // Item table header
      React.createElement(
        View,
        { style: styles.tableHeader },
        React.createElement(Text, { style: [styles.colName, styles.bold] }, "Tétel"),
        React.createElement(Text, { style: [styles.colQty, styles.bold] }, "db"),
        React.createElement(Text, { style: [styles.colPrice, styles.bold] }, "Egységár"),
        React.createElement(Text, { style: [styles.colTotal, styles.bold] }, "Összesen")
      ),
      // Item rows
      ...tier.items.map((item, i) =>
        React.createElement(
          View,
          { style: styles.tableRow, key: i },
          React.createElement(
            View,
            { style: styles.colName },
            React.createElement(Text, { style: styles.bold }, item.name),
            React.createElement(
              Text,
              { style: { fontSize: 8, color: "#9ca3af" } },
              item.description
            )
          ),
          React.createElement(Text, { style: styles.colQty }, String(item.quantity)),
          React.createElement(Text, { style: styles.colPrice }, formatHuf(item.unitPrice)),
          React.createElement(Text, { style: styles.colTotal }, formatHuf(item.total))
        )
      ),
      // Totals
      React.createElement(
        View,
        { style: styles.totalsBlock },
        tier.deliveryFee > 0
          ? React.createElement(
              View,
              { style: styles.totalRow },
              React.createElement(Text, { style: styles.totalLabel }, "Szállítás"),
              React.createElement(Text, { style: styles.totalValue }, formatHuf(tier.deliveryFee))
            )
          : null,
        tier.setupFee > 0
          ? React.createElement(
              View,
              { style: styles.totalRow },
              React.createElement(Text, { style: styles.totalLabel }, "Felállítás / bontás"),
              React.createElement(Text, { style: styles.totalValue }, formatHuf(tier.setupFee))
            )
          : null,
        React.createElement(View, { style: styles.divider }),
        React.createElement(
          View,
          { style: styles.totalRow },
          React.createElement(Text, { style: styles.totalLabel }, "Nettó összesen"),
          React.createElement(Text, { style: styles.totalValue }, formatHuf(tier.subtotal))
        ),
        React.createElement(
          View,
          { style: styles.totalRow },
          React.createElement(Text, { style: styles.totalLabel }, "ÁFA (27%)"),
          React.createElement(Text, { style: styles.totalValue }, formatHuf(tier.vat))
        ),
        React.createElement(
          View,
          { style: styles.totalRow },
          React.createElement(Text, { style: [styles.totalLabel, styles.grandTotal] }, "Bruttó összesen"),
          React.createElement(Text, { style: [styles.totalValue, styles.grandTotal] }, formatHuf(tier.total))
        )
      ),
      // Footer
      React.createElement(
        Text,
        { style: styles.footer },
        "Event Stuff Kft. | info@eventstuff.hu | www.eventstuff.hu\nEz az ajánlat nem minősül szerződésnek."
      )
    )
  );
}

export async function renderQuotePdf(
  tier: QuoteTierData,
  brief: EventBrief | null,
  validUntil: string | null
): Promise<Buffer> {
  const doc = createQuoteDocument(tier, brief, validUntil);
  const stream = await ReactPDF.renderToStream(doc as any);

  const chunks: Uint8Array[] = [];
  for await (const chunk of stream) {
    chunks.push(chunk instanceof Buffer ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}
