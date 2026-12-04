import React, { useEffect, useState } from 'react';
import { Download, Save, Users } from 'lucide-react';
import { fetchCustomers, saveBusinessSettings } from '../../lib/firestoreService';
import type { BusinessSettings, Customer } from '../../types';
import { downloadCsv, formatRs } from '../../utils/calculations';

interface AdminCustomersSettingsProps {
  settings: BusinessSettings;
  onSettingsSaved: (next: BusinessSettings) => void;
}

export const AdminCustomersSettings: React.FC<AdminCustomersSettingsProps> = ({
  settings,
  onSettingsSaved,
}) => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [businessNameEn, setBusinessNameEn] = useState(settings.businessNameEn);
  const [businessNameUr, setBusinessNameUr] = useState(settings.businessNameUr);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber);
  const [deliveryFee, setDeliveryFee] = useState(String(settings.deliveryFee));
  const [freeDeliveryAbove, setFreeDeliveryAbove] = useState(String(settings.freeDeliveryAbove));
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    fetchCustomers(60).then(setCustomers).catch(() => {});
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const next: BusinessSettings = {
        businessNameEn: businessNameEn.trim() || 'TazaSabzi',
        businessNameUr: businessNameUr.trim() || 'تازہ سبزی',
        whatsappNumber: whatsappNumber.trim(),
        deliveryFee: Math.max(0, Number(deliveryFee) || 0),
        freeDeliveryAbove: Math.max(0, Number(freeDeliveryAbove) || 0),
      };
      await saveBusinessSettings(next);
      onSettingsSaved(next);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Settings Section */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-[#1A201C]">Business & WhatsApp Settings</h2>
        <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="s-name-en" className="block text-xs font-semibold text-[#5C665F] mb-1">
                Business Name (English)
              </label>
              <input
                id="s-name-en"
                type="text"
                required
                value={businessNameEn}
                onChange={(e) => setBusinessNameEn(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-stone-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="s-name-ur" className="block text-xs font-semibold text-[#5C665F] mb-1">
                Business Name (Urdu)
              </label>
              <input
                id="s-name-ur"
                type="text"
                dir="rtl"
                required
                value={businessNameUr}
                onChange={(e) => setBusinessNameUr(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-stone-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="s-wa" className="block text-xs font-semibold text-[#5C665F] mb-1">
                Business WhatsApp Number (e.g. 923001234567)
              </label>
              <input
                id="s-wa"
                type="tel"
                placeholder="923001234567"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-stone-300 px-3 text-sm tabular-nums"
              />
              <p className="text-[11px] text-[#5C665F] mt-1">
                Used for the customer &quot;Send on WhatsApp&quot; button; customers never see this raw number.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="s-fee" className="block text-xs font-semibold text-[#5C665F] mb-1">
                  Delivery Fee (Rs)
                </label>
                <input
                  id="s-fee"
                  type="number"
                  min="0"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-stone-300 px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="s-free" className="block text-xs font-semibold text-[#5C665F] mb-1">
                  Free Above (Rs)
                </label>
                <input
                  id="s-free"
                  type="number"
                  min="0"
                  value={freeDeliveryAbove}
                  onChange={(e) => setFreeDeliveryAbove(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-stone-300 px-3 text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            {savedNotice ? (
              <span className="text-xs font-semibold text-[#15803d]">Settings saved to Firestore!</span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-[#15803d] text-white text-sm font-bold flex items-center gap-2 hover:bg-[#166534]"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Customers List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-[#1A201C] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#15803d]" />
            <span>Customers ({customers.length})</span>
          </h3>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'customers-list.csv',
                ['Name', 'Phone', 'Colony', 'House/Flat', 'Orders', 'Total Spent (Rs)'],
                customers.map((c) => [c.name, c.phone, c.lastColonySlug, c.lastHouseNo, c.totalOrders, c.totalSpent])
              )
            }
            className="min-h-[38px] px-3.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-4 h-4 text-[#15803d]" />
            <span>Export CSV</span>
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 overflow-x-auto shadow-sm">
          <table className="w-full text-sm text-start">
            <thead className="bg-[#FAF9F6] text-xs text-[#5C665F] border-b border-stone-200">
              <tr>
                <th className="py-3 px-4 text-start">Customer</th>
                <th className="py-3 px-4 text-start">Phone</th>
                <th className="py-3 px-4 text-start">Address</th>
                <th className="py-3 px-4 text-end">Orders</th>
                <th className="py-3 px-4 text-end">Total Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[#5C665F]">
                    Customers appear automatically after syncing orders.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-bold text-[#1A201C]">{c.name}</td>
                    <td className="py-3 px-4 font-mono text-xs">{c.phone}</td>
                    <td className="py-3 px-4 text-xs text-[#5C665F]">{c.lastColonySlug} · {c.lastHouseNo}</td>
                    <td className="py-3 px-4 text-end tabular-nums">{c.totalOrders}</td>
                    <td className="py-3 px-4 text-end tabular-nums font-bold text-[#15803d]">{formatRs(c.totalSpent)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
