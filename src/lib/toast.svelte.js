let current = $state(null);
let timer = null;

function show(message, tone = 'info', duration = 3500) {
	if (!message) return;
	if (timer) {
		clearTimeout(timer);
		timer = null;
	}
	current = { id: Date.now() + Math.random(), message: String(message), tone };
	timer = setTimeout(() => {
		current = null;
		timer = null;
	}, duration);
}

export const toast = {
	get current() {
		return current;
	},
	success(message) {
		show(message, 'success', 3500);
	},
	error(message) {
		show(message, 'error', 5000);
	},
	info(message) {
		show(message, 'info', 2800);
	},
	dismiss() {
		if (timer) {
			clearTimeout(timer);
			timer = null;
		}
		current = null;
	}
};
