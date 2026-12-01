import ExcelJS from 'exceljs';
export async function xlsx(rows: Record<string, unknown>[], colunas: string[] = Object.keys(rows[0] ?? {})) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'PetShop ArtiSys';
  const sheet = wb.addWorksheet('Dados');
  sheet.addRow(colunas);
  for (const r of rows)
    sheet.addRow(
      colunas.map((k) =>
        typeof r[k] === 'number' && Number.isFinite(r[k]) ? (r[k] as number) : String(r[k] ?? '')
      )
    );
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.columns.forEach((c) => {
    c.width = 24;
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
export const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
