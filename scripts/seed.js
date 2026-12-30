import fs from 'node:fs';
import { DEFAULTS, parseScale, parseTemplate } from '../src/lib/core.js';

function loadEnv() {
	if (!fs.existsSync('.env')) return {};
	return Object.fromEntries(
		fs
			.readFileSync('.env', 'utf8')
			.split(/\r?\n/)
			.filter((l) => l.trim() && !l.trim().startsWith('#'))
			.map((l) => {
				const idx = l.indexOf('=');
				return [l.slice(0, idx).trim(), l.slice(idx + 1).trim()];
			})
	);
}

const env = { ...loadEnv(), ...process.env };
const url = env.TURSO_DATABASE_URL || 'file:local.db';
const authToken = env.TURSO_AUTH_TOKEN || undefined;

const { createClient } = url.startsWith('file:')
	? await import('@libsql/client')
	: await import('@libsql/client/web');

const client = createClient({ url, authToken });

await client.batch(
	[
		'CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL)',
		'CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, sport TEXT NOT NULL, data TEXT NOT NULL)',
		"CREATE TABLE IF NOT EXISTS tests (id TEXT PRIMARY KEY, player_id TEXT NOT NULL, sport TEXT NOT NULL, date TEXT NOT NULL, coach TEXT NOT NULL, note TEXT NOT NULL, focus TEXT NOT NULL, scores TEXT NOT NULL, attendance TEXT NOT NULL DEFAULT '{}')",
		'CREATE INDEX IF NOT EXISTS tests_player ON tests (player_id, sport, date)'
	],
	'write'
);

const settingsRes = await client.execute('SELECT json FROM settings WHERE id = 1');
const settings = { ...DEFAULTS, ...(settingsRes.rows[0] ? JSON.parse(String(settingsRes.rows[0].json)) : {}) };
const sport = settings.sports['Sepak Bola'] ? 'Sepak Bola' : Object.keys(settings.sports)[0];
const categories = parseTemplate(settings.sports[sport]);
const scale = parseScale(settings.scale);
const maxScore = scale[0]?.value ?? 4;
const minScore = scale.at(-1)?.value ?? 1;
const coachName = settings.coach || 'Coach';

const clampScore = (val) => Math.max(minScore, Math.min(maxScore, Math.round(val)));

function buildScores(targetMap, includeOptional = false) {
	const scores = {};
	for (const category of categories) {
		if (category.optional && !includeOptional) continue;
		for (const item of category.items) {
			if (item.unit) continue;
			const raw = targetMap[item.name] ?? targetMap.__default ?? 3;
			scores[item.key] = {
				category: category.name,
				name: item.name,
				unit: item.unit,
				low: item.low,
				x: clampScore(raw),
				max: maxScore
			};
		}
	}
	return scores;
}

const seedPlayers = [
	{
		id: 'seed-player-bima',
		name: 'Bima Pratama',
		sport,
		data: {
			'Nama Panggilan': 'Bima',
			'Tempat/Tgl. Lahir': 'Depok, 14 Mei 2014',
			'Kelompok Umur': 'U12',
			Posisi: 'Striker',
			'TB (cm)': '149',
			'BB (kg)': '41',
			'Kaki Dominan': 'Kanan',
			'Nomor Punggung': '9'
		},
		tests: [
			{
				id: 'seed-test-bima-1',
				date: '2026-09-26',
				attendance: { from: '2026-09-01', to: '2026-09-26', present: 3, sick: 1, permit: 0, absent: 0 },
				note: 'Semangat latihan sangat baik, mulai berani melakukan duel satu lawan satu.',
				focus: 'Tingkatkan kontrol bola pertama dan ketenangan saat menembak.',
				scores: buildScores({
					__default: 2,
					'Antusiasme dan tekad': 3,
					Kecepatan: 3,
					Disiplin: 3,
					'Menembak bola ke target/gawang': 2,
					'Mengumpan bola': 2
				})
			},
			{
				id: 'seed-test-bima-2',
				date: '2026-10-25',
				attendance: { from: '2026-10-01', to: '2026-10-25', present: 4, sick: 0, permit: 0, absent: 0 },
				note: 'Kehadiran penuh bulan ini. Kecepatan dan ketekunan sangat membantu tim.',
				focus: 'Perbaiki keputusan umpan saat berada di dekat kotak penalti.',
				scores: buildScores({
					__default: 2,
					'Menggiring bola': 3,
					Kecepatan: 3,
					Kelincahan: 3,
					'Antusiasme dan tekad': 4,
					Disiplin: 3,
					Adaptasi: 3,
					Kerjasama: 3,
					'Bermain 1v1': 3
				})
			},
			{
				id: 'seed-test-bima-3',
				date: '2026-11-29',
				attendance: { from: '2026-11-01', to: '2026-11-29', present: 4, sick: 0, permit: 0, absent: 0 },
				note: 'Progres sangat terasa pada penyelesaian akhir dan pergerakan tanpa bola.',
				focus: 'Jaga konsistensi komunikasi dan transisi bertahan.',
				scores: buildScores({
					__default: 3,
					'Menembak bola ke target/gawang': 3,
					'Mengumpan bola': 3,
					'Menerima bola': 3,
					'Menggiring bola': 3,
					Kecepatan: 4,
					Kelincahan: 3,
					'Antusiasme dan tekad': 4,
					Disiplin: 4,
					'Daya tahan': 3,
					Kreatif: 2,
					Bertahan: 2
				})
			},
			{
				id: 'seed-test-bima-4',
				date: '2026-12-27',
				attendance: { from: '2026-12-01', to: '2026-12-27', present: 4, sick: 0, permit: 0, absent: 0 },
				note: 'Perkembangan luar biasa sepanjang kuartal ini. Pertahankan sikap rendah hati dan kerja keras.',
				focus: 'Kembangkan visi bermain dan akurasi tendangan kaki kiri.',
				scores: buildScores({
					__default: 3,
					'Menggiring bola': 4,
					'Mengumpan bola': 4,
					'Menerima bola': 4,
					'Menembak bola ke target/gawang': 4,
					Kecepatan: 4,
					Kelincahan: 4,
					'Antusiasme dan tekad': 4,
					Disiplin: 4,
					'Percaya diri': 4,
					Menyerang: 4,
					'Bermain 1v1': 4,
					Kreatif: 3,
					Bertahan: 3
				})
			}
		]
	},
	{
		id: 'seed-player-raka',
		name: 'Raka Hidayat',
		sport,
		data: {
			'Nama Panggilan': 'Raka',
			'Tempat/Tgl. Lahir': 'Bogor, 03 Feb 2014',
			'Kelompok Umur': 'U12',
			Posisi: 'Gelandang',
			'TB (cm)': '146',
			'BB (kg)': '38',
			'Kaki Dominan': 'Kanan',
			'Nomor Punggung': '8'
		},
		tests: [
			{
				id: 'seed-test-raka-1',
				date: '2026-10-25',
				attendance: { from: '2026-10-01', to: '2026-10-25', present: 4, sick: 0, permit: 0, absent: 0 },
				note: 'Sangat rapi dalam distribusi bola di lini tengah.',
				focus: 'Tingkatkan keberanian menembak dari luar kotak.',
				scores: buildScores({
					__default: 3,
					'Mengumpan bola': 4,
					Kerjasama: 4,
					'Menembak bola ke target/gawang': 2,
					Kekuatan: 2
				})
			},
			{
				id: 'seed-test-raka-2',
				date: '2026-11-29',
				attendance: { from: '2026-11-01', to: '2026-11-29', present: 3, sick: 0, permit: 1, absent: 0 },
				note: 'Performa stabil sebagai pengatur tempo permainan.',
				focus: 'Perkuat daya tahan dan duel fisik.',
				scores: buildScores({
					__default: 3,
					'Mengumpan bola': 4,
					'Pengertian & wawasan bermain': 4,
					Kerjasama: 3,
					Kekuatan: 2
				})
			},
			{
				id: 'seed-test-raka-3',
				date: '2026-12-27',
				attendance: { from: '2026-12-01', to: '2026-12-27', present: 3, sick: 0, permit: 1, absent: 0 },
				note: 'Konsisten dan bisa diandalkan. Umpan terobosan meningkat, namun fisik perlu sedikit ditingkatkan.',
				focus: 'Latihan kekuatan inti dan keberanian berinisiatif menyerang.',
				scores: buildScores({
					__default: 3,
					'Mengumpan bola': 4,
					'Pengertian & wawasan bermain': 4,
					'Menerima bola': 4,
					'Daya tahan': 2,
					Kekuatan: 2,
					Kerjasama: 3
				})
			}
		]
	},
	{
		id: 'seed-player-fajar',
		name: 'Fajar Nugroho',
		sport,
		data: {
			'Nama Panggilan': 'Fajar',
			'Tempat/Tgl. Lahir': 'Jakarta, 21 Agt 2012',
			'Kelompok Umur': 'U14',
			Posisi: 'Bek Tengah',
			'TB (cm)': '162',
			'BB (kg)': '52',
			'Kaki Dominan': 'Kanan',
			'Nomor Punggung': '4'
		},
		tests: [
			{
				id: 'seed-test-fajar-1',
				date: '2026-10-25',
				attendance: { from: '2026-10-01', to: '2026-10-25', present: 4, sick: 0, permit: 0, absent: 0 },
				note: 'Sangat kokoh di lini belakang dan disiplin menjaga posisi.',
				focus: 'Pertahankan kebugaran dan komunikasi dengan kiper.',
				scores: buildScores({
					__default: 3,
					Bertahan: 4,
					Kekuatan: 4,
					'Daya tahan': 4,
					Disiplin: 4,
					Konsentrasi: 4,
					Komunikasi: 4,
					Keseimbangan: 4,
					'Mengumpan bola': 3
				})
			},
			{
				id: 'seed-test-fajar-2',
				date: '2026-11-29',
				attendance: { from: '2026-11-01', to: '2026-11-29', present: 3, sick: 1, permit: 0, absent: 0 },
				note: 'Sempat absen karena sakit, stamina dan fokus sedikit menurun.',
				focus: 'Pulihkan kebugaran secara bertahap dan jaga fokus.',
				scores: buildScores({
					__default: 3,
					Bertahan: 3,
					Kekuatan: 3,
					'Daya tahan': 2,
					Disiplin: 3,
					Konsentrasi: 2,
					Kecepatan: 2
				})
			},
			{
				id: 'seed-test-fajar-3',
				date: '2026-12-27',
				attendance: { from: '2026-12-01', to: '2026-12-27', present: 2, sick: 1, permit: 0, absent: 1 },
				note: 'Kehadiran menurun bulan ini sehingga ritme bermain ikut terpengaruh. Ayo kembali rutin latihan.',
				focus: 'Disiplin kehadiran latihan, pemulihan stamina, dan konsentrasi bertahan.',
				scores: buildScores({
					__default: 2,
					Bertahan: 3,
					Kekuatan: 3,
					'Daya tahan': 2,
					Disiplin: 2,
					Konsentrasi: 2,
					Komunikasi: 2,
					'Transisi (+/-)': 2,
					'Antusiasme dan tekad': 2,
					Keseimbangan: 3
				})
			}
		]
	},
	{
		id: 'seed-player-dafa',
		name: 'Dafa Alfarizi',
		sport,
		data: {
			'Nama Panggilan': 'Dafa',
			'Tempat/Tgl. Lahir': 'Depok, 09 Jan 2014',
			'Kelompok Umur': 'U12',
			Posisi: 'Kiper',
			'TB (cm)': '151',
			'BB (kg)': '43',
			'Kaki Dominan': 'Kanan',
			'Nomor Punggung': '1'
		},
		tests: [
			{
				id: 'seed-test-dafa-1',
				date: '2026-10-25',
				attendance: { from: '2026-10-01', to: '2026-10-25', present: 4, sick: 0, permit: 0, absent: 0 },
				note: 'Refleks bagus dan berani keluar mengamankan bola.',
				focus: 'Latih langkah kaki dan distribusi bola ke samping.',
				scores: buildScores(
					{
						__default: 2,
						'Teknik menangkap bola': 3,
						'Posisi siap': 3,
						'Percaya diri': 3,
						Disiplin: 3,
						'Langkah kaki': 2,
						'Distribusi bola': 2,
						'Peran sebagai sweeper': 2
					},
					true
				)
			},
			{
				id: 'seed-test-dafa-2',
				date: '2026-11-29',
				attendance: { from: '2026-11-01', to: '2026-11-29', present: 3, sick: 1, permit: 0, absent: 0 },
				note: 'Teknik tangkapan semakin bersih dan suara arahan ke bek makin terdengar.',
				focus: 'Pertajam distribusi bola cepat setelah menangkap.',
				scores: buildScores(
					{
						__default: 3,
						'Teknik menangkap bola': 4,
						'Posisi siap': 3,
						Komunikasi: 3,
						'Langkah kaki': 3,
						'Distribusi bola': 2,
						'Peran sebagai sweeper': 2
					},
					true
				)
			},
			{
				id: 'seed-test-dafa-3',
				date: '2026-12-27',
				attendance: { from: '2026-12-01', to: '2026-12-27', present: 3, sick: 1, permit: 0, absent: 0 },
				note: 'Peningkatan bagus di peran kiper, terutama tangkapan, komunikasi, dan distribusi.',
				focus: 'Kembangkan kemampuan antisipasi bola terobosan (sweeper).',
				scores: buildScores(
					{
						__default: 3,
						'Teknik menangkap bola': 4,
						'Posisi siap': 4,
						'Langkah kaki': 4,
						'Distribusi bola': 3,
						Komunikasi: 4,
						'Percaya diri': 4,
						Konsentrasi: 4,
						'Peran sebagai sweeper': 3
					},
					true
				)
			}
		]
	},
	{
		id: 'seed-player-kevin',
		name: 'Kevin Wijaya',
		sport,
		data: {
			'Nama Panggilan': 'Kevin',
			'Tempat/Tgl. Lahir': 'Bekasi, 18 Nov 2012',
			'Kelompok Umur': 'U14',
			Posisi: 'Sayap Kanan',
			'TB (cm)': '158',
			'BB (kg)': '47',
			'Kaki Dominan': 'Kiri',
			'Nomor Punggung': '7'
		},
		tests: [
			{
				id: 'seed-test-kevin-1',
				date: '2026-12-27',
				attendance: { from: '2026-12-01', to: '2026-12-27', present: 4, sick: 0, permit: 0, absent: 0 },
				note: 'Penilaian pertama yang positif. Cepat beradaptasi dengan rekan tim baru.',
				focus: 'Tingkatkan akurasi umpan silang dan disiplin saat transisi bertahan.',
				scores: buildScores({
					__default: 3,
					Kecepatan: 4,
					Kelincahan: 4,
					'Menggiring bola': 4,
					Adaptasi: 4,
					Bertahan: 2,
					'Transisi (+/-)': 2,
					Kekuatan: 2
				})
			}
		]
	},
	{
		id: 'seed-player-arif',
		name: 'Arif Ramadhan',
		sport,
		data: {
			'Nama Panggilan': 'Arif',
			'Tempat/Tgl. Lahir': 'Depok, 27 Apr 2012',
			'Kelompok Umur': 'U14',
			Posisi: 'Gelandang Bertahan',
			'TB (cm)': '160',
			'BB (kg)': '50',
			'Kaki Dominan': 'Kanan',
			'Nomor Punggung': '6'
		},
		tests: [
			{
				id: 'seed-test-arif-1',
				date: '2026-09-26',
				attendance: { from: '2026-09-01', to: '2026-09-26', present: 4, sick: 0, permit: 0, absent: 0 },
				note: 'Awal musim yang solid dalam memutus serangan lawan.',
				focus: 'Tingkatkan ketenangan saat membangun serangan dari belakang.',
				scores: buildScores({
					__default: 3,
					Bertahan: 3,
					'Transisi (+/-)': 3,
					Disiplin: 3,
					Kreatif: 2,
					'Menembak bola ke target/gawang': 2
				})
			},
			{
				id: 'seed-test-arif-2',
				date: '2026-10-25',
				attendance: { from: '2026-10-01', to: '2026-10-25', present: 2, sick: 1, permit: 1, absent: 0 },
				note: 'Sempat turun performa karena jadwal ujian dan sempat sakit.',
				focus: 'Jaga kebugaran ringan di rumah dan kembalikan ritme umpan.',
				scores: buildScores({
					__default: 2,
					Bertahan: 3,
					Disiplin: 3,
					Kerjasama: 3,
					'Daya tahan': 2
				})
			},
			{
				id: 'seed-test-arif-3',
				date: '2026-11-29',
				attendance: { from: '2026-11-01', to: '2026-11-29', present: 3, sick: 0, permit: 1, absent: 0 },
				note: 'Bangkit dengan baik, pengambilan keputusan jauh lebih rapi.',
				focus: 'Tingkatkan komunikasi untuk mengatur jarak lini tengah.',
				scores: buildScores({
					__default: 3,
					Bertahan: 3,
					'Mengumpan bola': 3,
					'Daya tahan': 3,
					'Transisi (+/-)': 3,
					Kreatif: 2,
					Kecepatan: 2
				})
			},
			{
				id: 'seed-test-arif-4',
				date: '2026-12-27',
				attendance: { from: '2026-12-01', to: '2026-12-27', present: 3, sick: 0, permit: 1, absent: 0 },
				note: 'Kebangkitan yang sangat bagus. Menjadi jangkar lini tengah yang tenang dan disiplin.',
				focus: 'Latih umpan jarak jauh untuk mempercepat pergantian sisi permainan.',
				scores: buildScores({
					__default: 3,
					Bertahan: 4,
					'Transisi (+/-)': 4,
					'Mengumpan bola': 4,
					Disiplin: 4,
					Konsentrasi: 4,
					Kerjasama: 4,
					Komunikasi: 4,
					'Daya tahan': 4,
					Kekuatan: 4
				})
			}
		]
	},
	{
		id: 'seed-player-zaki',
		name: 'Zaki Maulana',
		sport,
		data: {
			'Nama Panggilan': 'Zaki',
			'Tempat/Tgl. Lahir': 'Depok, 12 Jul 2016',
			'Kelompok Umur': 'U10',
			Posisi: 'Striker',
			'TB (cm)': '135',
			'BB (kg)': '31',
			'Kaki Dominan': 'Kanan',
			'Nomor Punggung': '11'
		},
		tests: []
	}
];

const PLAYER_SQL =
	'INSERT INTO players (id, name, sport, data) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, sport = excluded.sport, data = excluded.data';
const TEST_SQL =
	'INSERT INTO tests (id, player_id, sport, date, coach, note, focus, scores, attendance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET date = excluded.date, coach = excluded.coach, note = excluded.note, focus = excluded.focus, scores = excluded.scores, attendance = excluded.attendance';

const statements = [];
let testCount = 0;

for (const p of seedPlayers) {
	statements.push({
		sql: PLAYER_SQL,
		args: [p.id, p.name, p.sport, JSON.stringify(p.data)]
	});
	for (const t of p.tests) {
		statements.push({
			sql: TEST_SQL,
			args: [
				t.id,
				p.id,
				p.sport,
				t.date,
				coachName,
				t.note,
				t.focus,
				JSON.stringify(t.scores),
				JSON.stringify(t.attendance)
			]
		});
		testCount++;
	}
}

await client.batch(statements, 'write');
console.log('SEED_PLAYERS_OK', { players: seedPlayers.length, tests: testCount, coach: coachName });
