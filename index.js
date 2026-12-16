// what listens if the sign in form is filled
document.addEventListener('DOMContentLoaded', () => {
	const form = document.querySelector('form');
	if (!form) return;

	form.addEventListener('submit', (event) => {
		event.preventDefault();

		const fields = Array.from(form.elements).filter((field) =>
			!field.disabled &&
			!['button', 'submit', 'reset', 'hidden'].includes(field.type)
		);

		const filled = fields.every((field) => {
			if (field.type === 'checkbox' || field.type === 'radio') {
				return field.checked;
			}
			if (field.type === 'file') return field.files.length > 0;
			return String(field.value).trim() !== '';
		});

		if (!filled || !form.checkValidity()) {
			form.reportValidity();
			return;
		}
// this is the logged in part of the app
		window.location.href = 'logged.html';
	});
});
