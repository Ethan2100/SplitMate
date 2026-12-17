document.addEventListener('DOMContentLoaded', () => {
    const stateKey = 'splitmate-dashboard';
    const saved = JSON.parse(localStorage.getItem(stateKey) || '{}');

    let state = {
        target: Number(saved.target) || 0,
        amount: Number(saved.amount) || 0,
        groups: Array.isArray(saved.groups) ? saved.groups : [],
        invites: Array.isArray(saved.invites) ? saved.invites : [],
        profileIcon: saved.profileIcon || 'profile',
    };
    const galleryIcons = {
        profile: { label: 'Profile', svg: '<circle cx="12" cy="12" r="11" fill="#52525b"/><circle cx="12" cy="8" r="3.3" fill="#d4d4d8"/><path d="M5 20c.7-4 3.2-6 7-6s6.3 2 7 6" fill="#d4d4d8"/>' },
        people: { label: 'People', svg: '<circle cx="12" cy="7" r="3.1"/><circle cx="5" cy="9" r="2.4"/><circle cx="19" cy="9" r="2.4"/><path d="M5 20v-1.6a7 7 0 0 1 14 0V20zM1 18v-1.4a4.1 4.1 0 0 1 4.1-4.1M23 18v-1.4a4.1 4.1 0 0 0-4.1-4.1"/>' },
        home: { label: 'Home', svg: '<path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>' },
        travel: { label: 'Travel', svg: '<path d="m3 14 8-2 2-8a1.5 1.5 0 0 1 3 0l-1 7 5-1a2 2 0 0 1 2 3l-7 3-4 5-2-1 2-5-7 1z"/>' },
        celebration: { label: 'Celebration', svg: '<path d="m5 21 5-12 9 9zM14 4l1-2M19 8l3-1M17 3l1-2M4 13l-2 1"/>' },
        food: { label: 'Food', svg: '<path d="M4 3v7M7 3v7M10 3v7M7 10v11M17 3v18M17 3c3 2 4 5 4 8h-4"/>' },
        music: { label: 'Music', svg: '<path d="M9 18V5l12-2v13M9 8l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="16" rx="3" ry="2"/>' }
    };
    const defaultGroupIcon = 'people';
    const validIcon = (key, fallback) => Object.hasOwn(galleryIcons, key) ? key : fallback;
    state.profileIcon = validIcon(state.profileIcon, 'profile');
    const themes = [
        'violet', 'ocean', 'sunset', 'forest', 'aurora', 'midnight',
        'lagoon', 'orchid', 'ember', 'glacier', 'sakura', 'graphite'
    ];
    state.groups = state.groups.map((group) => ({
        ...group,
        icon: validIcon(group.icon, defaultGroupIcon),
        target: Number(group.target ?? state.target) || 0,
        amount: Number(group.amount ?? state.amount) || 0,
        theme: themes.includes(group.theme) ? group.theme : 'violet',
        members: Array.isArray(group.members) ? group.members : [...state.invites],
        paymentMethods: Array.isArray(group.paymentMethods) ? group.paymentMethods : [],
        messages: Array.isArray(group.messages) ? group.messages : []
    }));

    const targetForm = document.querySelector('#target-form');
    const targetInput = document.querySelector('#target-input');
    const editTargetButton = document.querySelector('#edit-target-button');
    const amountForm = document.querySelector('#amount-form');
    const amountInput = document.querySelector('#amount-input');
    const createGroupButton = document.querySelector('#create-group-button');
    const createGroupForm = document.querySelector('#create-group-form');
    const cancelGroupButton = document.querySelector('#cancel-group-button');
    const groupNameInput = document.querySelector('#group-name');
    const inviteForm = document.querySelector('#invite-form');
    const inviteEmail = document.querySelector('#invite-email');
    const toast = document.querySelector('#toast');
    let toastTimer;
    let activeGroupId = null;
    let activeConversation = 'group';
    let displayName = localStorage.getItem('splitmate-display-name') || 'My account';

    function formatCurrency(value) {
        return `KSh ${Math.round(value).toLocaleString('en-US')}`;
    }

    function saveState() {
        try {
            localStorage.setItem(stateKey, JSON.stringify(state));
        } catch (error) {
            if (error instanceof DOMException && error.name === 'QuotaExceededError') {
                console.error('SplitMate could not save dashboard data because browser storage is full.', error);
                showToast('Could not save changes. Browser storage may be full.');
                return false;
            }
            throw error;
        }
        return true;
    }

    function iconMarkup(key, className = '') {
        const icon = galleryIcons[validIcon(key, defaultGroupIcon)];
        const profileShape = key === 'profile';
        return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" ${profileShape ? '' : 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"'}>${icon.svg}</svg>`;
    }

    function safeImageData(value) {
        return typeof value === 'string' &&
            /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value);
    }

    function groupIconMarkup(group) {
        if (safeImageData(group.image)) {
            return `<img class="gallery-icon group-photo" src="${escapeHtml(group.image)}" alt="">`;
        }
        return iconMarkup(group.icon, 'gallery-icon');
    }

    function renderProfileIcon() {
        const avatar = document.querySelector('#profile-avatar');
        avatar.innerHTML = safeImageData(state.profileImage)
            ? `<img class="profile-icon-svg profile-photo" src="${escapeHtml(state.profileImage)}" alt="">`
            : iconMarkup(state.profileIcon, 'profile-icon-svg');
    }

    function editIconMarkup() {
        return '<svg class="edit-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m14 5 5 5M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10z"/></svg>';
    }

    function showToast(message) {
        window.clearTimeout(toastTimer);
        toast.textContent = message;
        toast.classList.add('visible');
        toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 2600);
    }

    function renderWallet() {
        document.querySelector('#current-amount').textContent = formatCurrency(state.amount);
        document.querySelector('#target-amount').textContent = formatCurrency(state.target);
        amountForm.hidden = state.target <= 0;

        const progress = state.target > 0
            ? Math.min((state.amount / state.target) * 100, 100)
            : 0;

        const progressFill = document.querySelector('#progress-fill');
        const progressTrack = document.querySelector('.progress-track');
        progressFill.style.width = `${progress}%`;
        progressTrack.setAttribute('aria-valuenow', String(Math.round(progress)));

        const caption = document.querySelector('#progress-caption');
        const reached = state.target > 0 && state.amount >= state.target;
        const targetStatus = document.querySelector('#target-status');
        targetStatus.hidden = !reached;
        document.querySelector('.moneycard').classList.toggle('is-target-reached', reached);
        if (state.target === 0) {
            caption.textContent = 'Set a target to start tracking';
        } else if (state.amount >= state.target) {
            caption.textContent = 'You’ve met your savings target';
        } else {
            caption.textContent = `${formatCurrency(state.target - state.amount)} remaining`;
        }
    }

    function renderGroups() {
        const groupList = document.querySelector('#group-list');
        if (!state.groups.length) {
            groupList.innerHTML = `
                <div class="empty-state" id="empty-groups">
                    <div class="empty-icon" aria-hidden="true">+</div>
                    <p>No groups yet</p>
                    <span>Create a group to start splitting expenses.</span>
                </div>
            `;
            return;
        }

        groupList.innerHTML = state.groups.map((group) => `
            <div class="group-card-wrapper">
                <button type="button" class="group-card" data-group-id="${escapeHtml(group.id)}">
                    <span class="group-symbol">${groupIconMarkup(group)}</span>
                    <span class="group-name">${escapeHtml(group.name)}</span>
                    <span class="group-meta">${1 + group.members.length} ${group.members.length === 0 ? 'member' : 'members'}</span>
                </button>
                <button type="button" class="group-icon-edit" data-edit-group-icon="${escapeHtml(group.id)}" aria-label="Change ${escapeHtml(group.name)} icon">${editIconMarkup()}</button>
            </div>
        `).join('');

        groupList.querySelectorAll('.group-card').forEach((card) => {
            card.addEventListener('click', () => openGroup(card.dataset.groupId));
        });
        groupList.querySelectorAll('[data-edit-group-icon]').forEach((button) => {
            button.addEventListener('click', () => openIconGallery('group', button.dataset.editGroupIcon));
        });
    }

    function renderInvites() {
        const memberList = document.querySelector('#member-list');
        if (!state.invites.length) {
            memberList.innerHTML = '<div class="empty-members">No invitations yet</div>';
            return;
        }

        memberList.innerHTML = state.invites.map((email) => `
            <div class="member">
                <span class="member-avatar" aria-hidden="true">${escapeHtml(email.charAt(0).toUpperCase())}</span>
                <div class="member-details">
                    <div class="member-email">${escapeHtml(email)}</div>
                    <div class="member-status">Gmail draft ready</div>
                </div>
                <a class="gmail-draft-link" href="${escapeHtml(gmailComposeUrl(email, state.groups.find((group) => group.members.includes(email))?.name || 'SplitMate'))}" target="_blank" rel="noopener noreferrer">Gmail</a>
            </div>
        `).join('');
    }

    function renderInviteGroupOptions() {
        const select = document.querySelector('#invite-group');
        select.innerHTML = state.groups.length
            ? state.groups.map((group) => `<option value="${escapeHtml(group.id)}">${escapeHtml(group.name)}</option>`).join('')
            : '<option value="">SplitMate</option>';
    }

    function renderGroupWallet(group) {
        const card = document.querySelector('#group-wallet-card');
        card.dataset.theme = group.theme;
        document.querySelector('#group-wallet-title').textContent = group.name;
        document.querySelector('#group-current-amount').textContent = formatCurrency(group.amount);
        document.querySelector('#group-target-amount').textContent = formatCurrency(group.target);
        document.querySelector('#group-amount-form').hidden = group.target <= 0;

        const progress = group.target > 0
            ? Math.min((group.amount / group.target) * 100, 100)
            : 0;
        document.querySelector('#group-progress-fill').style.width = `${progress}%`;
        document.querySelector('.group-wallet-card .progress-track')
            .setAttribute('aria-valuenow', String(Math.round(progress)));

        const reached = group.target > 0 && group.amount >= group.target;
        document.querySelector('#group-target-status').hidden = !reached;
        card.classList.toggle('is-target-reached', reached);
        document.querySelector('#group-progress-caption').textContent = group.target <= 0
            ? 'Set a target to start tracking'
            : reached
                ? 'You’ve met this group’s savings target'
                : `${formatCurrency(group.target - group.amount)} remaining`;

        document.querySelectorAll('.theme-swatch').forEach((button) => {
            button.classList.toggle('selected', button.dataset.theme === group.theme);
            button.setAttribute('aria-pressed', String(button.dataset.theme === group.theme));
        });
    }

    function renderGroupPayments(group) {
        const list = document.querySelector('#group-payment-list');
        if (!group.paymentMethods.length) {
            list.innerHTML = '<div class="empty-members">No group payment methods added</div>';
            return;
        }

        list.innerHTML = group.paymentMethods.map((method, index) => `
            <div class="group-payment-item">
                <span class="payment-method-symbol" aria-hidden="true">${method.method === 'M-Pesa' ? 'M' : method.method === 'Bank transfer' ? 'B' : 'C'}</span>
                <div>
                    <strong>${escapeHtml(method.method)}</strong>
                    <span>•••• ${escapeHtml(method.account.slice(-4))}</span>
                </div>
                <button type="button" class="remove-payment-button" data-payment-index="${index}" aria-label="Remove ${escapeHtml(method.method)}">Remove</button>
            </div>
        `).join('');
        list.querySelectorAll('[data-payment-index]').forEach((button) => {
            button.addEventListener('click', () => {
                group.paymentMethods.splice(Number(button.dataset.paymentIndex), 1);
                saveState();
                renderGroupPayments(group);
            });
        });
    }

    function gmailComposeUrl(email, groupName) {
        const subject = `You're invited to ${groupName} on SplitMate`;
        const body = `Hi,\n\n${displayName} invited you to join the "${groupName}" group wallet on SplitMate.\n\nOpen SplitMate and ask the group owner for access if you don't already have it.`;
        return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    }

    function sendInvitation(email, group) {
        if (group && group.members.includes(email)) {
            showToast('This person is already invited to this group');
            return;
        }
        if (!group && state.invites.includes(email)) {
            showToast('This person has already been invited');
            return;
        }

        if (group && !group.members.includes(email)) group.members.push(email);
        if (!state.invites.includes(email)) state.invites.push(email);
        saveState();
        renderInvites();
        renderGroups();
        renderInviteGroupOptions();
        if (group && group.id === activeGroupId) openGroup(group.id);

        const composeUrl = gmailComposeUrl(email, group?.name || 'SplitMate');
        const composeLink = document.createElement('a');
        composeLink.href = composeUrl;
        composeLink.target = '_blank';
        composeLink.rel = 'noopener noreferrer';
        composeLink.click();
        showToast('Gmail draft opened. Review and send it to deliver the invitation.');
    }

    function renderChatMessages(group) {
        const container = document.querySelector('#chat-messages');
        const messages = group.messages.filter((message) =>
            activeConversation === 'group'
                ? !message.recipient
                : message.recipient === activeConversation
        );
        if (!messages.length) {
            container.innerHTML = '<p class="chat-empty">No messages yet</p>';
            return;
        }

        container.innerHTML = messages.map((message) => `
            <article class="chat-message">
                <div class="chat-message-meta">
                    <strong>${escapeHtml(message.sender || displayName)}</strong>
                    <time>${escapeHtml(new Date(message.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))}</time>
                </div>
                <p>${escapeHtml(message.text)}</p>
            </article>
        `).join('');
        container.scrollTop = container.scrollHeight;
    }

    function openGroup(groupId) {
        const group = state.groups.find((item) => item.id === groupId);
        if (!group) return;

        activeGroupId = groupId;
        activeConversation = 'group';
        document.querySelector('.content-grid').hidden = true;
        document.querySelector('.moneycard').hidden = true;
        document.querySelector('#group-detail').hidden = false;
        document.querySelector('#profile-button').hidden = true;
        document.querySelector('#profile-menu').hidden = true;
        document.querySelector('#profile-button').setAttribute('aria-expanded', 'false');
        document.querySelector('#group-settings-button').hidden = false;
        document.querySelector('#group-detail-name').textContent = group.name;
        document.querySelector('#group-settings-title').textContent = `${group.name} settings`;
        document.querySelector('#detail-group-icon-button').innerHTML = groupIconMarkup(group);
        document.querySelector('#group-chat-button').innerHTML = chatIconMarkup();
        renderGroupWallet(group);
        renderGroupPayments(group);

        const members = [
            { name: displayName, email: '', status: 'Owner' },
            ...group.members.map((email) => ({ name: email, email, status: 'Gmail draft ready' }))
        ];
        document.querySelector('#group-detail-member-count').textContent = String(members.length);

        document.querySelector('#detail-member-list').innerHTML = members.map((member) => `
            <div class="detail-member">
                <span class="member-avatar" aria-hidden="true">${member.email ? `<span class="member-initial">${escapeHtml(member.email.charAt(0).toUpperCase())}</span>` : profileIconMarkup()}</span>
                <div class="detail-member-main">
                    <div class="detail-member-name">${escapeHtml(member.name)}</div>
                    <div class="detail-member-status">${escapeHtml(member.status)}</div>
                </div>
                ${member.email ? `<button type="button" class="member-chat-button" aria-label="Chat with ${escapeHtml(member.name)}" data-chat-name="${escapeHtml(member.name)}">${chatIconMarkup()}</button>` : ''}
            </div>
        `).join('');

        document.querySelectorAll('.member-chat-button').forEach((button) => {
            button.addEventListener('click', () => openChat(button.dataset.chatName));
        });

        renderChatMessages(group);
        document.querySelector('#group-invite-form').hidden = true;
        document.querySelector('#chat-panel').hidden = true;
        document.querySelector('#group-settings-modal').hidden = true;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function profileIconMarkup() {
        if (safeImageData(state.profileImage)) {
            return `<img class="member-profile-icon" src="${escapeHtml(state.profileImage)}" alt="">`;
        }
        return iconMarkup(state.profileIcon, 'member-profile-icon');
    }

    function chatIconMarkup() {
        return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="chat-bubble-fill" d="M12.5 9.5h4.8a3 3 0 0 1 3 3v2.8a3 3 0 0 1-3 3h-.8v2l-3-2h-1a3 3 0 0 1-3-3v-2.8a3 3 0 0 1 3-3Z"/><path class="chat-bubble-outline" d="M6.5 4.5h8a3 3 0 0 1 3 3v2.8a3 3 0 0 1-3 3H9l-3.5 2.8v-2.8a3 3 0 0 1-2-3V7.5a3 3 0 0 1 3-3Z"/></svg>';
    }

    let iconGalleryTarget = null;
    function openIconGallery(type, groupId = null) {
        iconGalleryTarget = { type, groupId };
        const gallery = document.querySelector('#icon-gallery');
        const available = type === 'profile'
            ? ['profile', 'people', 'home', 'travel', 'celebration', 'food', 'music']
            : ['people', 'home', 'travel', 'celebration', 'food', 'music', 'profile'];
        const selectedGroup = type === 'group'
            ? state.groups.find((item) => item.id === groupId)
            : null;
        const selectedIcon = type === 'profile' ? state.profileIcon : selectedGroup?.icon;
        const hasDevicePhoto = type === 'profile'
            ? safeImageData(state.profileImage)
            : safeImageData(selectedGroup?.image);
        gallery.innerHTML = available.map((key) => `
            <button type="button" class="gallery-option${!hasDevicePhoto && key === selectedIcon ? ' selected' : ''}" data-icon-key="${key}" aria-pressed="${!hasDevicePhoto && key === selectedIcon}">
                <span class="gallery-option-icon">${iconMarkup(key, 'gallery-icon')}</span>
                <span>${galleryIcons[key].label}</span>
            </button>
        `).join('');
        document.querySelector('#remove-device-photo').hidden = !hasDevicePhoto;
        gallery.querySelectorAll('.gallery-option').forEach((button) => {
            button.addEventListener('click', () => {
                const iconKey = button.dataset.iconKey;
                if (iconGalleryTarget.type === 'profile') {
                    state.profileIcon = iconKey;
                    state.profileImage = '';
                    renderProfileIcon();
                } else {
                    const group = state.groups.find((item) => item.id === iconGalleryTarget.groupId);
                    if (group) {
                        group.icon = iconKey;
                        group.image = '';
                        if (activeGroupId === group.id) {
                            document.querySelector('#detail-group-icon-button').innerHTML = groupIconMarkup(group);
                        }
                        renderGroups();
                    }
                }
                saveState();
                document.querySelector('#icon-gallery-modal').hidden = true;
            });
        });
        document.querySelector('#icon-gallery-title').textContent =
            type === 'profile' ? 'Choose your profile icon' : 'Choose a group icon';
        document.querySelector('#icon-gallery-modal').hidden = false;
    }

    document.querySelector('#device-photo-input').addEventListener('change', (event) => {
        const input = event.currentTarget;
        const file = input.files[0];
        if (!file) return;
        if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
            showToast('Choose a PNG, JPG, WEBP, or GIF image');
            input.value = '';
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            showToast('Image must be 2 MB or smaller');
            input.value = '';
            return;
        }

        const reader = new FileReader();
        reader.addEventListener('load', () => {
            if (typeof reader.result !== 'string' || !safeImageData(reader.result)) {
                showToast('Could not read that image');
                return;
            }
            if (iconGalleryTarget?.type === 'profile') {
                state.profileImage = reader.result;
                renderProfileIcon();
            } else if (iconGalleryTarget?.type === 'group') {
                const group = state.groups.find((item) => item.id === iconGalleryTarget.groupId);
                if (group) {
                    group.image = reader.result;
                    if (activeGroupId === group.id) {
                        document.querySelector('#detail-group-icon-button').innerHTML = groupIconMarkup(group);
                    }
                    renderGroups();
                }
            } else {
                return;
            }
            saveState();
            document.querySelector('#icon-gallery-modal').hidden = true;
            showToast('Photo updated');
            input.value = '';
        });
        reader.addEventListener('error', () => showToast('Could not read that image'));
        reader.readAsDataURL(file);
    });

    document.querySelector('#remove-device-photo').addEventListener('click', () => {
        if (iconGalleryTarget?.type === 'profile') {
            state.profileImage = '';
            renderProfileIcon();
        } else if (iconGalleryTarget?.type === 'group') {
            const group = state.groups.find((item) => item.id === iconGalleryTarget.groupId);
            if (group) {
                group.image = '';
                if (activeGroupId === group.id) {
                    document.querySelector('#detail-group-icon-button').innerHTML = groupIconMarkup(group);
                }
                renderGroups();
            }
        }
        saveState();
        document.querySelector('#remove-device-photo').hidden = true;
    });

    function escapeHtml(value) {
        const element = document.createElement('div');
        element.textContent = value;
        return element.innerHTML;
    }

    editTargetButton.addEventListener('click', () => {
        targetForm.hidden = !targetForm.hidden;
        if (!targetForm.hidden) {
            targetInput.value = state.target || '';
            targetInput.focus();
        }
    });

    targetForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const target = Number(targetInput.value);
        if (!Number.isFinite(target) || target <= 0) {
            targetInput.reportValidity();
            return;
        }

        state.target = target;
        saveState();
        renderWallet();
        targetForm.hidden = true;
        showToast('Target updated');
    });

    amountForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const amount = Number(amountInput.value);
        if (!Number.isFinite(amount) || amount <= 0) {
            amountInput.reportValidity();
            return;
        }

        state.amount += amount;
        saveState();
        renderWallet();
        amountInput.value = '';
        showToast(`${formatCurrency(amount)} added`);
    });

    document.querySelector('#edit-group-target').addEventListener('click', () => {
        const group = state.groups.find((item) => item.id === activeGroupId);
        if (!group) return;
        const form = document.querySelector('#group-target-form');
        form.hidden = !form.hidden;
        if (!form.hidden) {
            document.querySelector('#group-target-input').value = group.target || '';
            document.querySelector('#group-target-input').focus();
        }
    });

    document.querySelector('#group-target-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const group = state.groups.find((item) => item.id === activeGroupId);
        const input = document.querySelector('#group-target-input');
        const target = Number(input.value);
        if (!group || !Number.isFinite(target) || target <= 0) {
            input.reportValidity();
            return;
        }
        group.target = target;
        saveState();
        renderGroupWallet(group);
        document.querySelector('#group-target-form').hidden = true;
    });

    document.querySelector('#group-amount-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const group = state.groups.find((item) => item.id === activeGroupId);
        const input = document.querySelector('#group-amount-input');
        const amount = Number(input.value);
        if (!group || !Number.isFinite(amount) || amount <= 0) {
            input.reportValidity();
            return;
        }
        group.amount += amount;
        saveState();
        renderGroupWallet(group);
        input.value = '';
        showToast(`${formatCurrency(amount)} added to ${group.name}`);
    });

    document.querySelectorAll('.theme-swatch').forEach((button) => {
        button.addEventListener('click', () => {
            const group = state.groups.find((item) => item.id === activeGroupId);
            if (!group || !themes.includes(button.dataset.theme)) return;
            group.theme = button.dataset.theme;
            saveState();
            renderGroupWallet(group);
        });
    });

    document.querySelector('#group-payment-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const group = state.groups.find((item) => item.id === activeGroupId);
        const accountInput = document.querySelector('#group-payment-account');
        const account = accountInput.value.trim();
        if (!group || !account) {
            accountInput.reportValidity();
            return;
        }
        group.paymentMethods.push({
            method: document.querySelector('#group-payment-method').value,
            account
        });
        saveState();
        renderGroupPayments(group);
        accountInput.value = '';
        showToast('Group payment method added');
    });

    document.querySelector('#delete-group-button').addEventListener('click', () => {
        const group = state.groups.find((item) => item.id === activeGroupId);
        if (!group || !window.confirm(`Delete "${group.name}" and its group wallet data?`)) return;
        state.groups = state.groups.filter((item) => item.id !== activeGroupId);
        activeGroupId = null;
        saveState();
        renderGroups();
        renderInviteGroupOptions();
        document.querySelector('#group-detail').hidden = true;
        document.querySelector('#group-settings-modal').hidden = true;
        document.querySelector('.content-grid').hidden = false;
        document.querySelector('.moneycard').hidden = false;
        showToast('Group deleted');
    });

    createGroupButton.addEventListener('click', () => {
        createGroupForm.hidden = false;
        createGroupButton.hidden = true;
        groupNameInput.focus();
    });

    cancelGroupButton.addEventListener('click', () => {
        createGroupForm.hidden = true;
        createGroupButton.hidden = false;
        createGroupForm.reset();
    });

    createGroupForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const name = groupNameInput.value.trim();
        if (!name) {
            groupNameInput.reportValidity();
            return;
        }

        state.groups.push({
            id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
            name,
            target: 0,
            amount: 0,
            icon: defaultGroupIcon,
            theme: 'violet',
            members: [],
            paymentMethods: [],
            messages: []
        });
        saveState();
        renderGroups();
        renderInviteGroupOptions();
        createGroupForm.reset();
        createGroupForm.hidden = true;
        createGroupButton.hidden = false;
        showToast(`"${name}" group created`);
    });

    inviteForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const email = inviteEmail.value.trim().toLowerCase();
        if (!inviteEmail.checkValidity()) {
            inviteEmail.reportValidity();
            return;
        }

        const group = state.groups.find((item) => item.id === document.querySelector('#invite-group').value);
        sendInvitation(email, group);
        inviteEmail.value = '';
    });

    document.querySelector('#open-group-invite').addEventListener('click', () => {
        const form = document.querySelector('#group-invite-form');
        form.hidden = !form.hidden;
        if (!form.hidden) document.querySelector('#group-invite-email').focus();
    });

    document.querySelector('#group-invite-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const input = document.querySelector('#group-invite-email');
        const email = input.value.trim().toLowerCase();
        const group = state.groups.find((item) => item.id === activeGroupId);
        if (!group || !input.checkValidity()) {
            input.reportValidity();
            return;
        }
        sendInvitation(email, group);
        input.value = '';
    });

    const profileButton = document.querySelector('#profile-button');
    const profileMenu = document.querySelector('#profile-menu');

    profileButton.addEventListener('click', () => {
        const isOpen = !profileMenu.hidden;
        profileMenu.hidden = isOpen;
        profileButton.setAttribute('aria-expanded', String(!isOpen));
    });

    document.querySelectorAll('[data-profile-action]').forEach((button) => {
        button.addEventListener('click', () => {
            profileMenu.hidden = true;
            profileButton.setAttribute('aria-expanded', 'false');
            if (button.dataset.profileAction === 'icon') {
                openIconGallery('profile');
                return;
            }
            const modalId = button.dataset.profileAction === 'settings'
                ? 'settings-modal'
                : 'payments-modal';
            document.querySelector(`#${modalId}`).hidden = false;
        });
    });

    document.addEventListener('click', (event) => {
        if (!event.target.closest('.profile-wrap')) {
            profileMenu.hidden = true;
            profileButton.setAttribute('aria-expanded', 'false');
        }
    });

    document.querySelectorAll('[data-close-modal]').forEach((button) => {
        button.addEventListener('click', () => {
            document.querySelector(`#${button.dataset.closeModal}`).hidden = true;
        });
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
        backdrop.addEventListener('click', (event) => {
            if (event.target === backdrop) backdrop.hidden = true;
        });
    });

    document.querySelector('#settings-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const newDisplayName = document.querySelector('#display-name').value.trim();
        if (newDisplayName) {
            displayName = newDisplayName;
            document.querySelector('.profile-name').textContent = displayName;
            localStorage.setItem('splitmate-display-name', displayName);
            showToast('Settings saved');
        }
        document.querySelector('#settings-modal').hidden = true;
    });

    const savedDisplayName = localStorage.getItem('splitmate-display-name');
    if (savedDisplayName) {
        document.querySelector('#display-name').value = savedDisplayName;
        document.querySelector('.profile-name').textContent = savedDisplayName;
    }
    renderProfileIcon();

    document.querySelector('#payment-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const method = document.querySelector('#payment-method').value;
        const account = document.querySelector('#payment-account').value.trim();
        if (!account) {
            document.querySelector('#payment-account').reportValidity();
            return;
        }

        const savedPayment = { method, account };
        localStorage.setItem('splitmate-payment', JSON.stringify(savedPayment));
        renderSavedPayment();
        showToast('Payment method saved');
    });

    function renderSavedPayment() {
        const savedPayment = JSON.parse(localStorage.getItem('splitmate-payment') || 'null');
        const savedPaymentElement = document.querySelector('#saved-payment');
        if (!savedPayment) {
            savedPaymentElement.hidden = true;
            return;
        }
        savedPaymentElement.hidden = false;
        savedPaymentElement.textContent = `${savedPayment.method}: ${savedPayment.account}`;
    }

    renderSavedPayment();

    document.querySelector('#back-to-dashboard').addEventListener('click', () => {
        document.querySelector('#group-detail').hidden = true;
        document.querySelector('#group-settings-modal').hidden = true;
        document.querySelector('.content-grid').hidden = false;
        document.querySelector('.moneycard').hidden = false;
        document.querySelector('#chat-panel').hidden = true;
        document.querySelector('#group-settings-button').hidden = true;
        document.querySelector('#profile-button').hidden = false;
    });

    function openChat(memberName) {
        const group = state.groups.find((item) => item.id === activeGroupId);
        if (!group) return;
        const chatPanel = document.querySelector('#chat-panel');
        chatPanel.hidden = false;
        activeConversation = memberName || 'group';
        chatPanel.querySelector('.chat-heading strong').textContent = activeConversation === 'group'
            ? 'Group chat'
            : `Chat with ${activeConversation}`;
        document.querySelector('#chat-context').textContent = `In ${group.name}`;
        renderChatMessages(group);
        document.querySelector('#chat-input').focus();
    }

    document.querySelector('#group-chat-button').addEventListener('click', () => {
        openChat(null);
    });

    document.querySelector('#detail-group-icon-button').addEventListener('click', () => {
        if (activeGroupId) openIconGallery('group', activeGroupId);
    });

    document.querySelector('#group-settings-button').addEventListener('click', () => {
        const group = state.groups.find((item) => item.id === activeGroupId);
        if (!group) return;
        document.querySelector('#group-settings-title').textContent = `${group.name} settings`;
        document.querySelector('#group-settings-modal').hidden = false;
    });

    document.querySelector('#chat-close').addEventListener('click', () => {
        document.querySelector('#chat-panel').hidden = true;
    });

    document.querySelector('#chat-form').addEventListener('submit', (event) => {
        event.preventDefault();
        const input = document.querySelector('#chat-input');
        const message = input.value.trim();
        if (!message) return;

        const group = state.groups.find((item) => item.id === activeGroupId);
        if (!group) return;
        group.messages.push({
            sender: displayName,
            text: message,
            recipient: activeConversation === 'group' ? '' : activeConversation,
            sentAt: new Date().toISOString()
        });
        saveState();
        renderChatMessages(group);
        input.value = '';
    });

    renderWallet();
    renderGroups();
    renderInvites();
    renderInviteGroupOptions();
    renderProfileIcon();
});
