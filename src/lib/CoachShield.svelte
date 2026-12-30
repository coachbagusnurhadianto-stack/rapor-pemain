<script>
	let {
		initials = 'FC',
		brandColor = '#0d1e38',
		accentColor = '#c9a659',
		watermark = false,
		class: className = ''
	} = $props();
</script>

{#if watermark}
	<svg viewBox="0 0 120 140" class={className} fill="none" aria-hidden="true">
		<path
			d="M60 6L110 20V66C110 98 89 121 60 134C31 121 10 98 10 66V20L60 6Z"
			stroke="#94a3b8"
			stroke-width="4"
			fill="#e2e8f0"
			fill-opacity="0.35"
		/>
		<path
			d="M60 13L102 25V65C102 92 84 113 60 125C36 113 18 92 18 65V25L60 13Z"
			stroke="#94a3b8"
			stroke-width="1.5"
		/>
		<text
			x="60"
			y="71"
			text-anchor="middle"
			fill="#64748b"
			font-family="Georgia, 'Times New Roman', serif"
			font-size="40"
			font-weight="700"
			letter-spacing="2"
		>
			{initials}
		</text>
		<line x1="28" y1="84" x2="52" y2="84" stroke="#94a3b8" stroke-width="1.5" />
		<polygon points="60,80 64,84 60,88 56,84" fill="#94a3b8" />
		<line x1="68" y1="84" x2="92" y2="84" stroke="#94a3b8" stroke-width="1.5" />
		<circle cx="60" cy="103" r="10" stroke="#94a3b8" stroke-width="1.5" />
		<polygon points="60,97 65,101 63,107 57,107 55,101" fill="#94a3b8" />
		<line x1="60" y1="93" x2="60" y2="97" stroke="#94a3b8" stroke-width="1" />
		<line x1="69" y1="100" x2="65" y2="101" stroke="#94a3b8" stroke-width="1" />
		<line x1="66" y1="111" x2="63" y2="107" stroke="#94a3b8" stroke-width="1" />
		<line x1="54" y1="111" x2="57" y2="107" stroke="#94a3b8" stroke-width="1" />
		<line x1="51" y1="100" x2="55" y2="101" stroke="#94a3b8" stroke-width="1" />
	</svg>
{:else}
	<svg viewBox="0 0 120 140" class={className} fill="none" role="img" aria-label="Logo {initials}">
		<path
			d="M60 4L112 18V66C112 99 90 123 60 136C30 123 8 99 8 66V18L60 4Z"
			fill={brandColor}
			stroke={accentColor}
			stroke-width="3.5"
		/>
		<path
			d="M60 12L104 24V65C104 93 85 114 60 126C35 114 16 93 16 65V24L60 12Z"
			stroke={accentColor}
			stroke-width="1.4"
			stroke-opacity="0.85"
		/>
		<text
			x="60"
			y="70"
			text-anchor="middle"
			fill={accentColor}
			font-family="Georgia, 'Times New Roman', serif"
			font-size="40"
			font-weight="700"
			letter-spacing="2"
		>
			{initials}
		</text>
		<line x1="28" y1="84" x2="52" y2="84" stroke={accentColor} stroke-width="1.4" stroke-opacity="0.85" />
		<polygon points="60,80 64,84 60,88 56,84" fill={accentColor} />
		<line x1="68" y1="84" x2="92" y2="84" stroke={accentColor} stroke-width="1.4" stroke-opacity="0.85" />
		<circle cx="60" cy="103" r="9.5" stroke={accentColor} stroke-width="1.4" />
		<polygon points="60,97.5 64.5,101 62.8,106.5 57.2,106.5 55.5,101" fill={accentColor} />
		<line x1="60" y1="93.5" x2="60" y2="97.5" stroke={accentColor} stroke-width="1" />
		<line x1="68.5" y1="100" x2="64.5" y2="101" stroke={accentColor} stroke-width="1" />
		<line x1="65.5" y1="110.5" x2="62.8" y2="106.5" stroke={accentColor} stroke-width="1" />
		<line x1="54.5" y1="110.5" x2="57.2" y2="106.5" stroke={accentColor} stroke-width="1" />
		<line x1="51.5" y1="100" x2="55.5" y2="101" stroke={accentColor} stroke-width="1" />
	</svg>
{/if}
