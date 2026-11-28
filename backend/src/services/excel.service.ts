import ExcelJS from 'exceljs';
import type { FullReportData } from './report.service.js';

export async function generateReportExcelBuffer(
  report: FullReportData,
  shopName: string,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = shopName;
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.columns = [
    { header: 'Metric', key: 'metric', width: 32 },
    { header: 'Value', key: 'value', width: 28 },
  ];
  summarySheet.addRows([
    { metric: 'Shop Name', value: shopName },
    { metric: 'Report From', value: report.range.from.slice(0, 10) },
    { metric: 'Report To', value: report.range.to.slice(0, 10) },
    { metric: 'Total Orders (Confirmed/Delivered)', value: report.summary.totalOrders },
    { metric: 'Total Revenue', value: report.summary.totalRevenue },
    { metric: 'Total Cost (COGS)', value: report.summary.totalCost },
    { metric: 'Total Discount', value: report.summary.totalDiscount },
    { metric: 'Total Gross Profit', value: report.summary.totalProfit },
    { metric: 'Profit Margin (%)', value: report.summary.profitMarginPercent },
  ]);
  summarySheet.getRow(1).font = { bold: true };

  const addSalesSheet = (
    name: string,
    rows: FullReportData['dailySales'],
  ) => {
    const sheet = workbook.addWorksheet(name);
    sheet.columns = [
      { header: 'Period', key: 'period', width: 18 },
      { header: 'Orders', key: 'orders', width: 12 },
      { header: 'Revenue', key: 'revenue', width: 16 },
      { header: 'Cost', key: 'cost', width: 16 },
      { header: 'Profit', key: 'profit', width: 16 },
    ];
    sheet.addRows(rows);
    sheet.getRow(1).font = { bold: true };
  };

  addSalesSheet('Daily Sales', report.dailySales);
  addSalesSheet('Weekly Sales', report.weeklySales);
  addSalesSheet('Monthly Sales', report.monthlySales);

  const bestSheet = workbook.addWorksheet('Best Selling Products');
  bestSheet.columns = [
    { header: 'Product Name', key: 'productName', width: 30 },
    { header: 'Unit', key: 'unit', width: 12 },
    { header: 'Quantity Sold', key: 'quantitySold', width: 16 },
    { header: 'Revenue', key: 'revenue', width: 16 },
    { header: 'Cost', key: 'cost', width: 16 },
    { header: 'Profit', key: 'profit', width: 16 },
  ];
  bestSheet.addRows(report.bestSellingProducts);
  bestSheet.getRow(1).font = { bold: true };

  const invSheet = workbook.addWorksheet('Inventory Report');
  invSheet.columns = [
    { header: 'Product Name', key: 'name', width: 28 },
    { header: 'Category', key: 'category', width: 18 },
    { header: 'Brand', key: 'brand', width: 18 },
    { header: 'Unit', key: 'unit', width: 10 },
    { header: 'Available Qty', key: 'availableQuantity', width: 15 },
    { header: 'Min Stock Alert', key: 'minStockAlert', width: 15 },
    { header: 'Purchase Price', key: 'purchasePrice', width: 15 },
    { header: 'Selling Price', key: 'sellingPrice', width: 15 },
    { header: 'Stock Cost Value', key: 'stockCostValue', width: 18 },
    { header: 'Stock Retail Value', key: 'stockRetailValue', width: 18 },
    { header: 'Status', key: 'status', width: 16 },
  ];
  invSheet.addRows(report.inventoryReport);
  invSheet.getRow(1).font = { bold: true };

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
