import { APP_CONFIG } from './app-config.js';

const CFG = APP_CONFIG;
let currentUser = null;
let userCredits = 0;
let selectedTemplateUrl = '';
let selectedTemplateName = '';
let ordersUnsub = null;
let templateItems = [];
let pendingTemplate = null;

const $ = (id) => document.getElementById(id);

export async function initApp() {
    applyBrand();
    $('order-cost').textContent = String(CFG.videoCostCredits ?? 1);

    bindUI();
    renderPackages();
    await loadTemplates();

    const { onAuthStateChanged, auth } = window.fb;
    onAuthStateChanged(auth, (user) => {
        if (user) onLoggedIn(user);
        else {
            // Không bắt user bấm đăng nhập: tự tạo phiên ẩn danh để lưu đơn/số dư.
            ensureAnonymousSession();
        }
    });
}

async function ensureAnonymousSession() {
    const { auth, signInAnonymously } = window.fb;
    try {
        await signInAnonymously(auth);
    } catch (e) {
        // Nếu anonymous auth chưa bật trong Firebase Console → sẽ lỗi ở đây.
        toast('Chưa bật Anonymous Auth (Firebase).');
        onLoggedOut();
    }
}

function applyBrand() {
    const b = CFG.brand || {};
    if (b.name) {
        document.title = `${b.name} — embenhay.cloud`;
        $('brand-title').textContent = b.name;
    }
    if (b.tagline) $('hero-desc').textContent = b.tagline;
    if (b.domain) {
        const el = document.querySelector('.logo-domain');
        if (el) el.textContent = b.domain;
    }
}

function bindUI() {
    $('logo-home').onclick = (e) => { e.preventDefault(); showView('home'); };
    $('btn-topup').onclick = openTopup;
    $('btn-copy-code').onclick = copyTransferCode;
    $('btn-qr-back').onclick = () => { showView('home'); openTopup(); };
    $('btn-qr-done').onclick = () => showView('home');

    document.querySelectorAll('[data-nav]').forEach((el) => {
        el.onclick = () => showView(el.dataset.nav);
    });

    $('sheet-close').onclick = closeCreateSheet;
    $('create-overlay').onclick = closeCreateSheet;
    $('topup-close').onclick = closeTopup;
    $('topup-overlay').onclick = closeTopup;

    $('baby-photo').onchange = previewPhoto;
    $('upload-zone').onclick = (e) => {
        if (e.target.id !== 'baby-photo') $('baby-photo').click();
    };
    $('create-form').onsubmit = submitOrder;
}

function showView(name) {
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    const map = { home: 'view-home', orders: 'view-orders', qr: 'view-qr' };
    $(map[name] || 'view-home')?.classList.add('active');

    document.body.classList.toggle('hide-bottom-nav', name === 'qr');

    document.querySelectorAll('.nav-item').forEach((n) => {
        n.classList.toggle('active', n.dataset.nav === name);
    });

    if (name === 'orders') {
        if (!currentUser) ensureAnonymousSession();
        subscribeOrders();
    }
}

async function login() {
    // Không cần đăng nhập nữa — app dùng Anonymous Auth ở nền.
    toast('Không cần đăng nhập. Mẹ cứ chọn mẫu và tạo video nhé!');
}

async function logout() {
    // Không logout (giữ phiên ẩn danh) để đơn/số dư không bị tách.
}

function onLoggedIn(user) {
    currentUser = user;
    // UI chỉ hiển thị số dư VNĐ + nút nạp (header đã luôn hiện).

    ensureUserDoc(user).then(() => subscribeUserCoins(user.uid));

    if (pendingTemplate) {
        const t = pendingTemplate;
        pendingTemplate = null;
        openCreateSheet(t);
    }
}

function onLoggedOut() {
    currentUser = null;
    userCredits = 0;
    showView('home');
}

async function ensureUserDoc(user) {
    const { db, doc, getDoc, setDoc, serverTimestamp } = window.fb;
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
        await setDoc(ref, {
            email: user.email || '',
            displayName: user.displayName || (user.isAnonymous ? 'Mẹ (khách)' : 'Mẹ'),
            credits: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        });
    }
}

function subscribeUserCoins(uid) {
    const { db, doc, onSnapshot } = window.fb;
    onSnapshot(doc(db, 'users', uid), (snap) => {
        userCredits = snap.exists() ? parseInt(snap.data().credits || 0, 10) : 0;
        $('coin-balance').textContent = `${userCredits} video`;
    });
}

function subscribeOrders() {
    if (!currentUser) return;
    if (ordersUnsub) ordersUnsub();

    const { db, collection, query, where, orderBy, limit, onSnapshot } = window.fb;
    const q = query(
        collection(db, 'orders'),
        where('userId', '==', currentUser.uid),
        orderBy('createdAt', 'desc'),
        limit(30)
    );

    ordersUnsub = onSnapshot(q, (snap) => {
        const list = $('orders-list');
        if (snap.empty) {
            list.innerHTML = '<p class="empty">Chưa có video. Về trang Mẫu video để tạo nhé!</p>';
            return;
        }
        list.innerHTML = snap.docs.map((d) => renderOrderCard(d.id, d.data())).join('');
    }, () => {
        $('orders-list').innerHTML = '<p class="empty">Không tải được danh sách.</p>';
    });
}

function renderOrderCard(id, d) {
    const status = d.status || 'pending';
    const labels = {
        pending: 'Đang chờ',
        processing: 'Đang làm',
        completed: 'Xong rồi',
        failed: 'Lỗi'
    };
    const date = d.createdAt?.toDate?.()
        ? d.createdAt.toDate().toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
        : '';
    let extra = '';
    if (status === 'completed' && d.resultLink) {
        extra = `<a href="${d.resultLink}" target="_blank" rel="noopener" class="order-download">⬇ Tải video về</a>`;
    }
    return `
        <article class="order-card">
            <span class="status status-${status}">${labels[status] || status}</span>
            <p class="order-meta"><strong>#${id.slice(-6).toUpperCase()}</strong>${date ? ' · ' + date : ''}</p>
            ${extra}
        </article>`;
}

/* --- Danh sách video trang chủ --- */
async function loadTemplates() {
    $('home-loading').classList.remove('hidden');
    $('home-video-list').hidden = true;
    $('home-empty').classList.add('hidden');

    let items = CFG.sampleVideos || [];

    const templatesUrl = CFG.r2?.templatesJsonUrl
        || 'https://pub-4496e76c4ba34c28980998855e485fbd.r2.dev/api/template.json';

    if (!items.length) {
        try {
            let res = await fetch('/api/templates').catch(() => null);
            if (!res || !res.ok) {
                res = await fetch(templatesUrl);
            }
            if (res && res.ok) {
                const raw = await res.json();
                items = (raw || []).map(parseTemplateItem).filter((x) => x.url);
            }
        } catch (e) {
            console.warn('[Templates] load failed:', e);
        }
    } else {
        items = items.map((t) => ({
            id: t.id || t.title,
            title: t.title || 'Mẫu video',
            url: t.url,
            thumb: t.thumb || ''
        }));
    }

    $('home-loading').classList.add('hidden');
    templateItems = items;

    if (!items.length) {
        $('home-empty').classList.remove('hidden');
        return;
    }

    const list = $('home-video-list');
    list.hidden = false;
    list.innerHTML = items.map((t, i) => renderVideoCard(t, i)).join('');

    list.querySelectorAll('.video-card').forEach((card) => {
        card.onclick = () => {
            const t = templateItems[parseInt(card.dataset.index, 10)];
            if (t) onVideoCardTap(t);
        };
    });
}

function parseTemplateItem(item) {
    const v = item.medias?.find((m) => m.contentType === 'video/mp4');
    const img = item.medias?.find((m) => m.contentType?.startsWith('image/'));
    return {
        id: item.id,
        title: (v?.name || item.id).replace(/\.\w+$/, '').replace(/[_-]/g, ' '),
        url: v?.url || '',
        thumb: img?.thumbUrl || img?.url || ''
    };
}

function renderVideoCard(t, index) {
    const media = t.thumb
        ? `<img src="${t.thumb}" alt="" loading="lazy" decoding="async">`
        : `<video src="${t.url}" muted playsinline preload="metadata" poster=""></video>`;
    return `
        <button type="button" class="video-card" data-index="${index}">
            <div class="video-card-media">
                ${media}
                <div class="video-card-play"><span>▶</span></div>
            </div>
            <span class="video-card-title">${escapeHtml(t.title)}</span>
        </button>`;
}

function onVideoCardTap(t) {
    selectedTemplateUrl = t.url;
    selectedTemplateName = t.title;
    if (!currentUser) {
        pendingTemplate = t;
        toast('Đăng nhập để tạo video nhé');
        login();
        return;
    }
    openCreateSheet(t);
}

function openCreateSheet(t) {
    $('sheet-title').textContent = t.title;
    const vid = $('sheet-preview-video');
    const img = $('sheet-preview-img');

    if (t.thumb) {
        vid.classList.add('hidden');
        img.classList.remove('hidden');
        img.src = t.thumb;
    } else {
        img.classList.add('hidden');
        vid.classList.remove('hidden');
        vid.src = t.url;
        vid.play().catch(() => {});
    }

    $('baby-photo').value = '';
    $('photo-preview').innerHTML = '';
    $('upload-zone').classList.remove('has-photo');
    document.querySelector('.upload-text').textContent = 'Chạm để chọn ảnh bé / siêu âm';

    $('create-overlay').classList.remove('hidden');
    $('create-sheet').classList.remove('hidden');
    $('create-overlay').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
}

function closeCreateSheet() {
    $('create-overlay').classList.add('hidden');
    $('create-sheet').classList.add('hidden');
    $('create-overlay').setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    const vid = $('sheet-preview-video');
    vid.pause();
    vid.removeAttribute('src');
}

function previewPhoto() {
    const file = $('baby-photo').files[0];
    const box = $('photo-preview');
    const zone = $('upload-zone');
    if (!file) {
        box.innerHTML = '';
        zone.classList.remove('has-photo');
        return;
    }
    const url = URL.createObjectURL(file);
    box.innerHTML = `<img src="${url}" alt="Ảnh bé">`;
    zone.classList.add('has-photo');
    document.querySelector('.upload-text').textContent = 'Chạm để đổi ảnh khác';
}

async function submitOrder(e) {
    e.preventDefault();
    if (!currentUser) return login();

    const costCredits = CFG.videoCostCredits ?? 1;
    if (userCredits < costCredits) {
        toast('Hết lượt tạo video — mẹ nạp gói nhé');
        closeCreateSheet();
        openTopup();
        return;
    }

    const photoFile = $('baby-photo').files[0];
    if (!photoFile) return toast('Chọn ảnh bé trước nhé');

    if (!selectedTemplateUrl) return toast('Chọn lại mẫu video');

    const btn = $('btn-submit-order');
    btn.disabled = true;
    btn.textContent = 'Đang gửi...';

    try {
        const photoUrl = await uploadFile(photoFile, 'characters');
        const { db, collection, addDoc, runTransaction, doc, serverTimestamp } = window.fb;

        await addDoc(collection(db, 'orders'), {
            userId: currentUser.uid,
            userEmail: currentUser.email,
            userName: currentUser.displayName || 'Mẹ',
            characterImageLink: photoUrl,
            referenceVideoLink: selectedTemplateUrl,
            templateTitle: selectedTemplateName,
            serviceType: 'baby-video',
            modelId: '34',
            costCredits,
            status: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        });

        await runTransaction(db, async (tx) => {
            const userRef = doc(db, 'users', currentUser.uid);
            const userSnap = await tx.get(userRef);
            const cur = parseInt(userSnap.data()?.credits || 0, 10);
            if (cur < costCredits) throw new Error('Hết lượt');
            tx.update(userRef, { credits: cur - costCredits, updatedAt: serverTimestamp() });
        });

        closeCreateSheet();
        toast('Đã nhận đơn! Xem tiến độ ở Của tôi 💕');
        showView('orders');
    } catch (err) {
        toast(err.message || 'Lỗi tạo đơn');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Tạo video ngay';
    }
}

async function uploadFile(file, folder) {
    const base = String(CFG.r2?.uploadWorkerUrl || '').replace(/\/$/, '');
    if (!base) throw new Error('Chưa cấu hình upload (app-config.js)');

    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
    const key = `${folder}/${Date.now()}_${safe}`;
    const url = `${base}/?file=${encodeURIComponent(key)}`;

    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file
    });
    if (!res.ok) throw new Error('Upload ảnh thất bại');
    const data = await res.json();
    if (!data.url) throw new Error('Upload không trả URL');
    return data.url;
}

function renderPackages() {
    const list = $('package-list');
    const pkgs = CFG.topupPackages || [];
    list.innerHTML = pkgs.map((p) => `
        <button type="button" class="package-btn ${p.featured ? 'featured' : ''}" data-id="${p.id}">
            <span>${escapeHtml(p.name)} — ${escapeHtml(p.note || (p.credits ? `Được ${p.credits} video` : ''))}</span>
            <strong>${formatVnd(p.amount)}</strong>
        </button>
    `).join('');
    list.querySelectorAll('.package-btn').forEach((btn) => {
        btn.onclick = async () => {
            try {
                await selectPackage(btn.dataset.id);
            } catch (e) {
                toast(e?.message || 'Không chọn được gói');
            }
        };
    });
}

async function openTopup() {
    if (!currentUser) {
        await ensureAnonymousSession();
    }
    if (!currentUser) {
        toast('Đang khởi tạo phiên… thử lại sau 1 giây');
        return;
    }
    $('topup-overlay').classList.remove('hidden');
    $('topup-sheet').classList.remove('hidden');
    $('topup-overlay').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
}

function closeTopup() {
    $('topup-overlay').classList.add('hidden');
    $('topup-sheet').classList.add('hidden');
    $('topup-overlay').setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
}

async function selectPackage(id) {
    const pkg = (CFG.topupPackages || []).find((p) => p.id === id);
    if (!pkg || !currentUser) return;
    toast('Đang tạo mã nạp…');

    try {
        const { db, collection, addDoc, query, where, getDocs, serverTimestamp } = window.fb;
        const randomStr = Math.random().toString(36).substring(2, 8).toUpperCase();
        let transferContent = `NAP ${randomStr}`;

        const pendingQ = query(
            collection(db, 'topups'),
            where('userId', '==', currentUser.uid),
            where('status', '==', 'pending'),
            where('packageId', '==', pkg.id)
        );
        const pending = await getDocs(pendingQ);
        if (!pending.empty) {
            transferContent = pending.docs[0].data().transferContent;
        } else {
            await addDoc(collection(db, 'topups'), {
                userId: currentUser.uid,
                userEmail: currentUser.email,
                userName: currentUser.displayName || 'Mẹ',
                packageId: pkg.id,
                packageName: pkg.name,
                credits: pkg.credits || 0,
                amount: pkg.amount,
                transferContent,
                status: 'pending',
                createdAt: serverTimestamp()
            });
        }

        const bank = CFG.bank || {};
        const accNo = bank.accountNo || '';
        if (!accNo) throw new Error('Chưa cấu hình tài khoản ngân hàng');

        const bankId = bank.bankId || 'OCB';
        const accName = bank.accountName || '';

        closeTopup();

        $('qr-package-name').textContent = `${pkg.name} — ${pkg.note || ''}`;
        $('qr-amount').textContent = formatVnd(pkg.amount);
        $('qr-code').textContent = transferContent;
        $('qr-bank').textContent = `TK: ${bankId} · ${accNo} · ${accName}`;

        const qrImg = $('qr-image');
        if (qrImg) {
            qrImg.src = `https://img.vietqr.io/image/${bankId}-${accNo}-compact2.png?amount=${pkg.amount}&addInfo=${encodeURIComponent(transferContent)}&accountName=${encodeURIComponent(accName)}`;
        }

        showView('qr');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
        console.error('selectPackage error:', e);
        throw e;
    }
}

function copyTransferCode() {
    navigator.clipboard.writeText($('qr-code').textContent).then(() => toast('Đã sao chép'));
}

function formatVnd(n) {
    return new Intl.NumberFormat('vi-VN').format(n) + 'đ';
}

function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 3200);
}

function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
