"use client";

import type { ShippingAddress } from "@potoalbum/album-schema";
import { Check, Loader2, MapPin, Plus, Star, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  mapShippingAddressRow,
  type ShippingAddressRow,
} from "@/lib/supabase/mappers";

interface ShippingAddressesSectionProps {
  userId: string;
  initialAddresses: ShippingAddress[];
  selectable?: boolean;
  selectedAddressId?: string | null;
  onSelectAddress?: (address: ShippingAddress) => void;
  onAddressesChange?: (next: ShippingAddress[]) => void;
}

export function ShippingAddressesSection({
  userId,
  initialAddresses,
  selectable = false,
  selectedAddressId,
  onSelectAddress,
  onAddressesChange,
}: ShippingAddressesSectionProps) {
  const [addresses, setAddresses] =
    useState<ShippingAddress[]>(initialAddresses);
  const [showForm, setShowForm] = useState(initialAddresses.length === 0);
  const [label, setLabel] = useState("Casa");
  const [recipientName, setRecipientName] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [region, setRegion] = useState("");
  const [country, setCountry] = useState("España");
  const [phone, setPhone] = useState("");
  const [isDefault, setIsDefault] = useState(initialAddresses.length === 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const syncList = (next: ShippingAddress[]) => {
    setAddresses(next);
    onAddressesChange?.(next);
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!recipientName.trim() || !line1.trim() || !city.trim()) return;
    setSaving(true);
    setError(null);

    try {
      const supabase = createClient();
      if (isDefault) {
        await supabase
          .from("shipping_addresses")
          .update({ is_default: false })
          .eq("user_id", userId);
      }

      const { data, error: insertError } = await supabase
        .from("shipping_addresses")
        .insert({
          user_id: userId,
          label: label.trim() || "Casa",
          recipient_name: recipientName.trim(),
          line1: line1.trim(),
          line2: line2.trim() || null,
          city: city.trim(),
          postal_code: postalCode.trim(),
          region: region.trim() || null,
          country: country.trim() || "España",
          phone: phone.trim() || null,
          is_default: isDefault || addresses.length === 0,
        })
        .select("*")
        .single();

      if (insertError) {
        setError(insertError.message);
        return;
      }

      const created = mapShippingAddressRow(data as ShippingAddressRow);
      const next = [
        created,
        ...addresses.map((addr) =>
          created.isDefault ? { ...addr, isDefault: false } : addr,
        ),
      ];
      syncList(next);
      onSelectAddress?.(created);

      setRecipientName("");
      setLine1("");
      setLine2("");
      setCity("");
      setPostalCode("");
      setRegion("");
      setPhone("");
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleMakeDefault = async (addressId: string) => {
    setSaving(true);
    setError(null);
    try {
      const supabase = createClient();
      await supabase
        .from("shipping_addresses")
        .update({ is_default: false })
        .eq("user_id", userId);
      const { error: updateError } = await supabase
        .from("shipping_addresses")
        .update({ is_default: true, updated_at: new Date().toISOString() })
        .eq("id", addressId);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      const next = addresses.map((addr) => ({
        ...addr,
        isDefault: addr.id === addressId,
      }));
      syncList(next);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (addressId: string) => {
    setSaving(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: delError } = await supabase
        .from("shipping_addresses")
        .delete()
        .eq("id", addressId);

      if (delError) {
        setError(delError.message);
        return;
      }

      const next = addresses.filter((addr) => addr.id !== addressId);
      syncList(next);
      if (selectedAddressId === addressId && next[0]) {
        onSelectAddress?.(next[0]);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-stone-500" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-stone-900">
            Direcciones de envío
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-400 hover:text-stone-900"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showForm ? "Cerrar formulario" : "Añadir dirección"}</span>
        </button>
      </div>

      {addresses.length > 0 && (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {addresses.map((addr) => {
            const isSelected = selectable && selectedAddressId === addr.id;
            return (
              <li
                key={addr.id}
                onClick={selectable ? () => onSelectAddress?.(addr) : undefined}
                className={`rounded-2xl border p-4 text-xs transition-colors ${
                  selectable ? "cursor-pointer" : ""
                } ${
                  isSelected
                    ? "border-stone-900 bg-stone-900/5 ring-1 ring-stone-900"
                    : "border-[var(--hairline)] bg-white hover:border-stone-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-stone-900">
                      {addr.label}
                    </span>
                    {addr.isDefault && (
                      <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-600">
                        Predeterminada
                      </span>
                    )}
                  </div>
                  {isSelected && (
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-stone-900 text-stone-50">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </div>

                <p className="mt-2 font-medium text-stone-800">
                  {addr.recipientName}
                </p>
                <p className="mt-0.5 text-stone-600">
                  {addr.line1}
                  {addr.line2 ? `, ${addr.line2}` : ""}
                </p>
                <p className="text-stone-600">
                  {addr.postalCode} {addr.city}
                  {addr.region ? `, ${addr.region}` : ""} · {addr.country}
                </p>
                {addr.phone && (
                  <p className="mt-0.5 text-stone-500">Tel. {addr.phone}</p>
                )}

                {!selectable && (
                  <div className="mt-3 flex items-center gap-3 border-t border-stone-100 pt-2.5">
                    {!addr.isDefault && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleMakeDefault(addr.id)}
                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-stone-600 hover:text-stone-900"
                      >
                        <Star className="h-3 w-3" aria-hidden="true" />
                        <span>Marcar predeterminada</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDelete(addr.id)}
                      className="ml-auto inline-flex cursor-pointer items-center gap-1 text-[11px] text-stone-500 hover:text-red-600"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="space-y-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-4 text-xs"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-600">
            Nueva dirección de envío
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                Etiqueta *
              </label>
              <input
                type="text"
                required
                placeholder="Casa, Estudio, Oficina..."
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                Nombre completo destinatario *
              </label>
              <input
                type="text"
                required
                placeholder="Nombre y apellidos"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                Calle y número *
              </label>
              <input
                type="text"
                required
                placeholder="Carrer / Calle, número"
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                Piso / Puerta (opcional)
              </label>
              <input
                type="text"
                placeholder="3º 2ª, Bloque B..."
                value={line2}
                onChange={(e) => setLine2(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                Código postal *
              </label>
              <input
                type="text"
                required
                placeholder="08008"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                Ciudad *
              </label>
              <input
                type="text"
                required
                placeholder="Barcelona"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                Provincia / Región
              </label>
              <input
                type="text"
                placeholder="Cataluña"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                País *
              </label>
              <input
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-4">
              <input
                type="tel"
                placeholder="Teléfono para mensajería (opcional)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-56 rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              />
              <label className="inline-flex cursor-pointer items-center gap-2 text-stone-700">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="h-3.5 w-3.5 accent-stone-900"
                />
                <span>Usar como predeterminada</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-60"
            >
              {saving && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>Guardar dirección</span>
            </button>
          </div>
        </form>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </p>
      )}
    </div>
  );
}
