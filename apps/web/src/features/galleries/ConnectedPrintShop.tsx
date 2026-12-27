"use client";

import {
  MERCH_PRODUCT_CATALOG,
  formatCurrencyCents,
  getActiveGalleryCampaign,
  type GalleryCategoryMeta,
  type MarketingCampaign,
  type MerchProductType,
} from "@potoalbum/album-schema";
import {
  Check,
  Copy,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { EditorModal } from "@/features/trips/EditorModal";

interface CartItem {
  id: string;
  productId: MerchProductType;
  label: string;
  unitCents: number;
  photoTitle: string;
  qty: number;
}

interface ConnectedPrintShopProps {
  galleryTitle: string;
  categoryMeta?: GalleryCategoryMeta | null;
  campaigns?: MarketingCampaign[] | null;
  isDarkCanvas?: boolean;
  samplePhotoTitle?: string;
}

/**
 * Renders the active Marketing Automation campaign banner (Early Bird, Black Friday,
 * Abandoned Cart, etc.) + Connected Print & Merch Shop cart inside the gallery.
 */
export function ConnectedPrintShop({
  galleryTitle,
  categoryMeta,
  campaigns = [],
  isDarkCanvas = false,
  samplePhotoTitle = "Selección de galería",
}: ConnectedPrintShopProps) {
  const activeCampaign = getActiveGalleryCampaign(campaigns);
  const abandonedCartCampaign = (campaigns ?? []).find(
    (c) => c.preset === "abandoned_cart" && c.enabled,
  );
  const enabledProducts = MERCH_PRODUCT_CATALOG.filter((p) =>
    (categoryMeta?.enabledMerchProducts ?? ["print", "mug", "tshirt", "calendar"]).includes(
      p.id,
    ),
  );

  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [couponInput, setCouponInput] = useState(
    activeCampaign?.couponCode ?? "",
  );
  const [appliedDiscount, setAppliedDiscount] = useState<number>(
    activeCampaign?.discountPercent ?? 0,
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);

  if (!activeCampaign && !categoryMeta?.merchEnabled) {
    return null;
  }

  const addProductToCart = (productId: MerchProductType) => {
    const prod = MERCH_PRODUCT_CATALOG.find((p) => p.id === productId);
    if (!prod) return;
    const unitCents =
      categoryMeta?.merchPricesCents?.[productId] ?? prod.defaultPriceCents;
    setOrderPlaced(false);
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === productId);
      if (existing) {
        return prev.map((item) =>
          item.productId === productId ? { ...item, qty: item.qty + 1 } : item,
        );
      }
      return [
        ...prev,
        {
          id: `${productId}-${Date.now()}`,
          productId,
          label: prod.label,
          unitCents,
          photoTitle: samplePhotoTitle,
          qty: 1,
        },
      ];
    });
    setCartOpen(true);
  };

  const subtotalCents = cart.reduce(
    (sum, item) => sum + item.unitCents * item.qty,
    0,
  );
  const discountCents = Math.round((subtotalCents * appliedDiscount) / 100);
  const totalCents = Math.max(0, subtotalCents - discountCents);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const matched = (campaigns ?? []).find(
      (c) => c.enabled && c.couponCode.toUpperCase() === code,
    );
    if (matched) {
      setAppliedDiscount(matched.discountPercent);
    } else if (activeCampaign && code === activeCampaign.couponCode.toUpperCase()) {
      setAppliedDiscount(activeCampaign.discountPercent);
    } else {
      setAppliedDiscount(0);
    }
  };

  const handleCopyCode = async () => {
    if (!activeCampaign) return;
    await navigator.clipboard.writeText(activeCampaign.couponCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <>
      {/* Active Marketing Automation Banner */}
      {activeCampaign && (
        <aside
          aria-label="Campaña promocional de la galería"
          className={`mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-3.5 text-xs ${
            isDarkCanvas
              ? "border-amber-300/30 bg-amber-400/12 text-amber-100"
              : "hl-p3"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {activeCampaign.title}: {activeCampaign.headline}
              </p>
              <p className="mt-0.5 opacity-85">{activeCampaign.message}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeCampaign.discountPercent > 0 && (
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-current/25 bg-black/10 px-3 py-1 font-mono text-[11px] font-semibold"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3 w-3" aria-hidden="true" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Tag className="h-3 w-3" aria-hidden="true" />
                    <span>{activeCampaign.couponCode}</span>
                    <Copy className="h-3 w-3 opacity-75" aria-hidden="true" />
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="hl-p1 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Tienda de prints{cart.length > 0 ? ` (${cart.length})` : ""}
              </span>
            </button>
          </div>
        </aside>
      )}

      {/* Connected Print Shop Modal */}
      <EditorModal
        open={cartOpen}
        title={`Tienda conectada · ${galleryTitle}`}
        subtitle="Encarga copias Fine Art, álbumes, mugs, camisetas o descargas sin salir de la galería."
        onClose={() => setCartOpen(false)}
      >
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {enabledProducts.map((product) => {
              const priceCents =
                categoryMeta?.merchPricesCents?.[product.id] ??
                product.defaultPriceCents;
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => addProductToCart(product.id)}
                  className="flex cursor-pointer flex-col justify-between rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-3.5 text-left transition-colors hover:border-stone-500"
                >
                  <div>
                    <p className="text-xs font-semibold text-stone-900">
                      {product.label}
                    </p>
                    <p className="mt-1 text-[11px] text-stone-500">
                      {product.description}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs font-semibold text-stone-900">
                    <span className="font-mono">
                      {formatCurrencyCents(priceCents, "EUR")}
                    </span>
                    <span className="hl-p3 rounded-full px-2 py-0.5 text-[10px]">
                      + Añadir
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Cart summary */}
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-stone-900">
                Tu pedido ({cart.reduce((n, i) => n + i.qty, 0)} uds.)
              </p>
              {abandonedCartCampaign && cart.length > 0 && (
                <span className="hl-p3 rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                  Campaña Carrito: -{abandonedCartCampaign.discountPercent}% con{" "}
                  {abandonedCartCampaign.couponCode}
                </span>
              )}
            </div>

            {cart.length === 0 ? (
              <p className="mt-2 text-xs text-stone-500">
                Selecciona cualquier producto arriba para añadirlo al pedido de
                esta galería.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                <ul className="space-y-2">
                  {cart.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-stone-900">
                        {item.qty}× {item.label}{" "}
                        <span className="text-stone-500">
                          ({item.photoTitle})
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-stone-900">
                          {formatCurrencyCents(item.unitCents * item.qty, "EUR")}
                        </span>
                        <button
                          type="button"
                          aria-label="Quitar artículo"
                          onClick={() =>
                            setCart((prev) =>
                              prev.filter((x) => x.id !== item.id),
                            )
                          }
                          className="cursor-pointer text-stone-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* Coupon input */}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Código de campaña (ej. EARLY15)"
                    className="flex-1 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 font-mono text-xs uppercase text-stone-900"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="hl-p2 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    Aplicar código
                  </button>
                </div>

                <dl className="space-y-1 border-t border-[var(--hairline)] pt-3 text-xs text-stone-600">
                  <div className="flex justify-between">
                    <dt>Subtotal</dt>
                    <dd className="font-mono">
                      {formatCurrencyCents(subtotalCents, "EUR")}
                    </dd>
                  </div>
                  {discountCents > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt>Descuento campaña (-{appliedDiscount}%)</dt>
                      <dd className="font-mono">
                        -{formatCurrencyCents(discountCents, "EUR")}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between pt-1 text-sm font-semibold text-stone-900">
                    <dt>Total estimado</dt>
                    <dd className="font-mono">
                      {formatCurrencyCents(totalCents, "EUR")}
                    </dd>
                  </div>
                </dl>

                {orderPlaced ? (
                  <p
                    role="status"
                    className="hl-p3 rounded-xl px-3.5 py-2.5 text-xs font-medium"
                  >
                    Solicitud de pedido enviada al estudio. Recibirás la
                    confirmación de producción y envío con Stripe en tu correo.
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setOrderPlaced(true)}
                    className="hl-p1 w-full cursor-pointer rounded-full px-5 py-2.5 text-xs font-semibold"
                  >
                    Finalizar pedido · {formatCurrencyCents(totalCents, "EUR")}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </EditorModal>
    </>
  );
}
