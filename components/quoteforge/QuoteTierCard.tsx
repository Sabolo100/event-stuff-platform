"use client";

import { FileDown, Send, Star } from "lucide-react";
import type { QuoteTierData, QuoteTier } from "@/types/quote";
import { formatHUF } from "@/lib/utils";

interface Props {
  tier: QuoteTierData;
  tierKey: QuoteTier;
  quoteId: string;
  highlighted?: boolean;
}

export function QuoteTierCard({ tier, tierKey, quoteId, highlighted }: Props) {
  const tierColors = {
    basic: "border-gray-300",
    middle: "border-brand-500 ring-2 ring-brand-100",
    premium: "border-yellow-400",
  };

  const tierBadges = {
    basic: null,
    middle: (
      <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-brand-600 text-white text-xs px-3 py-1 rounded-full font-medium">
        Ajánlott
      </span>
    ),
    premium: (
      <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-yellow-500 text-white text-xs px-3 py-1 rounded-full font-medium flex items-center gap-1">
        <Star className="w-3 h-3" /> Prémium
      </span>
    ),
  };

  return (
    <div
      className={`relative bg-white border-2 rounded-2xl p-6 ${tierColors[tierKey]} ${
        highlighted ? "shadow-lg scale-[1.02]" : "shadow-sm"
      } transition-all`}
    >
      {tierBadges[tierKey]}

      {/* Header */}
      <h3 className="text-xl font-bold text-gray-900 mt-2">{tier.name}</h3>
      <p className="text-sm text-gray-500 italic mb-4">{tier.tagline}</p>

      {/* Total price */}
      <div className="mb-4">
        <span className="text-3xl font-bold text-gray-900">
          {formatHUF(tier.total)}
        </span>
        <span className="text-sm text-gray-500 ml-1">bruttó</span>
      </div>

      {/* Narrative */}
      <p className="text-sm text-gray-600 mb-4 leading-relaxed">
        {tier.narrative}
      </p>

      {/* Items summary */}
      <div className="border-t pt-4 mb-4 space-y-2">
        {tier.items.map((item, i) => (
          <div key={i} className="flex justify-between text-sm">
            <span className="text-gray-700">
              {item.name}{" "}
              <span className="text-gray-400">x{item.quantity}</span>
            </span>
            <span className="text-gray-600 font-medium">
              {formatHUF(item.total)}
            </span>
          </div>
        ))}

        {tier.deliveryFee > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Szállítás</span>
            <span className="text-gray-600">{formatHUF(tier.deliveryFee)}</span>
          </div>
        )}
        {tier.setupFee > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Felállítás</span>
            <span className="text-gray-600">{formatHUF(tier.setupFee)}</span>
          </div>
        )}
      </div>

      {/* Breakdown */}
      <div className="text-xs text-gray-400 space-y-1 border-t pt-3 mb-4">
        <div className="flex justify-between">
          <span>Nettó</span>
          <span>{formatHUF(tier.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span>ÁFA (27%)</span>
          <span>{formatHUF(tier.vat)}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <a
          href={`/api/quotes/${quoteId}/pdf?tier=${tierKey}`}
          target="_blank"
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 border rounded-lg text-sm text-gray-600 hover:bg-gray-50"
        >
          <FileDown className="w-4 h-4" />
          PDF
        </a>
      </div>
    </div>
  );
}
