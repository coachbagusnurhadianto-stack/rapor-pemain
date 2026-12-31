export const FOOTBALL = `# Kemampuan Teknik
Menggiring bola
Mengumpan bola
Menerima bola
Menembak bola ke target/gawang
# Kemampuan Fisik
Kekuatan
Daya tahan
Kecepatan
Kelincahan
Keseimbangan
# Kemampuan Taktik
Pengertian & wawasan bermain
Bertahan
Menyerang
Transisi (+/-)
Bermain 1v1
# Mental & Sosial Personal
Antusiasme dan tekad
Adaptasi
Disiplin
Konsentrasi
Kreatif
Kerjasama
Komunikasi
Percaya diri
# Penjaga Gawang (opsional)
Teknik menangkap bola
Langkah kaki
Posisi siap
Distribusi bola
Peran sebagai sweeper`;

export const DEFAULTS = {
	web: 'Rapor Pemain',
	club: 'SSB Putra Mandiri',
	address: 'Cimanggis - Bojong Gede',
	coach: '',
	phone: '',
	email: '',
	contacts: [],
	tagline: 'PROFESSIONAL FOOTBALL COACHING & TECHNICAL DEVELOPMENT',
	limitMeetings: true,
	meetingsPerMonth: 4,
	color: '#17356b',
	accent: '#c4202e',
	autoText: true,
	onBrand: '#ffffff',
	onClub: '#ffffff',
	textColor: '#101828',
	mutedColor: '#475569',
	logo: '',
	scale: '4=Baik Sekali\n3=Baik\n2=Rata-rata\n1=Kurang',
	fields: 'Nama Panggilan\nTempat/Tgl. Lahir\nKelompok Umur\nPosisi\nTB (cm)\nBB (kg)\nKaki Dominan\nNomor Punggung',
	sports: { 'Sepak Bola': FOOTBALL }
};

export const isHex = (value) => /^#[0-9a-f]{6}$/i.test(String(value ?? '').trim());

const hexToRgb = (hex) => {
	const clean = isHex(hex) ? hex.trim() : '#17356b';
	return [
		parseInt(clean.slice(1, 3), 16),
		parseInt(clean.slice(3, 5), 16),
		parseInt(clean.slice(5, 7), 16)
	];
};

const toLinear = (channel) => {
	const c = channel / 255;
	return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Luminans relatif WCAG 2.1 (0 = hitam, 1 = putih) */
export function luminance(hex) {
	const [r, g, b] = hexToRgb(hex);
	return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** Rasio kontras WCAG antara dua warna hex */
export function contrastRatio(hexA, hexB) {
	const l1 = luminance(hexA);
	const l2 = luminance(hexB);
	return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** Pilih teks terang atau gelap dengan kontras tertinggi */
export function contrastText(bgHex, light = '#ffffff', dark = '#101828') {
	return contrastRatio(bgHex, light) >= contrastRatio(bgHex, dark) ? light : dark;
}

export function alphaColor(hex, alpha) {
	const [r, g, b] = hexToRgb(hex);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Hitung warna teks efektif berdasarkan pengaturan otomatis atau manual */
export function resolveTextTheme(settings) {
	const brand = isHex(settings?.color) ? settings.color : DEFAULTS.color;
	const club = isHex(settings?.accent) ? settings.accent : DEFAULTS.accent;
	const auto = settings?.autoText !== false;
	const onBrand = auto || !isHex(settings?.onBrand) ? contrastText(brand) : settings.onBrand;
	const onClub = auto || !isHex(settings?.onClub) ? contrastText(club) : settings.onClub;
	const ink = isHex(settings?.textColor) ? settings.textColor : DEFAULTS.textColor;
	const muted = isHex(settings?.mutedColor) ? settings.mutedColor : DEFAULTS.mutedColor;
	return {
		brand,
		club,
		onBrand,
		onBrandMuted: alphaColor(onBrand, 0.78),
		onBrandLine: alphaColor(onBrand, 0.24),
		onClub,
		ink,
		muted,
		brandContrast: contrastRatio(brand, onBrand),
		clubContrast: contrastRatio(club, onClub),
		inkContrast: contrastRatio('#ffffff', ink),
		mutedContrast: contrastRatio('#ffffff', muted)
	};
}

export const lines = (text) =>
	String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

/** Skala, urut dari nilai tertinggi */
export const parseScale = (text) =>
	lines(text)
		.map((l) => {
			const [value, ...label] = l.split('=');
			return { value: Number(value), label: label.join('=').trim() };
		})
		.filter((s) => Number.isFinite(s.value))
		.sort((a, b) => b.value - a.value);

/** "# Kategori (opsional)" lalu "Aspek" atau "Aspek | satuan | rendah" */
export function parseTemplate(text) {
	const categories = [];
	for (const line of lines(text)) {
		if (line.startsWith('#')) {
			categories.push({
				name: line.slice(1).replace(/\(opsional\)/i, '').trim(),
				optional: /\(opsional\)/i.test(line),
				items: []
			});
			continue;
		}
		if (!categories.length) categories.push({ name: 'Penilaian', optional: false, items: [] });
		const category = categories.at(-1);
		const [name, unit = '', direction = ''] = line.split('|').map((p) => p.trim());
		category.items.push({ key: `${category.name}/${name}`, name, unit, low: /rendah/i.test(direction) });
	}
	return categories;
}

export function compare(now, before) {
	if (!before) return null;
	if (now.unit !== before.unit) return { text: 'Satuan berubah', tone: 'same' };
	if (!now.unit && now.max !== before.max) return { text: 'Skala berubah', tone: 'same' };
	if (now.x === before.x) return { text: 'Stabil', tone: 'same' };
	const better = now.low ? now.x < before.x : now.x > before.x;
	return better ? { text: 'Meningkat', tone: 'up' } : { text: 'Menurun', tone: 'down' };
}

export const bmi = (data) => {
	const height = parseFloat(data['TB (cm)']);
	const weight = parseFloat(data['BB (kg)']);
	return height && weight ? (weight / (height / 100) ** 2).toFixed(1) : '';
};

export const initials = (name) =>
	name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

/** Rata-rata aspek berskala (0..1), null kalau tidak ada */
export function ratio(scores) {
	const list = scores.filter((s) => s && !s.unit);
	return list.length ? list.reduce((sum, s) => sum + s.x / s.max, 0) / list.length : null;
}

/** Selisih rata-rata, hanya dari aspek yang bisa dibandingkan */
export function change(rows) {
	const same = rows.filter(
		({ score, before }) => !score.unit && before && !before.unit && before.max === score.max
	);
	if (!same.length) return null;
	return (ratio(same.map((r) => r.score)) - ratio(same.map((r) => r.before))) * same[0].score.max;
}

const POSITIONS = [
	['Kiper', /kiper|gawang|\bgk\b/i],
	['Belakang', /bek|back|belakang|stopper|libero/i],
	['Tengah', /gelandang|tengah|midfield|playmaker/i],
	['Depan', /striker|penyerang|depan|sayap|winger|forward/i]
];
export const GROUPS = [...POSITIONS.map(([name]) => name), 'Posisi belum diisi'];
export const groupOf = (player) =>
	player.sport !== 'Sepak Bola'
		? player.sport
		: (POSITIONS.find(([, re]) => re.test(player.data['Posisi'] ?? ''))?.[0] ?? GROUPS.at(-1));
