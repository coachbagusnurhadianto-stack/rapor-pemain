import ExcelJS from 'exceljs';

function cellToString(value) {
	if (value === null || value === undefined) return '';
	if (value instanceof Date) return value.toISOString().slice(0, 10);
	if (typeof value === 'object') {
		if (Array.isArray(value.richText)) return value.richText.map((part) => part.text ?? '').join('').trim();
		if ('result' in value) return cellToString(value.result);
		if ('text' in value) return String(value.text ?? '').trim();
	}
	return String(value).trim();
}

export async function parseXlsxRows(buffer) {
	const workbook = new ExcelJS.Workbook();
	await workbook.xlsx.load(buffer);
	const sheet = workbook.worksheets[0];
	if (!sheet) return [];

	const rows = [];
	sheet.eachRow({ includeEmpty: false }, (row) => {
		const values = [];
		for (let col = 1; col <= row.cellCount; col++) {
			values.push(cellToString(row.getCell(col).value));
		}
		if (values.some(Boolean)) rows.push(values);
	});
	return rows;
}

export async function buildPlayerTemplate(fields) {
	const workbook = new ExcelJS.Workbook();
	const sheet = workbook.addWorksheet('Daftar Pemain');
	const headers = ['Nama Lengkap', ...fields];

	const headerRow = sheet.addRow(headers);
	headerRow.font = { bold: true };

	const example = headers.map((header) => {
		if (/^nama lengkap$/i.test(header)) return 'Budi Santoso';
		if (/panggilan/i.test(header)) return 'Budi';
		if (/umur|ku/i.test(header)) return 'U12';
		if (/posisi/i.test(header)) return 'Striker';
		if (/tb/i.test(header)) return '148';
		if (/bb/i.test(header)) return '40';
		if (/kaki/i.test(header)) return 'Kanan';
		if (/punggung|nomor/i.test(header)) return '9';
		return '';
	});
	sheet.addRow(example);

	headers.forEach((header, index) => {
		sheet.getColumn(index + 1).width = Math.max(header.length + 4, 16);
	});

	return Buffer.from(await workbook.xlsx.writeBuffer());
}
