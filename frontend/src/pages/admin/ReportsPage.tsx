import { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { api, downloadAuthenticatedFile } from '../../lib/api';
import { formatCurrency, formatQuantity } from '../../lib/format';
import type { FullReport } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';

export function ReportsPage({ currencySymbol = '₹' }: { currencySymbol?: string }) {
  const { showToast } = useToast();
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState<FullReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'daily' | 'weekly' | 'monthly' | 'best' | 'inventory'>('daily');

  async function loadReport() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ from: fromDate, to: toDate });
      const res = await api.get<{ report: FullReport }>(`/api/reports?${params.toString()}`);
      setReport(res.report);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load reports.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReport();
  }, []);

  async function handleExport(kind: 'excel' | 'pdf') {
    try {
      const params = new URLSearchParams({ from: fromDate, to: toDate });
      const ext = kind === 'excel' ? 'xlsx' : 'pdf';
      await downloadAuthenticatedFile(
        `/api/reports/export/${kind}?${params.toString()}`,
        `grocery-report-${fromDate}-to-${toDate}.${ext}`,
      );
      showToast(`Exported ${ext.toUpperCase()} report.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      {/* Filter & Export Bar */}
      <div className="rounded-3xl bg-white border border-emerald-100 p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">From</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">To</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            />
          </div>
          <button
            type="button"
            onClick={loadReport}
            className="rounded-full bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2.5 text-xs font-bold cursor-pointer"
          >
            Apply Range
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleExport('excel')}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 hover:bg-emerald-200 text-emerald-950 px-4 py-2.5 text-xs font-bold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700 text-emerald-900 hover:bg-emerald-50 px-4 py-2.5 text-xs font-bold cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            Export PDF
          </button>
        </div>
      </div>

      {loading || !report ? (
        <div className="rounded-3xl bg-white border border-emerald-100 p-10 text-center text-xs text-slate-500">
          Generating reports...
        </div>
      ) : (
        <>
          {/* Profit & Sales KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-3xl bg-white border border-emerald-100 p-5">
              <div className="text-xs font-bold text-slate-500 uppercase">Revenue</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">
                {formatCurrency(report.summary.totalRevenue, currencySymbol)}
              </div>
              <p className="text-xs text-slate-500 mt-1">{report.summary.totalOrders} orders</p>
            </div>
            <div className="rounded-3xl bg-white border border-emerald-100 p-5">
              <div className="text-xs font-bold text-slate-500 uppercase">Cost (COGS)</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">
                {formatCurrency(report.summary.totalCost, currencySymbol)}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Discounts: {formatCurrency(report.summary.totalDiscount, currencySymbol)}
              </p>
            </div>
            <div className="rounded-3xl bg-emerald-700 text-white p-5">
              <div className="text-xs font-bold text-emerald-100 uppercase">Gross Profit</div>
              <div className="text-2xl font-extrabold mt-1">
                {formatCurrency(report.summary.totalProfit, currencySymbol)}
              </div>
              <p className="text-xs text-emerald-100 mt-1">
                Margin: {report.summary.profitMarginPercent}%
              </p>
            </div>
            <div className="rounded-3xl bg-white border border-emerald-100 p-5">
              <div className="text-xs font-bold text-slate-500 uppercase">Inventory Items</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">
                {report.inventoryReport.length}
              </div>
              <p className="text-xs text-slate-500 mt-1">Active catalog SKUs</p>
            </div>
          </div>

          {/* Report Tabs */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['daily', 'Daily Sales'],
                ['weekly', 'Weekly Sales'],
                ['monthly', 'Monthly Sales'],
                ['best', 'Best-Selling Products'],
                ['inventory', 'Inventory Valuation'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-full px-4 py-2 text-xs font-bold cursor-pointer ${
                  tab === key
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white border border-emerald-100 text-slate-700 hover:bg-emerald-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="rounded-3xl bg-white border border-emerald-100 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              {(tab === 'daily' || tab === 'weekly' || tab === 'monthly') && (
                <table className="w-full text-left text-sm">
                  <thead className="bg-emerald-50/60 text-xs font-bold text-emerald-950 uppercase">
                    <tr>
                      <th className="px-5 py-3.5">Period</th>
                      <th className="px-5 py-3.5 text-right">Orders</th>
                      <th className="px-5 py-3.5 text-right">Revenue</th>
                      <th className="px-5 py-3.5 text-right">Cost</th>
                      <th className="px-5 py-3.5 text-right">Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(tab === 'daily'
                      ? report.dailySales
                      : tab === 'weekly'
                        ? report.weeklySales
                        : report.monthlySales
                    ).map((row) => (
                      <tr key={row.period} className="hover:bg-emerald-50/25">
                        <td className="px-5 py-3 font-bold text-slate-900">{row.period}</td>
                        <td className="px-5 py-3 text-right">{row.orders}</td>
                        <td className="px-5 py-3 text-right font-semibold">
                          {formatCurrency(row.revenue, currencySymbol)}
                        </td>
                        <td className="px-5 py-3 text-right text-slate-600">
                          {formatCurrency(row.cost, currencySymbol)}
                        </td>
                        <td className="px-5 py-3 text-right font-bold text-emerald-800">
                          {formatCurrency(row.profit, currencySymbol)}
                        </td>
                      </tr>
                    ))}
                    {(tab === 'daily'
                      ? report.dailySales
                      : tab === 'weekly'
                        ? report.weeklySales
                        : report.monthlySales
                    ).length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center text-xs text-slate-500">
                          No confirmed sales in the selected date range.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}

              {tab === 'best' && (
                <table className="w-full text-left text-sm">
                  <thead className="bg-emerald-50/60 text-xs font-bold text-emerald-950 uppercase">
                    <tr>
                      <th className="px-5 py-3.5">Product</th>
                      <th className="px-5 py-3.5 text-right">Qty Sold</th>
                      <th className="px-5 py-3.5 text-right">Revenue</th>
                      <th className="px-5 py-3.5 text-right">Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.bestSellingProducts.map((p, idx) => (
                      <tr key={idx} className="hover:bg-emerald-50/25">
                        <td className="px-5 py-3 font-bold text-slate-900">{p.productName}</td>
                        <td className="px-5 py-3 text-right">
                          {formatQuantity(p.quantitySold)} {p.unit}
                        </td>
                        <td className="px-5 py-3 text-right font-semibold">
                          {formatCurrency(p.revenue, currencySymbol)}
                        </td>
                        <td className="px-5 py-3 text-right font-bold text-emerald-800">
                          {formatCurrency(p.profit, currencySymbol)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'inventory' && (
                <table className="w-full text-left text-sm">
                  <thead className="bg-emerald-50/60 text-xs font-bold text-emerald-950 uppercase">
                    <tr>
                      <th className="px-5 py-3.5">Product</th>
                      <th className="px-5 py-3.5">Category</th>
                      <th className="px-5 py-3.5 text-right">Qty</th>
                      <th className="px-5 py-3.5 text-right">Cost Value</th>
                      <th className="px-5 py-3.5 text-right">Retail Value</th>
                      <th className="px-5 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.inventoryReport.map((inv) => (
                      <tr key={inv.id} className="hover:bg-emerald-50/25">
                        <td className="px-5 py-3 font-bold text-slate-900">{inv.name}</td>
                        <td className="px-5 py-3 text-xs text-slate-600">{inv.category}</td>
                        <td className="px-5 py-3 text-right">
                          {formatQuantity(inv.availableQuantity)} {inv.unit}
                        </td>
                        <td className="px-5 py-3 text-right">
                          {formatCurrency(inv.stockCostValue, currencySymbol)}
                        </td>
                        <td className="px-5 py-3 text-right font-semibold text-emerald-900">
                          {formatCurrency(inv.stockRetailValue, currencySymbol)}
                        </td>
                        <td className="px-5 py-3">
                          <Badge
                            tone={
                              inv.status === 'OUT_OF_STOCK'
                                ? 'red'
                                : inv.status === 'LOW_STOCK'
                                  ? 'amber'
                                  : 'green'
                            }
                          >
                            {inv.status.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
