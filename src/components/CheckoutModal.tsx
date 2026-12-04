import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, Minus, Plus, ShoppingBasket, Trash2, X } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { useLanguage } from '../contexts/LanguageContext';
import { createOrder } from '../lib/firestoreService';
import type { BusinessSettings, Colony, DeliverySlot, LocalOrderRecord, PaymentMethod } from '../types';
import {
  calculateCartTotals,
  formatQtyLabel,
  formatRs,
  generateOrderNumber,
  generateUnguessableOrderId,
  getTodayDateKey,
} from '../utils/calculations';
import { LeafletPinMap } from './LeafletPinMap';

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  selectedColony: Colony;
  settings: BusinessSettings;
  onOrderSuccess: (order: LocalOrderRecord) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  onClose,
  selectedColony,
  settings,
  onOrderSuccess,
}) => {
  const { lang, t } = useLanguage();
  const { items, addOrUpdateItem, removeItem, clearCart, savedProfile, saveCustomerProfile, addOrderToHistory } =
    useCart();

  const [customerName, setCustomerName] = useState(savedProfile?.name ?? '');
  const [customerPhone, setCustomerPhone] = useState(savedProfile?.phone ?? '');
  const [houseNo, setHouseNo] = useState(savedProfile?.houseNo ?? '');
  const [deliverySlot, setDeliverySlot] = useState<DeliverySlot>(savedProfile?.deliverySlot ?? 'morning');
  const [note, setNote] = useState('');
  const [lat, setLat] = useState(savedProfile?.lat ?? selectedColony.defaultLat);
  const [lng, setLng] = useState(savedProfile?.lng ?? selectedColony.defaultLng);
  const [paymentMethod] = useState<PaymentMethod>('cod');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const summary = useMemo(
    () => calculateCartTotals(items, settings.deliveryFee, settings.freeDeliveryAbove),
    [items, settings.deliveryFee, settings.freeDeliveryAbove]
  );

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (summary.items.length === 0) {
      setErrorMsg(lang === 'ur' ? 'آپ کی ٹوکری خالی ہے۔' : 'Your basket is empty.');
      return;
    }
    if (customerName.trim().length < 2) {
      setErrorMsg(lang === 'ur' ? 'براہِ کرم اپنا پورا نام درج کریں۔' : 'Please enter your full name.');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 10) {
      setErrorMsg(lang === 'ur' ? 'براہِ کرم درست موبائل نمبر درج کریں۔' : 'Please enter a valid mobile number (e.g. 03001234567).');
      return;
    }
    if (houseNo.trim().length < 1) {
      setErrorMsg(lang === 'ur' ? 'فلیٹ یا مکان نمبر لازمی ہے۔' : 'Flat / House number is required.');
      return;
    }

    setSubmitting(true);
    const orderId = generateUnguessableOrderId();
    const orderNumber = generateOrderNumber();
    const dateKey = getTodayDateKey();
    const colonyName = lang === 'ur' ? selectedColony.nameUr : selectedColony.nameEn;

    try {
      await createOrder(orderId, {
        orderNumber,
        colonyId: selectedColony.id,
        colonySlug: selectedColony.slug,
        colonyName: selectedColony.nameEn,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        houseNo: houseNo.trim(),
        deliverySlot,
        note: note.trim(),
        lat,
        lng,
        items: summary.items,
        subtotal: summary.subtotal,
        deliveryFee: summary.deliveryFee,
        total: summary.total,
        paymentMethod,
        paymentStatus: 'pending',
        status: 'new',
        riderId: '',
        riderName: '',
        dateKey,
      });

      const localRecord: LocalOrderRecord = {
        id: orderId,
        orderNumber,
        colonySlug: selectedColony.slug,
        colonyName,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        houseNo: houseNo.trim(),
        deliverySlot,
        note: note.trim(),
        lat,
        lng,
        items: summary.items,
        subtotal: summary.subtotal,
        deliveryFee: summary.deliveryFee,
        total: summary.total,
        status: 'new',
        dateKey,
        createdAtIso: new Date().toISOString(),
      };

      saveCustomerProfile({
        name: customerName.trim(),
        phone: customerPhone.trim(),
        houseNo: houseNo.trim(),
        deliverySlot,
        lat,
        lng,
        colonySlug: selectedColony.slug,
      });
      addOrderToHistory(localRecord);
      clearCart();
      onOrderSuccess(localRecord);
    } catch (err) {
      console.error(err);
      setErrorMsg(
        lang === 'ur'
          ? 'آرڈر بھیجنے میں مسئلہ آیا۔ انٹرنیٹ چیک کر کے دوبارہ کوشش کریں۔'
          : 'Could not submit order. Please check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.checkout}
        className="w-full max-w-2xl max-h-[92vh] bg-[#FAF9F6] rounded-t-3xl md:rounded-3xl overflow-hidden flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="bg-white px-5 py-4 border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBasket className="w-5 h-5 text-[#15803d]" />
            <h2 className="text-lg font-bold text-[#1A201C]">{t.yourCart}</h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-500 hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-5 space-y-6">
          {items.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center space-y-2">
              <p className="font-bold text-[#1A201C]">{t.emptyCart}</p>
              <p className="text-sm text-[#5C665F]">{t.emptyCartDesc}</p>
            </div>
          ) : (
            <>
              {/* Basket Items */}
              <div className="bg-white rounded-2xl border border-stone-200 divide-y divide-stone-100">
                {items.map((item) => {
                  const isKg = item.product.unit === 'kg';
                  const step = isKg ? 0.25 : 1;
                  return (
                    <div key={item.product.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1A201C] truncate">
                          {lang === 'ur' ? item.product.nameUr : item.product.nameEn}
                        </p>
                        <p className="text-xs text-[#5C665F] tabular-nums">
                          {formatQtyLabel(item.qty, item.product.unit, lang)} ·{' '}
                          {formatRs(Math.round(item.qty * item.product.pricePerUnit))}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Decrease ${item.product.nameEn}`}
                          onClick={() => addOrUpdateItem(item.product, Number((item.qty - step).toFixed(3)))}
                          className="w-9 h-9 rounded-lg border border-stone-200 flex items-center justify-center text-[#1A201C]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Increase ${item.product.nameEn}`}
                          onClick={() => addOrUpdateItem(item.product, Number((item.qty + step).toFixed(3)))}
                          className="w-9 h-9 rounded-lg border border-stone-200 flex items-center justify-center text-[#1A201C]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${item.product.nameEn}`}
                          onClick={() => removeItem(item.product.id)}
                          className="w-9 h-9 rounded-lg text-red-600 hover:bg-red-50 flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Checkout Form */}
              <form id="checkout-form" onSubmit={handleSubmit} className="space-y-4">
                {savedProfile && (
                  <div className="flex items-center gap-2 text-xs font-medium text-[#15803d] bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{t.useSavedDetails}</span>
                  </div>
                )}

                <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="cust-name" className="block text-xs font-semibold text-[#5C665F] mb-1">
                        {t.customerName} *
                      </label>
                      <input
                        id="cust-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-stone-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#15803d]"
                      />
                    </div>
                    <div>
                      <label htmlFor="cust-phone" className="block text-xs font-semibold text-[#5C665F] mb-1">
                        {t.customerPhone} *
                      </label>
                      <input
                        id="cust-phone"
                        type="tel"
                        required
                        placeholder="03001234567"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-stone-300 px-3.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#15803d]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="cust-house" className="block text-xs font-semibold text-[#5C665F] mb-1">
                      {t.houseNo} ({lang === 'ur' ? selectedColony.nameUr : selectedColony.nameEn}) *
                    </label>
                    <input
                      id="cust-house"
                      type="text"
                      required
                      placeholder={lang === 'ur' ? 'مثال: مکان نمبر 14، گلی 5' : 'e.g. House 14, Street 5'}
                      value={houseNo}
                      onChange={(e) => setHouseNo(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-stone-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#15803d]"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#5C665F] mb-1.5">{t.deliverySlot}</span>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(['morning', 'evening'] as DeliverySlot[]).map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setDeliverySlot(slot)}
                          className={`min-h-[44px] rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold border transition ${
                            deliverySlot === slot
                              ? 'bg-[#15803d] text-white border-[#15803d]'
                              : 'bg-[#FAF9F6] text-[#1A201C] border-stone-200'
                          }`}
                        >
                          {slot === 'morning' ? t.morningSlot : t.eveningSlot}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="cust-note" className="block text-xs font-semibold text-[#5C665F] mb-1">
                      {t.orderNote}
                    </label>
                    <input
                      id="cust-note"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-stone-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#15803d]"
                    />
                  </div>
                </div>

                {/* OpenStreetMap + Leaflet Draggable Pin */}
                <div className="bg-white rounded-2xl border border-stone-200 p-4">
                  <LeafletPinMap
                    lat={lat}
                    lng={lng}
                    onChange={(nextLat, nextLng) => {
                      setLat(nextLat);
                      setLng(nextLng);
                    }}
                  />
                </div>

                {/* Payment Method (extensible for JazzCash / Easypaisa later) */}
                <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5">
                  <span className="block text-xs font-semibold text-[#5C665F]">{t.paymentMethod}</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="flex items-center gap-2 rounded-xl border-2 border-[#15803d] bg-emerald-50 px-3 py-2.5 text-xs font-bold text-[#15803d]">
                      <Banknote className="w-4 h-4 shrink-0" />
                      <span>{t.codLabel}</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs text-stone-400">
                      <span>JazzCash</span>
                      <span>{t.comingSoon}</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs text-stone-400">
                      <span>Easypaisa</span>
                      <span>{t.comingSoon}</span>
                    </div>
                  </div>
                </div>

                {/* Totals */}
                <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2 text-sm">
                  <div className="flex justify-between text-[#5C665F]">
                    <span>{t.subtotal}</span>
                    <span className="tabular-nums font-semibold">{formatRs(summary.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#5C665F]">
                    <span>{t.deliveryFee}</span>
                    <span className="tabular-nums font-semibold">
                      {summary.deliveryFee === 0 ? t.free : formatRs(summary.deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-extrabold text-[#1A201C] pt-2 border-t border-stone-100">
                    <span>{t.total}</span>
                    <span className="tabular-nums text-[#15803d]">{formatRs(summary.total)}</span>
                  </div>
                </div>

                {errorMsg && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-medium text-red-700">
                    {errorMsg}
                  </div>
                )}
              </form>
            </>
          )}
        </div>

        {/* Footer Submit */}
        {items.length > 0 && (
          <div className="bg-white p-4 border-t border-stone-200">
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="w-full min-h-[50px] rounded-2xl bg-[#15803d] text-white text-base font-bold hover:bg-[#166534] transition disabled:opacity-60 shadow-sm"
            >
              {submitting ? t.placingOrder : `${t.placeOrder} · ${formatRs(summary.total)}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
