"use client";

import { useState } from "react";
import {
  User,
  CalendarDays,
  MapPin,
  Package,
  Truck,
  Receipt,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronLeft,
} from "lucide-react";
import toast from "react-hot-toast";
import type { EventBrief, EquipmentItem } from "@/types/intake";
import { cn } from "@/lib/utils";

interface Props {
  prefilled: Partial<EventBrief>;
  missingFields: string[];
  onSubmit: () => void;
  onBack: () => void;
}

// ── Helpers ─────────────────────────────────────────────────────

function isFilled(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function FieldStatus({ filled }: { filled: boolean }) {
  return filled ? (
    <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
  ) : (
    <AlertCircle className="w-4 h-4 text-orange-400 shrink-0" />
  );
}

// ── Main Component ──────────────────────────────────────────────

export function SmartBriefForm({ prefilled, missingFields, onSubmit, onBack }: Props) {
  // ── State: initialize from prefilled ──
  const [clientName, setClientName] = useState(prefilled.clientName ?? "");
  const [clientEmail, setClientEmail] = useState(prefilled.clientEmail ?? "");
  const [clientPhone, setClientPhone] = useState(prefilled.clientPhone ?? "");
  const [clientCompany, setClientCompany] = useState(prefilled.clientCompany ?? "");

  const [eventName, setEventName] = useState(prefilled.eventName ?? "");
  const [eventType, setEventType] = useState(prefilled.eventType ?? "");
  const [eventDate, setEventDate] = useState(prefilled.eventDate ?? "");
  const [eventEndDate, setEventEndDate] = useState(prefilled.eventEndDate ?? "");
  const [guestCount, setGuestCount] = useState(prefilled.guestCount?.toString() ?? "");

  const [venueName, setVenueName] = useState(prefilled.venueName ?? "");
  const [venueAddress, setVenueAddress] = useState(prefilled.venueAddress ?? "");
  const [venueFloor, setVenueFloor] = useState(prefilled.venueFloor ?? "");
  const [hasCargoLift, setHasCargoLift] = useState<string>(
    prefilled.hasCargoLift === true ? "yes" : prefilled.hasCargoLift === false ? "no" : ""
  );
  const [isOutdoor, setIsOutdoor] = useState<string>(
    prefilled.isOutdoor === true ? "outdoor" : prefilled.isOutdoor === false ? "indoor" : ""
  );
  const [venueNotes, setVenueNotes] = useState(prefilled.venueNotes ?? "");

  const [equipment, setEquipment] = useState<EquipmentItem[]>(
    prefilled.equipment?.length
      ? prefilled.equipment
      : [{ name: "", quantity: 1, notes: "" }]
  );

  const [deliveryDate, setDeliveryDate] = useState(prefilled.deliveryDate ?? "");
  const [deliveryTime, setDeliveryTime] = useState(prefilled.deliveryTime ?? "");
  const [pickupDate, setPickupDate] = useState(prefilled.pickupDate ?? "");
  const [pickupTime, setPickupTime] = useState(prefilled.pickupTime ?? "");
  const [setupRequired, setSetupRequired] = useState<string>(
    prefilled.setupRequired === true ? "yes" : prefilled.setupRequired === false ? "no" : ""
  );

  const [billingCompany, setBillingCompany] = useState(prefilled.billingCompany ?? "");
  const [billingTaxNumber, setBillingTaxNumber] = useState(prefilled.billingTaxNumber ?? "");
  const [billingAddress, setBillingAddress] = useState(prefilled.billingAddress ?? "");

  const [specialRequirements, setSpecialRequirements] = useState(prefilled.specialRequirements ?? "");
  const [budget, setBudget] = useState(prefilled.budget ?? "");

  const [submitting, setSubmitting] = useState(false);

  // ── Equipment helpers ──
  function addEquipmentRow() {
    setEquipment([...equipment, { name: "", quantity: 1, notes: "" }]);
  }
  function removeEquipmentRow(idx: number) {
    setEquipment(equipment.filter((_, i) => i !== idx));
  }
  function updateEquipment(idx: number, field: keyof EquipmentItem, value: string | number) {
    setEquipment(
      equipment.map((item, i) =>
        i === idx ? { ...item, [field]: value } : item
      )
    );
  }

  // ── Submit ──
  async function handleSubmit() {
    // Basic validation
    if (!clientName.trim() || !clientEmail.trim() || !eventName.trim()) {
      toast.error("Kérjük, töltse ki a kötelező mezőket (név, email, rendezvény neve).");
      return;
    }

    const validEquipment = equipment.filter((e) => e.name.trim());

    const brief: EventBrief = {
      clientName: clientName.trim(),
      clientEmail: clientEmail.trim(),
      clientPhone: clientPhone.trim(),
      clientCompany: clientCompany.trim() || undefined,
      eventName: eventName.trim(),
      eventType: eventType.trim(),
      eventDate: eventDate,
      eventEndDate: eventEndDate || undefined,
      guestCount: parseInt(guestCount) || 0,
      venueName: venueName.trim(),
      venueAddress: venueAddress.trim(),
      venueFloor: venueFloor.trim() || undefined,
      hasCargoLift: hasCargoLift === "yes" ? true : hasCargoLift === "no" ? false : null,
      isOutdoor: isOutdoor === "outdoor",
      venueNotes: venueNotes.trim() || undefined,
      equipment: validEquipment,
      deliveryDate: deliveryDate || undefined,
      deliveryTime: deliveryTime || undefined,
      pickupDate: pickupDate || undefined,
      pickupTime: pickupTime || undefined,
      setupRequired: setupRequired === "yes",
      billingCompany: billingCompany.trim() || undefined,
      billingTaxNumber: billingTaxNumber.trim() || undefined,
      billingAddress: billingAddress.trim() || undefined,
      specialRequirements: specialRequirements.trim() || undefined,
      budget: budget.trim() || undefined,
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/intake/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(brief),
      });
      if (!res.ok) throw new Error();
      onSubmit();
    } catch {
      toast.error("Hiba történt a beküldés során.");
    } finally {
      setSubmitting(false);
    }
  }

  // Track which sections have all fields filled
  const contactFilled = isFilled(clientName) && isFilled(clientEmail) && isFilled(clientPhone);
  const eventFilled = isFilled(eventName) && isFilled(eventType) && isFilled(eventDate) && isFilled(guestCount);
  const venueFilled = isFilled(venueName) && isFilled(venueAddress);
  const equipmentFilled = equipment.some((e) => e.name.trim());

  return (
    <div className="max-w-3xl mx-auto py-8 px-6">
      {/* Header */}
      <div className="mb-8">
        <button
          onClick={onBack}
          className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mb-4"
        >
          <ChevronLeft className="w-4 h-4" /> Vissza
        </button>
        <h1 className="text-2xl font-bold text-gray-900">Igényfelmérő</h1>
        <p className="text-sm text-gray-500 mt-1">
          {missingFields.length > 0
            ? `${Object.keys(prefilled).length} mező kitöltve az AI elemzés alapján. Kérjük, ellenőrizze és egészítse ki a hiányzó adatokat.`
            : "Töltse ki a rendezvény adatait."}
        </p>
      </div>

      <div className="space-y-8">
        {/* ── 1. Contact ── */}
        <Section
          icon={User}
          title="Kapcsolattartó adatok"
          filled={contactFilled}
        >
          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Név"
              required
              missing={missingFields.includes("clientName") && !clientName}
            >
              <input
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Pl. Kovács Anna"
                className="field-input"
              />
            </Field>
            <Field
              label="Email"
              required
              missing={missingFields.includes("clientEmail") && !clientEmail}
            >
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="anna@ceg.hu"
                className="field-input"
              />
            </Field>
            <Field
              label="Telefon"
              required
              missing={missingFields.includes("clientPhone") && !clientPhone}
            >
              <input
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+36 30 123 4567"
                className="field-input"
              />
            </Field>
            <Field label="Cég neve">
              <input
                value={clientCompany}
                onChange={(e) => setClientCompany(e.target.value)}
                placeholder="Opcionális"
                className="field-input"
              />
            </Field>
          </div>
        </Section>

        {/* ── 2. Event ── */}
        <Section
          icon={CalendarDays}
          title="Rendezvény adatok"
          filled={eventFilled}
        >
          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Rendezvény neve"
              required
              missing={missingFields.includes("eventName") && !eventName}
            >
              <input
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder="Pl. Céges Karácsonyi Gála"
                className="field-input"
              />
            </Field>
            <Field
              label="Típus"
              required
              missing={missingFields.includes("eventType") && !eventType}
            >
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="field-input"
              >
                <option value="">Válasszon...</option>
                <option value="esküvő">Esküvő</option>
                <option value="céges gála">Céges gála</option>
                <option value="konferencia">Konferencia</option>
                <option value="termékmutató">Termékmutató / kiállítás</option>
                <option value="születésnap">Születésnap / privát parti</option>
                <option value="fesztivál">Fesztivál / outdoor</option>
                <option value="egyéb">Egyéb</option>
              </select>
            </Field>
            <Field
              label="Dátum"
              required
              missing={missingFields.includes("eventDate") && !eventDate}
            >
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="field-input"
              />
            </Field>
            <Field label="Befejezés dátuma">
              <input
                type="date"
                value={eventEndDate}
                onChange={(e) => setEventEndDate(e.target.value)}
                className="field-input"
              />
            </Field>
            <Field
              label="Vendégszám"
              required
              missing={missingFields.includes("guestCount") && !guestCount}
            >
              <input
                type="number"
                min={1}
                value={guestCount}
                onChange={(e) => setGuestCount(e.target.value)}
                placeholder="Kb. hány fő?"
                className="field-input"
              />
            </Field>
          </div>
        </Section>

        {/* ── 3. Venue ── */}
        <Section icon={MapPin} title="Helyszín" filled={venueFilled}>
          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Helyszín neve"
              required
              missing={missingFields.includes("venueName") && !venueName}
            >
              <input
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                placeholder="Pl. Bálna Budapest"
                className="field-input"
              />
            </Field>
            <Field
              label="Cím"
              required
              missing={missingFields.includes("venueAddress") && !venueAddress}
            >
              <input
                value={venueAddress}
                onChange={(e) => setVenueAddress(e.target.value)}
                placeholder="1093 Budapest, Fővám tér 11-12."
                className="field-input"
              />
            </Field>
            <Field label="Emelet">
              <input
                value={venueFloor}
                onChange={(e) => setVenueFloor(e.target.value)}
                placeholder="Pl. 2. emelet"
                className="field-input"
              />
            </Field>
            <Field label="Teherlift?">
              <select
                value={hasCargoLift}
                onChange={(e) => setHasCargoLift(e.target.value)}
                className="field-input"
              >
                <option value="">Nem tudom</option>
                <option value="yes">Van teherlift</option>
                <option value="no">Nincs teherlift</option>
              </select>
            </Field>
            <Field label="Kültéri / beltéri">
              <select
                value={isOutdoor}
                onChange={(e) => setIsOutdoor(e.target.value)}
                className="field-input"
              >
                <option value="">Válasszon...</option>
                <option value="indoor">Beltéri</option>
                <option value="outdoor">Kültéri</option>
              </select>
            </Field>
            <Field label="Megjegyzés a helyszínről">
              <input
                value={venueNotes}
                onChange={(e) => setVenueNotes(e.target.value)}
                placeholder="Opcionális"
                className="field-input"
              />
            </Field>
          </div>
        </Section>

        {/* ── 4. Equipment ── */}
        <Section icon={Package} title="Eszközök" filled={equipmentFilled}>
          <div className="space-y-3">
            {/* Header row */}
            <div className="grid grid-cols-[1fr_80px_1fr_40px] gap-2 text-xs text-gray-500 font-medium px-1">
              <span>Eszköz neve</span>
              <span>db</span>
              <span>Megjegyzés</span>
              <span />
            </div>

            {equipment.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-[1fr_80px_1fr_40px] gap-2 items-center"
              >
                <input
                  value={item.name}
                  onChange={(e) => updateEquipment(idx, "name", e.target.value)}
                  placeholder="Pl. Chiavari szék (fehér)"
                  className="field-input"
                />
                <input
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(e) =>
                    updateEquipment(idx, "quantity", parseInt(e.target.value) || 1)
                  }
                  className="field-input text-center"
                />
                <input
                  value={item.notes ?? ""}
                  onChange={(e) => updateEquipment(idx, "notes", e.target.value)}
                  placeholder="Opcionális"
                  className="field-input"
                />
                <button
                  onClick={() => removeEquipmentRow(idx)}
                  className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                  title="Törlés"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}

            <button
              onClick={addEquipmentRow}
              className="flex items-center gap-1.5 text-sm text-brand-600 hover:text-brand-700 font-medium mt-1"
            >
              <Plus className="w-4 h-4" />
              Eszköz hozzáadása
            </button>
          </div>
        </Section>

        {/* ── 5. Logistics ── */}
        <Section icon={Truck} title="Logisztika" filled={isFilled(deliveryDate)}>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Szállítás dátuma">
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="field-input"
              />
            </Field>
            <Field label="Szállítás ideje">
              <input
                type="time"
                value={deliveryTime}
                onChange={(e) => setDeliveryTime(e.target.value)}
                className="field-input"
              />
            </Field>
            <Field label="Visszaszállítás dátuma">
              <input
                type="date"
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
                className="field-input"
              />
            </Field>
            <Field label="Visszaszállítás ideje">
              <input
                type="time"
                value={pickupTime}
                onChange={(e) => setPickupTime(e.target.value)}
                className="field-input"
              />
            </Field>
            <Field label="Felállítás / bontás szükséges?">
              <select
                value={setupRequired}
                onChange={(e) => setSetupRequired(e.target.value)}
                className="field-input"
              >
                <option value="">Válasszon...</option>
                <option value="yes">Igen, kérem a szolgáltatást</option>
                <option value="no">Nem, magunk oldjuk meg</option>
              </select>
            </Field>
          </div>
        </Section>

        {/* ── 6. Billing ── */}
        <Section
          icon={Receipt}
          title="Számlázási adatok"
          filled={isFilled(billingCompany)}
          optional
        >
          <div className="grid grid-cols-2 gap-4">
            <Field label="Cég neve">
              <input
                value={billingCompany}
                onChange={(e) => setBillingCompany(e.target.value)}
                placeholder="Számlázandó cég"
                className="field-input"
              />
            </Field>
            <Field label="Adószám">
              <input
                value={billingTaxNumber}
                onChange={(e) => setBillingTaxNumber(e.target.value)}
                placeholder="12345678-2-42"
                className="field-input"
              />
            </Field>
            <Field label="Számlázási cím" className="col-span-2">
              <input
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                placeholder="1234 Budapest, Példa utca 1."
                className="field-input"
              />
            </Field>
          </div>
        </Section>

        {/* ── 7. Extras ── */}
        <div className="grid grid-cols-1 gap-4">
          <Field label="Különleges igények / egyedi elképzelések">
            <textarea
              value={specialRequirements}
              onChange={(e) => setSpecialRequirements(e.target.value)}
              rows={3}
              placeholder="Opcionális — bármi, amit fontos tudnunk"
              className="field-input resize-none"
            />
          </Field>
          <Field label="Tervezett keretösszeg">
            <input
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="Opcionális — pl. 500.000 – 1.000.000 Ft"
              className="field-input"
            />
          </Field>
        </div>

        {/* ── Submit ── */}
        <div className="flex justify-end pt-4 border-t">
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex items-center gap-2 bg-brand-600 text-white px-8 py-3 rounded-xl font-medium hover:bg-brand-700 transition-colors disabled:opacity-50 shadow-md"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Beküldés...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-5 h-5" />
                Igényfelmérő beküldése
              </>
            )}
          </button>
        </div>
      </div>

      {/* Inline styles for field-input (cleaner than repeating tailwind everywhere) */}
      <style jsx global>{`
        .field-input {
          width: 100%;
          border: 1px solid #e5e7eb;
          border-radius: 0.5rem;
          padding: 0.5rem 0.75rem;
          font-size: 0.875rem;
          transition: border-color 0.15s, box-shadow 0.15s;
          outline: none;
          background: white;
        }
        .field-input:focus {
          border-color: #6366f1;
          box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.15);
        }
        .field-input::placeholder {
          color: #9ca3af;
        }
        .field-input.missing-highlight {
          border-color: #f59e0b;
          background: #fffbeb;
        }
      `}</style>
    </div>
  );
}

// ── Sub-components ──────────────────────────────────────────────

function Section({
  icon: Icon,
  title,
  filled,
  optional,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  filled: boolean;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white border rounded-xl p-6 shadow-sm">
      <div className="flex items-center gap-3 mb-5">
        <div
          className={cn(
            "w-9 h-9 rounded-lg flex items-center justify-center",
            filled ? "bg-green-50" : "bg-gray-100"
          )}
        >
          <Icon
            className={cn(
              "w-5 h-5",
              filled ? "text-green-600" : "text-gray-500"
            )}
          />
        </div>
        <div>
          <h2 className="font-semibold text-gray-900 text-sm">{title}</h2>
          {optional && (
            <span className="text-xs text-gray-400">Opcionális</span>
          )}
        </div>
        {filled && <CheckCircle2 className="w-4 h-4 text-green-500 ml-auto" />}
      </div>
      {children}
    </div>
  );
}

function Field({
  label,
  required,
  missing,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  missing?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 mb-1">
        {label}
        {required && <span className="text-red-400">*</span>}
        {missing && (
          <span className="text-orange-500 text-[10px] font-normal">
            — kitöltendő
          </span>
        )}
      </label>
      {children}
    </div>
  );
}
