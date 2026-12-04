import React from 'react';
import { CheckCircle2, MessageCircle, Navigation } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import type { BusinessSettings, LocalOrderRecord } from '../types';
import { buildWhatsAppOrderUrl, formatQtyLabel, formatRs } from '../utils/calculations';

interface OrderConfirmationViewProps {
  order: LocalOrderRecord;
  settings: BusinessSettings;
  onTrackOrder: (orderId: string) => void;
  onBackToShop: () => void;
}

export const OrderConfirmationView: React.FC<OrderConfirmationViewProps> = ({
  order,
  settings,
  onTrackOrder,
  onBackToShop,
}) => {
  const { lang, t } = useLanguage();
  const businessName = lang === 'ur' ? settings.businessNameUr : settings.businessNameEn;
  const waHref = buildWhatsAppOrderUrl(settings.whatsappNumber, order, businessName);

  return (
    <div className="max-w-lg mx-auto py-8 px-4">
      <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#15803d] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-extrabold text-[#1A201C]">{t.orderConfirmed}</h1>
          <p className="text-sm text-[#5C665F]">
            {t.orderNumberLabel}:{' '}
            <span className="font-mono font-bold text-[#1A201C]">{order.orderNumber}</span>
          </p>
        </div>

        {/* Receipt Summary */}
        <div className="bg-[#FAF9F6] rounded-2xl border border-stone-200 p-4 text-start space-y-2.5">
          <div className="text-xs text-[#5C665F]">
            {order.colonyName} · {order.houseNo}
          </div>
          <div className="divide-y divide-stone-200/70">
            {order.items.map((item) => (
              <div key={item.productId} className="py-2 flex justify-between text-sm">
                <span>
                  {lang === 'ur' ? item.nameUr : item.nameEn} ({formatQtyLabel(item.qty, item.unit, lang)})
                </span>
                <span className="font-semibold tabular-nums">{formatRs(item.lineTotal)}</span>
              </div>
            ))}
          </div>
          <div className="pt-2 border-t border-stone-200 flex justify-between font-extrabold text-[#1A201C]">
            <span>{t.total} ({t.codBadge})</span>
            <span className="text-[#15803d] tabular-nums">{formatRs(order.total)}</span>
          </div>
        </div>

        {/* WhatsApp & Track CTAs (business number never displayed in raw UI) */}
        <div className="space-y-3">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[50px] rounded-2xl bg-[#15803d] text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#166534] transition shadow-sm"
          >
            <MessageCircle className="w-5 h-5" />
            <span>{t.sendOnWhatsApp}</span>
          </a>

          <button
            type="button"
            onClick={() => onTrackOrder(order.id)}
            className="w-full min-h-[46px] rounded-2xl bg-emerald-50 border border-emerald-200 text-[#15803d] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-emerald-100 transition"
          >
            <Navigation className="w-4 h-4" />
            <span>{t.trackOrder}</span>
          </button>

          <button
            type="button"
            onClick={onBackToShop}
            className="w-full min-h-[44px] rounded-xl text-sm font-semibold text-[#5C665F] hover:text-[#1A201C]"
          >
            {t.backToShop}
          </button>
        </div>
      </div>
    </div>
  );
};
