import React, { useCallback, useEffect, useState } from 'react';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { Download, MapPin, Phone } from 'lucide-react';
import { adminUpdateOrder, fetchOrdersPage } from '../../lib/firestoreService';
import type { Colony, Order, OrderStatus, Rider } from '../../types';
import { buildGoogleMapsUrl, downloadCsv, formatQtyLabel, formatRs, getTodayDateKey } from '../../utils/calculations';

interface AdminOrdersProps {
  colonies: Colony[];
  riders: Rider[];
  onOrderUpdated: () => Promise<void>;
}

const STATUS_OPTIONS: OrderStatus[] = ['new', 'preparing', 'out_for_delivery', 'delivered'];

export const AdminOrders: React.FC<AdminOrdersProps> = ({ colonies, riders, onOrderUpdated }) => {
  const [dateFilter, setDateFilter] = useState(getTodayDateKey());
  const [colonyFilter, setColonyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [orders, setOrders] = useState<Order[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadOrders = useCallback(
    async (append = false, nextCursor: QueryDocumentSnapshot | null = null) => {
      setLoading(true);
      try {
        const res = await fetchOrdersPage({
          dateKey: dateFilter || undefined,
          colonySlug: colonyFilter,
          status: statusFilter,
          pageSize: 20,
          cursor: nextCursor,
        });
        setOrders((prev) => (append ? [...prev, ...res.orders] : res.orders));
        setCursor(res.lastDoc);
        setHasMore(res.hasMore);
      } finally {
        setLoading(false);
      }
    },
    [dateFilter, colonyFilter, statusFilter]
  );

  useEffect(() => {
    void loadOrders(false, null);
  }, [loadOrders]);

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    setSavingId(orderId);
    try {
      await adminUpdateOrder(orderId, {
        status,
        ...(status === 'delivered' ? { paymentStatus: 'paid' } : {}),
      });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status, paymentStatus: status === 'delivered' ? 'paid' : o.paymentStatus } : o
        )
      );
      await onOrderUpdated();
    } finally {
      setSavingId(null);
    }
  };

  const handleAssignRider = async (orderId: string, riderUid: string) => {
    const rider = riders.find((r) => r.uid === riderUid);
    setSavingId(orderId);
    try {
      await adminUpdateOrder(orderId, {
        riderId: rider ? rider.uid : '',
        riderName: rider ? rider.name : '',
      });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, riderId: rider ? rider.uid : '', riderName: rider ? rider.name : '' } : o
        )
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `orders-${dateFilter || 'all'}.csv`,
      ['Order #', 'Date', 'Colony', 'Customer', 'Phone', 'House/Flat', 'Slot', 'Items', 'Total (Rs)', 'Status', 'Rider'],
      orders.map((o) => [
        o.orderNumber,
        o.dateKey,
        o.colonyName,
        o.customerName,
        o.customerPhone,
        o.houseNo,
        o.deliverySlot,
        o.items.map((i) => `${i.nameEn} ${formatQtyLabel(i.qty, i.unit)}`).join('; '),
        o.total,
        o.status,
        o.riderName || 'Unassigned',
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-[#1A201C]">Orders Management</h2>
        <button
          type="button"
          onClick={handleExportCsv}
          className="min-h-[40px] px-3.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-[#1A201C] flex items-center gap-1.5 hover:bg-stone-50"
        >
          <Download className="w-4 h-4 text-[#15803d]" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="ord-date" className="block text-xs font-semibold text-[#5C665F] mb-1">
            Date
          </label>
          <input
            id="ord-date"
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-stone-300 px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="ord-colony" className="block text-xs font-semibold text-[#5C665F] mb-1">
            Colony
          </label>
          <select
            id="ord-colony"
            value={colonyFilter}
            onChange={(e) => setColonyFilter(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-stone-300 px-3 text-sm bg-white"
          >
            <option value="all">All Colonies</option>
            {colonies.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="ord-status" className="block text-xs font-semibold text-[#5C665F] mb-1">
            Status
          </label>
          <select
            id="ord-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as OrderStatus | 'all')}
            className="w-full min-h-[42px] rounded-xl border border-stone-300 px-3 text-sm bg-white"
          >
            <option value="all">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Orders List */}
      {loading && orders.length === 0 ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-stone-200 p-5 h-28 animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-sm text-[#5C665F]">
          No orders found for these filters.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((ord) => (
            <div key={ord.id} className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-3 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-[#5C665F] font-mono">
                    {ord.orderNumber} · {ord.dateKey} · {ord.deliverySlot}
                  </div>
                  <h3 className="text-base font-bold text-[#1A201C]">
                    {ord.customerName} — {ord.houseNo}
                  </h3>
                  <p className="text-xs text-[#5C665F]">{ord.colonyName} · {ord.customerPhone}</p>
                </div>
                <div className="text-end">
                  <div className="text-base font-extrabold text-[#15803d] tabular-nums">{formatRs(ord.total)}</div>
                  <div className="text-xs text-[#5C665F]">{ord.paymentStatus}</div>
                </div>
              </div>

              <div className="bg-[#FAF9F6] rounded-xl p-3 text-xs space-y-1">
                {ord.items.map((item) => (
                  <div key={item.productId} className="flex justify-between">
                    <span>{item.nameEn} ({formatQtyLabel(item.qty, item.unit)})</span>
                    <span className="tabular-nums font-semibold">{formatRs(item.lineTotal)}</span>
                  </div>
                ))}
                {ord.note && <div className="text-[#5C665F] pt-1 border-t border-stone-200">Note: {ord.note}</div>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-center">
                <select
                  aria-label={`Status for ${ord.orderNumber}`}
                  value={ord.status}
                  disabled={savingId === ord.id}
                  onChange={(e) => handleStatusChange(ord.id, e.target.value as OrderStatus)}
                  className="min-h-[42px] rounded-xl border border-stone-300 px-3 text-xs font-semibold bg-white"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>

                <select
                  aria-label={`Assign rider for ${ord.orderNumber}`}
                  value={ord.riderId}
                  disabled={savingId === ord.id}
                  onChange={(e) => handleAssignRider(ord.id, e.target.value)}
                  className="min-h-[42px] rounded-xl border border-stone-300 px-3 text-xs font-semibold bg-white"
                >
                  <option value="">Unassigned Rider</option>
                  {riders
                    .filter((r) => r.active)
                    .map((r) => (
                      <option key={r.uid} value={r.uid}>
                        {r.name}
                      </option>
                    ))}
                </select>

                <a
                  href={buildGoogleMapsUrl(ord.lat, ord.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold text-[#1A201C] flex items-center justify-center gap-1.5 hover:bg-stone-50"
                >
                  <MapPin className="w-4 h-4 text-[#15803d]" />
                  <span>Google Maps</span>
                </a>

                <a
                  href={`tel:${ord.customerPhone}`}
                  className="min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold text-[#1A201C] flex items-center justify-center gap-1.5 hover:bg-stone-50"
                >
                  <Phone className="w-4 h-4 text-[#15803d]" />
                  <span>Call Customer</span>
                </a>
              </div>
            </div>
          ))}

          {hasMore && (
            <button
              type="button"
              onClick={() => loadOrders(true, cursor)}
              className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white text-sm font-semibold text-[#1A201C] hover:bg-stone-50"
            >
              Load More Orders
            </button>
          )}
        </div>
      )}
    </div>
  );
};
