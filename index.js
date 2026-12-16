document.addEventListener('DOMContentLoaded', () => {
	const form = document.querySelector('#login-form');
	if (!form) return;

	const nickname = document.querySelector('#username');
	const email = document.querySelector('#user-email');
	const password = document.querySelector('#user-password');
	const passwordToggle = document.querySelector('.password-toggle');
	const status = document.querySelector('#form-status');

	const setFieldError = (field, message) => {
		const errorIds = {
			username: 'username-error',
			'user-email': 'email-error',
			'user-password': 'password-error'
		};
		const error = document.querySelector(`#${errorIds[field.id]}`);
		if (!error) return;
		field.setAttribute('aria-invalid', message ? 'true' : 'false');
		field.setAttribute('aria-describedby', error.id);
		error.textContent = message;
	};

	passwordToggle.addEventListener('click', () => {
		const isHidden = password.type === 'password';
		password.type = isHidden ? 'text' : 'password';
		passwordToggle.setAttribute('aria-pressed', String(isHidden));
		passwordToggle.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
		password.focus();
	});

	[nickname, email, password].forEach((field) => {
		field.addEventListener('input', () => {
			if (field.getAttribute('aria-invalid') === 'true') {
				setFieldError(field, '');
			}
			status.textContent = '';
		});
	});

	form.addEventListener('submit', (event) => {
		event.preventDefault();

		setFieldError(nickname, nickname.value.trim() ? '' : 'Please enter your nickname.');
		setFieldError(email, email.validity.valid ? '' : 'Please enter a valid email address.');
		setFieldError(password, password.value.length >= 6 ? '' : 'Password must be at least 6 characters.');

		const firstInvalid = form.querySelector('[aria-invalid="true"]');
		if (firstInvalid) {
			status.textContent = 'Check the highlighted fields and try again.';
			firstInvalid.focus();
			return;
		}

		status.textContent = '';
		window.location.href = 'logged.html';
	});

	document.querySelector('#forgot-password').addEventListener('click', (event) => {
		event.preventDefault();
		status.textContent = 'Password recovery is coming soon.';
	});
});
