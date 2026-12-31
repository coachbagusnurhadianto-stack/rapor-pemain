<script>
	import { enhance } from '$app/forms';
	import Hero from '#lib/Hero.svelte';
	import Spinner from '#lib/Spinner.svelte';
	import { toast } from '#lib/toast.svelte.js';
	import { DEFAULTS, lines, parseScale, parseTemplate, resolveTextTheme } from '#lib/core.js';

	let { data, form } = $props();
	const s = $derived(data.settings);
	const names = $derived(Object.keys(s.sports));

	let chosen = $state('');
	let adding = $state(false);
	const sport = $derived(names.includes(chosen) ? chosen : names[0]);

	// Structured state for general settings
	let webName = $state('');
	let clubName = $state('');
	let address = $state('');
	let coachName = $state('');
	let phone = $state('');
	let email = $state('');
	let contactRows = $state([]);
	let tagline = $state(DEFAULTS.tagline);
	let limitMeetings = $state(true);
	let meetingsPerMonth = $state('4');
	let themeColor = $state(DEFAULTS.color);
	let accentColor = $state(DEFAULTS.accent);
	let autoText = $state(true);
	let onBrandColor = $state(DEFAULTS.onBrand);
	let onClubColor = $state(DEFAULTS.onClub);
	let textColor = $state(DEFAULTS.textColor);
	let mutedColor = $state(DEFAULTS.mutedColor);
	let scaleRows = $state([]);
	let fieldRows = $state([]);
	let logoError = $state('');
	let generalError = $state('');
	let savingGeneral = $state(false);

	// Account settings state
	let accountUsername = $state('');
	let currentPassword = $state('');
	let newPassword = $state('');
	let confirmPassword = $state('');
	let accountError = $state('');
	let savingAccount = $state(false);
	let loggingOut = $state(false);

	const previewTheme = $derived(
		resolveTextTheme({
			color: themeColor,
			accent: accentColor,
			autoText,
			onBrand: onBrandColor,
			onClub: onClubColor,
			textColor,
			mutedColor
		})
	);

	const formatRatio = (ratio) => `${ratio.toFixed(1)}:1`;

	// Structured state for sport template builder
	let newSportName = $state('');
	let categories = $state([]);
	let templateError = $state('');
	let savingTemplate = $state(false);
	let deletingSport = $state(false);

	// Restore state
	let restoreError = $state('');
	let restoring = $state(false);

	let nextId = 1;
	const uid = () => nextId++;

	const toScaleRows = (raw) => {
		const parsed = parseScale(raw);
		return (parsed.length ? parsed : [{ value: 4, label: 'Baik Sekali' }, { value: 1, label: 'Kurang' }]).map(
			(item) => ({ id: uid(), value: String(item.value), label: item.label })
		);
	};

	const toFieldRows = (raw) =>
		lines(raw).map((name) => ({ id: uid(), name }));

	const toCategoryRows = (raw) => {
		const parsed = parseTemplate(raw);
		if (!parsed.length) {
			return [
				{
					id: uid(),
					name: 'Kemampuan Teknik',
					optional: false,
					items: [{ id: uid(), name: '', mode: 'scale', unit: '', low: false }]
				}
			];
		}
		return parsed.map((cat) => ({
			id: uid(),
			name: cat.name,
			optional: cat.optional,
			items: cat.items.length
				? cat.items.map((item) => ({
						id: uid(),
						name: item.name,
						mode: item.unit ? 'unit' : 'scale',
						unit: item.unit,
						low: item.low
					}))
				: [{ id: uid(), name: '', mode: 'scale', unit: '', low: false }]
		}));
	};

	$effect(() => {
		webName = s.web;
		clubName = s.club;
		address = s.address;
		coachName = s.coach;
		phone = s.phone ?? '';
		email = s.email ?? '';
		if (Array.isArray(s.contacts)) {
			contactRows = s.contacts.map((c) => ({ id: uid(), label: c.label ?? '', value: c.value ?? '' }));
		} else if (s.website) {
			contactRows = [{ id: uid(), label: 'Web', value: s.website }];
		} else {
			contactRows = [];
		}
		tagline = s.tagline ?? DEFAULTS.tagline;
		limitMeetings = s.limitMeetings !== false;
		meetingsPerMonth = String(s.meetingsPerMonth ?? DEFAULTS.meetingsPerMonth);
		themeColor = s.color;
		accentColor = s.accent || DEFAULTS.accent;
		autoText = s.autoText !== false;
		onBrandColor = s.onBrand || DEFAULTS.onBrand;
		onClubColor = s.onClub || DEFAULTS.onClub;
		textColor = s.textColor || DEFAULTS.textColor;
		mutedColor = s.mutedColor || DEFAULTS.mutedColor;
		scaleRows = toScaleRows(s.scale);
		fieldRows = toFieldRows(s.fields);
	});

	$effect(() => {
		accountUsername = data.user?.username ?? '';
	});

	const applyNavyGoldPreset = () => {
		themeColor = '#0d1e38';
		accentColor = '#c9a659';
		autoText = true;
		textColor = '#0d1e38';
		mutedColor = '#475569';
	};

	const resetColors = () => {
		themeColor = DEFAULTS.color;
		accentColor = DEFAULTS.accent;
		autoText = true;
		onBrandColor = DEFAULTS.onBrand;
		onClubColor = DEFAULTS.onClub;
		textColor = DEFAULTS.textColor;
		mutedColor = DEFAULTS.mutedColor;
	};

	$effect(() => {
		if (adding) {
			newSportName = '';
			categories = toCategoryRows('');
		} else {
			categories = toCategoryRows(s.sports[sport] ?? '');
		}
		templateError = '';
	});

	const serializedScale = $derived(
		scaleRows
			.map((row) => ({ value: String(row.value).trim(), label: row.label.trim() }))
			.filter((row) => row.value !== '' && row.label !== '')
			.map((row) => `${row.value}=${row.label}`)
			.join('\n')
	);

	const serializedFields = $derived(
		fieldRows
			.map((row) => row.name.trim())
			.filter(Boolean)
			.join('\n')
	);

	const serializedTemplate = $derived(
		categories
			.map((cat) => {
				const catName = cat.name.trim();
				const validItems = cat.items
					.map((item) => {
						const itemName = item.name.trim();
						if (!itemName) return '';
						if (item.mode === 'unit') {
							const unit = item.unit.trim();
							return `${itemName} | ${unit}${item.low ? ' | rendah' : ''}`;
						}
						return itemName;
					})
					.filter(Boolean);
				if (!catName || !validItems.length) return '';
				const header = `# ${catName}${cat.optional ? ' (opsional)' : ''}`;
				return [header, ...validItems].join('\n');
			})
			.filter(Boolean)
			.join('\n')
	);

	function handleLogoChange(event) {
		logoError = '';
		const file = event.currentTarget.files?.[0];
		if (!file) return;
		if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
			logoError = 'Format logo harus PNG, JPG, atau WebP.';
			event.currentTarget.value = '';
			return;
		}
		if (file.size > 300_000) {
			logoError = 'Ukuran logo maksimal 300 KB.';
			event.currentTarget.value = '';
		}
	}

	const serializedContacts = $derived(
		JSON.stringify(
			contactRows
				.map((row) => ({ label: row.label.trim(), value: row.value.trim() }))
				.filter((row) => row.label || row.value)
		)
	);

	function validateGeneral() {
		if (!webName.trim()) return 'Nama web wajib diisi.';
		if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
			return 'Format email tidak valid.';
		}
		for (const row of contactRows) {
			const hasLabel = !!row.label.trim();
			const hasValue = !!row.value.trim();
			if (hasLabel !== hasValue) {
				return 'Setiap baris kontak tambahan wajib memiliki label dan isi.';
			}
		}
		if (limitMeetings) {
			const meetings = Number(String(meetingsPerMonth).trim());
			if (!Number.isInteger(meetings) || meetings < 1 || meetings > 62) {
				return 'Jumlah pertemuan per bulan harus angka bulat antara 1 sampai 62.';
			}
		}
		if (logoError) return logoError;
		const validScales = scaleRows.filter((row) => String(row.value).trim() !== '' || row.label.trim() !== '');
		if (validScales.length < 2) return 'Skala nilai minimal 2 baris.';
		const seen = new Set();
		for (const row of validScales) {
			const num = Number(row.value);
			if (!Number.isFinite(num) || String(row.value).trim() === '') return 'Setiap angka skala harus valid.';
			if (!row.label.trim()) return 'Setiap baris skala harus memiliki keterangan.';
			if (seen.has(num)) return `Angka skala ${num} tidak boleh duplikat.`;
			seen.add(num);
		}
		const cleanFields = fieldRows.map((row) => row.name.trim()).filter(Boolean);
		if (new Set(cleanFields.map((f) => f.toLowerCase())).size !== cleanFields.length) {
			return 'Nama kolom data pemain tidak boleh duplikat.';
		}
		return '';
	}

	function validateTemplate() {
		const targetSport = adding ? newSportName.trim() : sport;
		if (!targetSport) return 'Nama cabang wajib diisi.';
		if (adding && names.some((n) => n.toLowerCase() === targetSport.toLowerCase())) {
			return 'Nama cabang sudah ada.';
		}
		if (!categories.length) return 'Tambahkan minimal 1 kategori penilaian.';
		for (const cat of categories) {
			if (!cat.name.trim()) return 'Semua nama kategori wajib diisi.';
			if (!cat.items.length) return `Kategori "${cat.name.trim()}" butuh minimal 1 aspek.`;
			for (const item of cat.items) {
				if (!item.name.trim()) return `Isi semua nama aspek di kategori "${cat.name.trim()}".`;
				if (item.mode === 'unit' && !item.unit.trim()) {
					return `Satuan wajib diisi untuk aspek "${item.name.trim()}".`;
				}
			}
		}
		return '';
	}

	const submitGeneral = ({ cancel }) => {
		generalError = validateGeneral();
		if (generalError) {
			cancel();
			return;
		}
		savingGeneral = true;
		return async ({ update }) => {
			savingGeneral = false;
			await update({ reset: false });
		};
	};

	const submitAccount = ({ cancel }) => {
		accountError = '';
		const cleanUser = accountUsername.trim().toLowerCase();
		if (!/^[a-z0-9._-]{3,32}$/.test(cleanUser)) {
			accountError = 'Username harus 3–32 karakter (huruf kecil, angka, titik, garis bawah, atau tanda hubung).';
			cancel();
			return;
		}
		if (!currentPassword) {
			accountError = 'Password saat ini wajib diisi.';
			cancel();
			return;
		}
		if (newPassword && newPassword.length < 8) {
			accountError = 'Password baru minimal 8 karakter.';
			cancel();
			return;
		}
		if (newPassword && newPassword !== confirmPassword) {
			accountError = 'Konfirmasi password baru tidak cocok.';
			cancel();
			return;
		}
		savingAccount = true;
		return async ({ result, update }) => {
			savingAccount = false;
			if (result.type === 'success') {
				currentPassword = '';
				newPassword = '';
				confirmPassword = '';
			}
			await update({ reset: false });
		};
	};

	const submitTemplate = ({ cancel }) => {
		templateError = validateTemplate();
		if (templateError) {
			cancel();
			return;
		}
		savingTemplate = true;
		return async ({ result, update }) => {
			savingTemplate = false;
			if (result.type === 'success' && adding) {
				chosen = newSportName.trim();
				adding = false;
			}
			await update({ reset: false });
		};
	};

	const submitDeleteSport = ({ cancel }) => {
		if (!confirm(`Hapus cabang ${sport}?`)) {
			cancel();
			return;
		}
		deletingSport = true;
		return async ({ update }) => {
			deletingSport = false;
			await update({ reset: false });
		};
	};

	const submitRestore = ({ formData, cancel }) => {
		restoreError = '';
		const file = formData.get('file');
		if (!(file instanceof File) || !file.size) {
			restoreError = 'Pilih file backup JSON terlebih dahulu.';
			cancel();
			return;
		}
		if (!file.name.toLowerCase().endsWith('.json')) {
			restoreError = 'File backup harus berformat .json.';
			cancel();
			return;
		}
		if (!confirm('Timpa semua data dengan isi file ini?')) {
			cancel();
			return;
		}
		restoring = true;
		return async ({ update }) => {
			restoring = false;
			await update();
		};
	};

	const addScaleRow = () => {
		scaleRows = [...scaleRows, { id: uid(), value: '', label: '' }];
	};
	const removeScaleRow = (id) => {
		if (scaleRows.length <= 2) return;
		scaleRows = scaleRows.filter((row) => row.id !== id);
	};

	const addContactRow = () => {
		contactRows = [...contactRows, { id: uid(), label: '', value: '' }];
	};
	const removeContactRow = (id) => {
		contactRows = contactRows.filter((row) => row.id !== id);
	};

	const addFieldRow = () => {
		fieldRows = [...fieldRows, { id: uid(), name: '' }];
	};
	const removeFieldRow = (id) => {
		fieldRows = fieldRows.filter((row) => row.id !== id);
	};

	const addCategory = () => {
		categories = [
			...categories,
			{
				id: uid(),
				name: '',
				optional: false,
				items: [{ id: uid(), name: '', mode: 'scale', unit: '', low: false }]
			}
		];
	};
	const removeCategory = (id) => {
		if (categories.length <= 1) return;
		categories = categories.filter((cat) => cat.id !== id);
	};
	const addAspect = (catId) => {
		categories = categories.map((cat) =>
			cat.id === catId
				? { ...cat, items: [...cat.items, { id: uid(), name: '', mode: 'scale', unit: '', low: false }] }
				: cat
		);
	};
	const removeAspect = (catId, itemId) => {
		categories = categories.map((cat) =>
			cat.id === catId && cat.items.length > 1
				? { ...cat, items: cat.items.filter((item) => item.id !== itemId) }
				: cat
		);
	};
</script>

<svelte:head>
	<title>Settings — {s.web}</title>
</svelte:head>

<Hero title="Settings">Identitas klub, skala nilai, form penilaian, dan backup</Hero>

<div class="space-y-4 p-4">
	{#if form?.error}
		<p role="alert" class="card border-red-300 bg-red-50 text-sm text-red-700">{form.error}</p>
	{/if}
	{#if form?.message}
		<p role="status" class="card border-emerald-300 bg-emerald-50 text-sm text-emerald-800">{form.message}</p>
	{/if}

	<form
		method="POST"
		action="?/general"
		enctype="multipart/form-data"
		novalidate
		{@attach enhance(submitGeneral)}
		class="card space-y-5"
	>
		<input type="hidden" name="scale" value={serializedScale} />
		<input type="hidden" name="fields" value={serializedFields} />
		<input type="hidden" name="contacts" value={serializedContacts} />

		<div>
			<h2 class="title">Identitas & penilaian</h2>
			<p class="mt-0.5 text-xs text-slate-500">Atur nama aplikasi, identitas klub, skala nilai, dan kolom profil pemain.</p>
		</div>

		<div class="space-y-3">
			<label class="label">
				Nama web <span class="text-club">*</span>
				<input class="input" name="web" required bind:value={webName} placeholder="Rapor Pemain" />
			</label>
			<label class="label">
				Nama SSB / klub
				<input class="input" name="club" bind:value={clubName} placeholder="SSB Putra Mandiri" />
			</label>
			<label class="label">
				Alamat
				<input class="input" name="address" bind:value={address} placeholder="Alamat lapangan atau sekretariat" />
			</label>
			<label class="label">
				Nama coach default
				<input class="input" name="coach" bind:value={coachName} placeholder="Bagus Nurhadianto" />
			</label>
			<div class="grid gap-3 sm:grid-cols-2">
				<label class="label">
					Telepon (untuk kop rapor)
					<input class="input" type="tel" name="phone" bind:value={phone} placeholder="+62 812-xxxx-xxxx" />
				</label>
				<label class="label">
					Email (untuk kop rapor)
					<input class="input" type="email" name="email" bind:value={email} placeholder="coach@domain.com" />
				</label>
			</div>
			<div class="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
				<div class="flex items-center justify-between gap-2">
					<div>
						<p class="text-sm font-semibold text-ink">Info & kontak tambahan kop</p>
						<p class="text-xs text-muted">Tambahkan baris bebas seperti Instagram, Facebook, Web, atau YouTube.</p>
					</div>
					<button type="button" class="btn shrink-0 px-3 py-1.5 text-xs" onclick={addContactRow}>+ Tambah</button>
				</div>

				<div class="space-y-2">
					{#each contactRows as row (row.id)}
						<div class="flex items-center gap-2">
							<input
								type="text"
								aria-label="Label kontak"
								placeholder="Label (mis. Instagram)"
								bind:value={row.label}
								class="input mt-0 w-32 shrink-0 text-sm sm:w-36"
							/>
							<input
								type="text"
								aria-label="Isi kontak"
								placeholder="Isi (mis. @coachbagus)"
								bind:value={row.value}
								class="input mt-0 min-w-0 flex-1 text-sm"
							/>
							<button
								type="button"
								aria-label="Hapus kontak"
								onclick={() => removeContactRow(row.id)}
								class="btn h-11 w-10 shrink-0 px-0 text-muted hover:border-red-500 hover:text-red-600"
							>
								×
							</button>
						</div>
					{:else}
						<p class="rounded-md border border-dashed border-slate-300 bg-white px-3 py-2 text-xs text-muted">
							Belum ada kontak tambahan. Ketuk "+ Tambah" untuk menambahkan Instagram, Facebook, Web, atau lainnya.
						</p>
					{/each}
				</div>
			</div>
			<label class="label">
				Tagline footer rapor
				<input class="input" name="tagline" bind:value={tagline} placeholder={DEFAULTS.tagline} />
			</label>
			<div class="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
				<input type="hidden" name="limitMeetings" value={limitMeetings ? '1' : '0'} />
				<label class="flex cursor-pointer items-start gap-2.5 text-sm">
					<input type="checkbox" class="mt-0.5 h-4 w-4 accent-brand" bind:checked={limitMeetings} />
					<span>
						<span class="block font-medium text-ink">Batasi jumlah pertemuan per bulan</span>
						<span class="block text-xs text-muted">
							{#if limitMeetings}
								Total Hadir, Sakit, Izin, dan Tanpa Keterangan dibatasi sesuai angka di bawah.
							{:else}
								Tidak dibatasi. Total pertemuan dihitung otomatis dari jumlah input.
							{/if}
						</span>
					</span>
				</label>
				{#if limitMeetings}
					<label class="label">
						Jumlah pertemuan per bulan
						<input
							class="input max-w-[160px] tabular-nums"
							type="number"
							min="1"
							max="62"
							inputmode="numeric"
							name="meetingsPerMonth"
							bind:value={meetingsPerMonth}
						/>
					</label>
				{/if}
			</div>
			<div class="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div>
						<p class="text-sm font-semibold text-ink">Warna tema & teks</p>
						<p class="text-xs text-muted">Atur warna latar serta warna teks agar tetap mudah dibaca.</p>
					</div>
					<div class="flex flex-wrap items-center gap-1.5">
						<button type="button" class="btn px-2.5 py-1 text-xs" onclick={applyNavyGoldPreset}>Navy & Gold</button>
						<button type="button" class="btn px-2.5 py-1 text-xs" onclick={resetColors}>Reset default</button>
					</div>
				</div>

				<div class="grid gap-3 sm:grid-cols-2">
					<label class="label">
						Warna utama
						<div class="mt-1 flex items-center gap-3">
							<input class="h-11 w-16 cursor-pointer rounded-md border border-slate-300 bg-white p-1" type="color" name="color" bind:value={themeColor} />
							<span class="font-mono text-sm text-muted">{themeColor}</span>
						</div>
					</label>
					<label class="label">
						Warna aksen
						<div class="mt-1 flex items-center gap-3">
							<input class="h-11 w-16 cursor-pointer rounded-md border border-slate-300 bg-white p-1" type="color" name="accent" bind:value={accentColor} />
							<span class="font-mono text-sm text-muted">{accentColor}</span>
						</div>
					</label>
				</div>

				<input type="hidden" name="autoText" value={autoText ? '1' : '0'} />
				<label class="flex cursor-pointer items-start gap-2.5 rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm">
					<input type="checkbox" class="mt-0.5 h-4 w-4 accent-brand" bind:checked={autoText} />
					<span>
						<span class="block font-medium text-ink">Warna teks otomatis di atas warna tema</span>
						<span class="block text-xs text-muted">
							Background gelap otomatis memakai teks terang, background terang memakai teks gelap.
						</span>
					</span>
				</label>

				{#if autoText}
					<div class="grid gap-2 text-xs sm:grid-cols-2">
						<div class="flex items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2">
							<span class="text-muted">Teks di warna utama</span>
							<span class="font-mono font-semibold text-ink">{previewTheme.onBrand} · {formatRatio(previewTheme.brandContrast)}</span>
						</div>
						<div class="flex items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2">
							<span class="text-muted">Teks di warna aksen</span>
							<span class="font-mono font-semibold text-ink">{previewTheme.onClub} · {formatRatio(previewTheme.clubContrast)}</span>
						</div>
					</div>
				{:else}
					<div class="grid gap-3 sm:grid-cols-2">
						<label class="label">
							Teks di atas warna utama
							<div class="mt-1 flex items-center gap-3">
								<input class="h-11 w-16 cursor-pointer rounded-md border border-slate-300 bg-white p-1" type="color" name="onBrand" bind:value={onBrandColor} />
								<span class="font-mono text-xs text-muted">
									{onBrandColor} · {formatRatio(previewTheme.brandContrast)}
								</span>
							</div>
							{#if previewTheme.brandContrast < 4.5}
								<span class="mt-1 block text-xs text-amber-700">Kontras rendah (&lt; 4.5:1), teks mungkin sulit dibaca.</span>
							{/if}
						</label>
						<label class="label">
							Teks di atas warna aksen
							<div class="mt-1 flex items-center gap-3">
								<input class="h-11 w-16 cursor-pointer rounded-md border border-slate-300 bg-white p-1" type="color" name="onClub" bind:value={onClubColor} />
								<span class="font-mono text-xs text-muted">
									{onClubColor} · {formatRatio(previewTheme.clubContrast)}
								</span>
							</div>
							{#if previewTheme.clubContrast < 4.5}
								<span class="mt-1 block text-xs text-amber-700">Kontras rendah (&lt; 4.5:1), teks mungkin sulit dibaca.</span>
							{/if}
						</label>
					</div>
				{/if}

				<div class="grid gap-3 border-t border-slate-200/80 pt-3 sm:grid-cols-2">
					<label class="label">
						Warna teks utama
						<div class="mt-1 flex items-center gap-3">
							<input class="h-11 w-16 cursor-pointer rounded-md border border-slate-300 bg-white p-1" type="color" name="textColor" bind:value={textColor} />
							<span class="font-mono text-xs text-muted">{textColor} · {formatRatio(previewTheme.inkContrast)}</span>
						</div>
						{#if previewTheme.inkContrast < 4.5}
							<span class="mt-1 block text-xs text-amber-700">Kontras rendah di latar putih (&lt; 4.5:1).</span>
						{/if}
					</label>
					<label class="label">
						Warna teks sekunder
						<div class="mt-1 flex items-center gap-3">
							<input class="h-11 w-16 cursor-pointer rounded-md border border-slate-300 bg-white p-1" type="color" name="mutedColor" bind:value={mutedColor} />
							<span class="font-mono text-xs text-muted">{mutedColor} · {formatRatio(previewTheme.mutedContrast)}</span>
						</div>
						{#if previewTheme.mutedContrast < 4.5}
							<span class="mt-1 block text-xs text-amber-700">Kontras rendah di latar putih (&lt; 4.5:1).</span>
						{/if}
					</label>
				</div>

				<div class="overflow-hidden rounded-lg border border-slate-200 bg-white">
					<div
						class="relative overflow-hidden px-4 py-3"
						style:background-color={previewTheme.brand}
						style:color={previewTheme.onBrand}
					>
						<div
							class="pointer-events-none absolute -top-4 -right-5 h-[160%] w-12 rotate-[24deg]"
							style:background-color={previewTheme.club}
							aria-hidden="true"
						></div>
						<p class="relative text-xs" style:color={previewTheme.onBrandMuted}>Pratinjau header & warna teks</p>
						<p class="font-display relative text-xl leading-tight font-bold">{clubName || webName || 'Rapor Pemain'}</p>
					</div>
					<div class="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
						<div>
							<p class="text-sm font-semibold" style:color={previewTheme.ink}>Contoh teks utama</p>
							<p class="text-xs" style:color={previewTheme.muted}>Contoh teks sekunder atau label form</p>
						</div>
						<span
							class="rounded-md px-3 py-1.5 text-xs font-semibold"
							style:background-color={previewTheme.club}
							style:color={previewTheme.onClub}
						>
							Tombol aksen
						</span>
					</div>
				</div>
			</div>
			<div class="space-y-1.5">
				<label class="label" for="logo-input">Logo klub (PNG/JPG/WebP, maks. 300 KB)</label>
				{#if s.logo}
					<div class="flex items-center gap-3 rounded-md border border-slate-200 bg-slate-50 p-2">
						<img src={s.logo} alt="Logo saat ini" class="h-10 w-10 object-contain" />
						<span class="text-xs text-slate-600">Logo terpasang. Pilih file baru untuk mengganti.</span>
					</div>
				{/if}
				<input
					id="logo-input"
					class="input"
					type="file"
					name="logo"
					accept="image/png,image/jpeg,image/webp"
					onchange={handleLogoChange}
				/>
				{#if logoError}
					<p role="alert" class="text-xs text-red-700">{logoError}</p>
				{/if}
			</div>
		</div>

		<div class="space-y-2.5 border-t border-slate-200 pt-4">
			<div class="flex items-center justify-between gap-2">
				<div>
					<p class="text-sm font-semibold text-ink">Skala nilai</p>
					<p class="text-xs text-slate-500">Minimal 2 tingkatan nilai untuk penilaian aspek.</p>
				</div>
				<button type="button" class="btn shrink-0 px-3 py-1.5 text-xs" onclick={addScaleRow}>+ Skala</button>
			</div>

			<div class="space-y-2">
				{#each scaleRows as row (row.id)}
					<div class="flex items-center gap-2">
						<input
							type="number"
							inputmode="numeric"
							aria-label="Angka nilai"
							placeholder="Angka"
							bind:value={row.value}
							class="input mt-0 w-20 shrink-0 text-center tabular-nums"
						/>
						<input
							type="text"
							aria-label="Keterangan nilai"
							placeholder="Keterangan, mis. Baik Sekali"
							bind:value={row.label}
							class="input mt-0 min-w-0 flex-1"
						/>
						<button
							type="button"
							aria-label="Hapus baris skala"
							disabled={scaleRows.length <= 2}
							onclick={() => removeScaleRow(row.id)}
							class="btn h-11 w-10 shrink-0 px-0 text-slate-500 hover:border-club hover:text-club disabled:cursor-not-allowed disabled:opacity-35"
						>
							×
						</button>
					</div>
				{/each}
			</div>
		</div>

		<div class="space-y-2.5 border-t border-slate-200 pt-4">
			<div class="flex items-center justify-between gap-2">
				<div>
					<p class="text-sm font-semibold text-ink">Kolom data pemain</p>
					<p class="text-xs text-slate-500">Data tambahan yang muncul saat menambah atau mengubah pemain.</p>
				</div>
				<button type="button" class="btn shrink-0 px-3 py-1.5 text-xs" onclick={addFieldRow}>+ Kolom</button>
			</div>

			<div class="space-y-2">
				{#each fieldRows as row (row.id)}
					<div class="flex items-center gap-2">
						<input
							type="text"
							aria-label="Nama kolom data pemain"
							placeholder="Contoh: Posisi, TB (cm), Kaki Dominan"
							bind:value={row.name}
							class="input mt-0 min-w-0 flex-1"
						/>
						<button
							type="button"
							aria-label="Hapus kolom data pemain"
							onclick={() => removeFieldRow(row.id)}
							class="btn h-11 w-10 shrink-0 px-0 text-slate-500 hover:border-club hover:text-club"
						>
							×
						</button>
					</div>
				{:else}
					<p class="rounded-md border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-500">
						Belum ada kolom tambahan. Ketuk "+ Kolom" untuk menambahkan.
					</p>
				{/each}
			</div>
		</div>

		{#if generalError}
			<p role="alert" class="rounded-md border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-700">{generalError}</p>
		{/if}

		<div class="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-10 -mx-4 -mb-4 rounded-b-lg border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-4px_12px_rgba(16,24,40,0.06)] backdrop-blur-sm">
			<button type="submit" disabled={savingGeneral} class="btn-primary h-11 w-full disabled:opacity-60">
				{#if savingGeneral}<Spinner /><span>Menyimpan...</span>{:else}Simpan pengaturan{/if}
			</button>
		</div>
	</form>

	<section class="card space-y-4">
		<div>
			<h2 class="title">Form penilaian per cabang</h2>
			<p class="mt-0.5 text-xs text-slate-500">Susun kategori dan aspek penilaian tanpa menulis kode atau simbol.</p>
		</div>

		<div class="flex gap-2">
			<select
				class="input mt-0 min-w-0 flex-1"
				aria-label="Pilih cabang olahraga"
				value={sport}
				onchange={(e) => {
					chosen = e.currentTarget.value;
					adding = false;
				}}
			>
				{#each names as n}<option>{n}</option>{/each}
			</select>
			<button type="button" class="btn shrink-0" onclick={() => (adding = !adding)}>
				{adding ? 'Batal' : '+ Cabang'}
			</button>
		</div>

		<form method="POST" action="?/template" novalidate {@attach enhance(submitTemplate)} class="space-y-4">
			<input type="hidden" name="template" value={serializedTemplate} />
			{#if adding}
				<label class="label">
					Nama cabang baru <span class="text-club">*</span>
					<input class="input" name="sport" required bind:value={newSportName} placeholder="Contoh: Futsal" />
				</label>
			{:else}
				<input type="hidden" name="sport" value={sport} />
			{/if}

			<div class="space-y-3">
				{#each categories as cat, cIndex (cat.id)}
					<div class="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
						<div class="flex items-start gap-2">
							<label class="label min-w-0 flex-1">
								Kategori {cIndex + 1}
								<input
									type="text"
									class="input"
									placeholder="Contoh: Kemampuan Teknik"
									bind:value={cat.name}
								/>
							</label>
							<button
								type="button"
								disabled={categories.length <= 1}
								onclick={() => removeCategory(cat.id)}
								class="btn mt-6 h-11 shrink-0 px-3 text-xs text-slate-600 hover:border-club hover:text-club disabled:cursor-not-allowed disabled:opacity-35"
							>
								Hapus
							</button>
						</div>

						<label class="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
							<input type="checkbox" class="h-4 w-4 accent-brand" bind:checked={cat.optional} />
							<span>Kategori opsional (misalnya khusus Penjaga Gawang)</span>
						</label>

						<div class="space-y-2.5 border-t border-slate-200/80 pt-2.5">
							<p class="text-xs font-medium text-slate-600">Aspek penilaian</p>
							{#each cat.items as item (item.id)}
								<div class="space-y-2 rounded-md border border-slate-200 bg-white p-2.5">
									<div class="flex items-center gap-2">
										<input
											type="text"
											aria-label="Nama aspek"
											placeholder="Nama aspek, mis. Menggiring bola"
											bind:value={item.name}
											class="input mt-0 min-w-0 flex-1"
										/>
										<button
											type="button"
											aria-label="Hapus aspek"
											disabled={cat.items.length <= 1}
											onclick={() => removeAspect(cat.id, item.id)}
											class="btn h-11 w-10 shrink-0 px-0 text-slate-500 hover:border-club hover:text-club disabled:cursor-not-allowed disabled:opacity-35"
										>
											×
										</button>
									</div>

									<div class="grid gap-2 sm:grid-cols-3">
										<label class="label text-xs">
											Jenis nilai
											<select class="input py-2 text-sm" bind:value={item.mode}>
												<option value="scale">Skala nilai</option>
												<option value="unit">Angka & satuan</option>
											</select>
										</label>

										{#if item.mode === 'unit'}
											<label class="label text-xs">
												Satuan
												<input
													type="text"
													class="input py-2 text-sm"
													placeholder="dtk, cm, kali"
													bind:value={item.unit}
												/>
											</label>
											<label class="label text-xs">
												Nilai terbaik
												<select
													class="input py-2 text-sm"
													value={item.low ? 'low' : 'high'}
													onchange={(e) => (item.low = e.currentTarget.value === 'low')}
												>
													<option value="high">Lebih tinggi</option>
													<option value="low">Lebih rendah</option>
												</select>
											</label>
										{/if}
									</div>
								</div>
							{/each}

							<button type="button" class="btn w-full py-2 text-xs" onclick={() => addAspect(cat.id)}>
								+ Tambah aspek
							</button>
						</div>
					</div>
				{/each}
			</div>

			<button type="button" class="btn w-full" onclick={addCategory}>+ Tambah kategori</button>

			{#if templateError}
				<p role="alert" class="rounded-md border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-700">{templateError}</p>
			{/if}

			<div class="flex flex-wrap items-center gap-2 pt-1">
				<button type="submit" disabled={savingTemplate} class="btn-primary h-11 flex-1 sm:flex-none disabled:opacity-60">
					{#if savingTemplate}<Spinner /><span>Menyimpan...</span>{:else}Simpan form{/if}
				</button>
			</div>
		</form>

		{#if !adding && names.length > 1}
			<form method="POST" action="?/deleteSport" {@attach enhance(submitDeleteSport)} class="border-t border-slate-200 pt-3">
				<input type="hidden" name="sport" value={sport} />
				<button type="submit" disabled={deletingSport} class="btn-danger disabled:opacity-60">
					{#if deletingSport}<Spinner /><span>Menghapus...</span>{:else}Hapus cabang {sport}{/if}
				</button>
			</form>
		{/if}
	</section>

	<section class="card space-y-4">
		<div class="flex flex-wrap items-start justify-between gap-2">
			<div>
				<h2 class="title">Akun login</h2>
				<p class="mt-0.5 text-xs text-muted">Masuk sebagai <b class="text-ink">{data.user?.username ?? 'coach'}</b>. Ubah username atau password admin di sini.</p>
			</div>
			<form
				method="POST"
				action="/logout"
				{@attach enhance(() => {
					loggingOut = true;
					return async ({ update }) => {
						loggingOut = false;
						await update();
					};
				})}
			>
				<button type="submit" disabled={loggingOut} class="btn-danger px-3 py-1.5 text-xs disabled:opacity-60">
					{#if loggingOut}<Spinner /><span>Keluar...</span>{:else}Keluar{/if}
				</button>
			</form>
		</div>

		<form method="POST" action="?/account" novalidate {@attach enhance(submitAccount)} class="space-y-3 border-t border-slate-200 pt-3">
			<label class="label">
				Username
				<input class="input" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" bind:value={accountUsername} required />
			</label>
			<label class="label">
				Password saat ini <span class="text-club">*</span>
				<input class="input" type="password" name="currentPassword" autocomplete="current-password" bind:value={currentPassword} required />
			</label>
			<div class="grid gap-3 sm:grid-cols-2">
				<label class="label">
					Password baru (opsional)
					<input class="input" type="password" name="newPassword" autocomplete="new-password" placeholder="Min. 8 karakter" bind:value={newPassword} />
				</label>
				<label class="label">
					Ulangi password baru
					<input class="input" type="password" name="confirmPassword" autocomplete="new-password" placeholder="Ulangi password baru" bind:value={confirmPassword} />
				</label>
			</div>
			{#if accountError}
				<p role="alert" class="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{accountError}</p>
			{/if}
			<button type="submit" disabled={savingAccount} class="btn-primary h-11 disabled:opacity-60">
				{#if savingAccount}<Spinner /><span>Menyimpan...</span>{:else}Perbarui akun{/if}
			</button>
		</form>
	</section>

	<section class="card space-y-3">
		<div>
			<h2 class="title">Backup & pemulihan</h2>
			<p class="mt-0.5 text-xs text-slate-500">Simpan salinan data secara berkala dalam format JSON.</p>
		</div>
		<a class="btn" href="/backup" download data-sveltekit-reload onclick={() => toast.info('Menyiapkan file backup JSON...')}>Unduh JSON</a>
		<form
			method="POST"
			action="?/restore"
			enctype="multipart/form-data"
			novalidate
			{@attach enhance(submitRestore)}
			class="space-y-3 border-t border-slate-200 pt-3"
		>
			<label class="label">
				Pulihkan dari JSON
				<input class="input" type="file" name="file" accept=".json" required onchange={() => (restoreError = '')} />
			</label>
			{#if restoreError}
				<p role="alert" class="text-xs text-red-700">{restoreError}</p>
			{/if}
			<button type="submit" disabled={restoring} class="btn h-11 disabled:opacity-60">
				{#if restoring}<Spinner /><span>Memulihkan...</span>{:else}Pulihkan{/if}
			</button>
		</form>
	</section>
</div>
