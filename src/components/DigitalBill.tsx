import React from 'react';
import { Download, Printer } from 'lucide-react';
import type { OrderRecord } from '../shared/types';
import { formatDateTime, formatInr } from '../utils/assets';
import { downloadOrderPdf } from '../utils/pdfReceipt';
import { TrishulLeafEmblem } from './BotanicalMotifs';

interface DigitalBillProps {
  order: OrderRecord;
  showActions?: boolean;
}

export function DigitalBill({ order, showActions = true }: DigitalBillProps) {
  const paymentStatusLabel =
    order.paymentStatus === 'paid'
      ? 'Paid'
      : order.paymentStatus === 'refunded'
        ? 'Refunded'
        : 'Pending Payment';

  const paymentStatusClass =
    order.paymentStatus === 'paid'
      ? 'text-[#2D6A4F] border-[#2D6A4F]/30 bg-[#2D6A4F]/10'
      : order.paymentStatus === 'refunded'
        ? 'text-[#765C48] border-[#765C48]/30 bg-[#765C48]/10'
        : 'text-[#8C5318] border-[#C4A46B]/50 bg-[#C4A46B]/15';

  return (
    <div className="print-only-bill rounded-2xl bg-white border border-[#243D30]/15 shadow-xs overflow-hidden text-[#243D30]">
      {/* Receipt Header */}
      <div className="bg-[#243D30] text-[#F8F5EC] px-6 py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <TrishulLeafEmblem className="w-8 h-8 text-[#C4A46B] shrink-0" />
          <div>
            <h3 className="font-display text-2xl font-semibold tracking-wider">TRISHUL CAFE</h3>
            <p className="text-xs text-[#A3B18A]">Mussoorie, Dehradun · Digital Order Receipt</p>
          </div>
        </div>
        <div className="text-right font-mono text-xs">
          <div className="text-[#C4A46B]">ORDER ID</div>
          <div className="text-sm font-semibold">{order.orderNumber}</div>
        </div>
      </div>

      {/* Meta Details */}
      <div className="px-6 py-4 bg-[#F8F5EC]/70 border-b border-[#243D30]/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <span className="text-[#765C48]">Date & Time: </span>
          <span className="font-medium text-[#243D30]">{formatDateTime(order.createdAt)}</span>
        </div>
        <div className="sm:text-right">
          <span className="text-[#765C48]">Tracking Access Code: </span>
          <span className="font-mono font-semibold text-[#243D30]">{order.accessCode}</span>
        </div>
        <div>
          <span className="text-[#765C48]">Service Type: </span>
          <span className="font-medium text-[#243D30]">
            {order.orderType === 'dine_in'
              ? `Dine-In · Table ${order.tableNumber ?? '-'}`
              : `Takeaway · ${order.customerName ?? 'Guest'}${
                  order.contactNumber ? ` (${order.contactNumber})` : ''
                }`}
          </span>
        </div>
        <div className="sm:text-right">
          <span className="text-[#765C48]">Payment Method: </span>
          <span className="font-medium text-[#243D30]">
            {order.paymentMethod === 'pay_on_table' ? 'Pay at Table' : 'Pay at Counter'}
          </span>
        </div>
      </div>

      {/* Line Items Table */}
      <div className="px-6 py-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#243D30]/12 text-xs text-[#765C48] text-left">
              <th className="py-2 font-medium">Item</th>
              <th className="py-2 font-medium text-right">Qty</th>
              <th className="py-2 font-medium text-right">Unit</th>
              <th className="py-2 font-medium text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#243D30]/8">
            {order.items.map((line) => (
              <tr key={line.itemId}>
                <td className="py-2.5 pr-3 font-medium text-[#243D30]">
                  {line.name}{' '}
                  <span className="text-xs font-normal text-[#765C48]">
                    ({line.isVeg ? 'Veg' : 'Non-Veg'})
                  </span>
                </td>
                <td className="py-2.5 text-right tabular-nums font-mono">{line.quantity}</td>
                <td className="py-2.5 text-right tabular-nums font-mono">
                  {formatInr(line.unitPriceInr)}
                </td>
                <td className="py-2.5 text-right tabular-nums font-mono font-medium">
                  {formatInr(line.lineTotalInr)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {order.specialInstructions && (
          <div className="mt-3 p-3 rounded-lg bg-[#E9DFC9]/50 text-xs text-[#765C48]">
            <span className="font-semibold text-[#243D30]">Kitchen Note: </span>
            {order.specialInstructions}
          </div>
        )}

        {/* Totals */}
        <div className="mt-4 pt-4 border-t border-dashed border-[#243D30]/20 space-y-1.5 text-sm">
          <div className="flex justify-between text-[#765C48]">
            <span>Subtotal</span>
            <span className="tabular-nums font-mono text-[#243D30]">
              {formatInr(order.subtotalInr)}
            </span>
          </div>
          <div className="flex justify-between text-[#765C48]">
            <span>
              {order.taxLabel} ({order.taxRatePercent}%)
            </span>
            <span className="tabular-nums font-mono text-[#243D30]">
              {formatInr(order.taxAmountInr)}
            </span>
          </div>
          {order.additionalChargeInr > 0 && (
            <div className="flex justify-between text-[#765C48]">
              <span>Additional Charges</span>
              <span className="tabular-nums font-mono text-[#243D30]">
                {formatInr(order.additionalChargeInr)}
              </span>
            </div>
          )}
          {order.discountInr > 0 && (
            <div className="flex justify-between text-[#2D6A4F]">
              <span>Discount</span>
              <span className="tabular-nums font-mono">- {formatInr(order.discountInr)}</span>
            </div>
          )}
          <div className="pt-2.5 border-t border-[#243D30]/15 flex justify-between items-baseline text-base font-semibold text-[#243D30]">
            <span>Final Payable Amount</span>
            <span className="text-xl tabular-nums font-mono">{formatInr(order.totalInr)}</span>
          </div>
        </div>

        {/* Payment Status Box */}
        <div className="mt-4 pt-4 border-t border-[#243D30]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#765C48]">
            Order submission reserves kitchen preparation; payment is settled separately.
          </div>
          <span
            className={`px-3 py-1 rounded-md border text-xs font-semibold ${paymentStatusClass}`}
          >
            {paymentStatusLabel}
          </span>
        </div>

        {showActions && (
          <div className="mt-5 pt-4 border-t border-[#243D30]/10 flex flex-wrap gap-3 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 min-w-[140px] py-2.5 px-4 rounded-lg border border-[#243D30]/20 text-[#243D30] text-sm font-medium hover:bg-[#E9DFC9]/60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Print Receipt</span>
            </button>
            <button
              type="button"
              onClick={() => downloadOrderPdf(order)}
              className="flex-1 min-w-[140px] py-2.5 px-4 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-medium hover:bg-[#182A21] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download PDF</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
