/**
 * Đồng bộ dữ liệu 2 máy thời gian thực & miễn phí 100% qua Firebase Realtime Database (REST + SSE)
 * Hỗ trợ: Link kết nối 1 chạm cho Máy 2 + Sao lưu / Khôi phục file .json khi không có mạng
 */

const SYNC_CONFIG_KEY = 'edumanager_sync_config';
const SYNC_DEVICE_KEY = 'edumanager_device_id';
const SYNC_LAST_TIME_KEY = 'edumanager_sync_last_time';

let syncEventSource = null;
let syncPollTimer = null;
let syncPushTimer = null;
let lastKnownCloudTimestamp = 0;
let currentSyncState = 'off'; // off | connecting | synced | pushing | error

function getDeviceId() {
    let id = localStorage.getItem(SYNC_DEVICE_KEY);
    if (!id) {
        id = 'dev_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
        localStorage.setItem(SYNC_DEVICE_KEY, id);
    }
    return id;
}

function getSyncConfig() {
    try {
        const cfg = JSON.parse(localStorage.getItem(SYNC_CONFIG_KEY));
        if (cfg && cfg.dbUrl && cfg.roomCode) return cfg;
        return null;
    } catch {
        return null;
    }
}

function saveSyncConfig(cfg) {
    if (!cfg) {
        localStorage.removeItem(SYNC_CONFIG_KEY);
    } else {
        localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify({
            dbUrl: normalizeFirebaseUrl(cfg.dbUrl),
            roomCode: sanitizeRoomCode(cfg.roomCode)
        }));
    }
}

function normalizeFirebaseUrl(url) {
    let u = String(url || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    return u.replace(/\/+$/, '');
}

function sanitizeRoomCode(code) {
    return String(code || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
}

function getRoomEndpoint(cfg) {
    return `${normalizeFirebaseUrl(cfg.dbUrl)}/rooms/${sanitizeRoomCode(cfg.roomCode)}.json`;
}

function getRoomTimestampEndpoint(cfg) {
    return `${normalizeFirebaseUrl(cfg.dbUrl)}/rooms/${sanitizeRoomCode(cfg.roomCode)}/updatedAt.json`;
}

function formatSyncClock(ts) {
    if (!ts) return 'Chưa đồng bộ';
    const d = new Date(ts);
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} (${pad(d.getDate())}/${pad(d.getMonth() + 1)})`;
}

function setSyncState(state, detailMsg = '') {
    currentSyncState = state;
    const dot = document.getElementById('sync-status-dot');
    const label = document.getElementById('sync-status-label');
    const banner = document.getElementById('sync-modal-status-banner');
    const cfg = getSyncConfig();
    const lastTs = Number(localStorage.getItem(SYNC_LAST_TIME_KEY)) || 0;

    if (dot) {
        dot.className = 'w-2 h-2 rounded-full inline-block shrink-0';
        if (state === 'synced') dot.classList.add('bg-emerald-300', 'sync-dot-live');
        else if (state === 'connecting' || state === 'pushing') dot.classList.add('bg-amber-300', 'animate-pulse');
        else if (state === 'error') dot.classList.add('bg-rose-400');
        else dot.classList.add('bg-slate-300/70');
    }

    if (label) {
        if (state === 'synced') label.innerText = 'Đã Đồng Bộ';
        else if (state === 'connecting' || state === 'pushing') label.innerText = 'Đang Lưu...';
        else if (state === 'error') label.innerText = 'Lỗi Đồng Bộ';
        else label.innerText = 'Đồng Bộ';
    }

    if (banner) {
        if (state === 'synced' && cfg) {
            banner.className = 'p-3.5 rounded-xl border bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-xs';
            banner.innerHTML = `
                <div class="flex items-center justify-between gap-2">
                    <span class="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                        <i class="fa-solid fa-cloud-check"></i> Đang đồng bộ trực tiếp — Phòng: <code class="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900 font-mono">${escapeHtml(cfg.roomCode)}</code>
                    </span>
                    <span class="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono">${formatSyncClock(lastTs)}</span>
                </div>
                <p class="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-1">Mọi thay đổi (học sinh, điểm danh, giảm trừ, nhận xét, QR) sẽ tự đồng bộ 2 chiều giữa các máy.</p>
            `;
        } else if (state === 'error') {
            banner.className = 'p-3.5 rounded-xl border bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-xs';
            banner.innerHTML = `
                <div class="font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                    <i class="fa-solid fa-triangle-exclamation"></i> Không kết nối được Firebase
                </div>
                <p class="text-[11px] text-rose-600 dark:text-rose-300/90 mt-1">${escapeHtml(detailMsg || 'Kiểm tra lại Link Firebase, mạng Internet hoặc mục Rules trong Firebase Console.')}</p>
            `;
        } else if (state === 'connecting' || state === 'pushing') {
            banner.className = 'p-3.5 rounded-xl border bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-xs';
            banner.innerHTML = `
                <div class="font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                    <i class="fa-solid fa-rotate fa-spin"></i> Đang đồng bộ dữ liệu...
                </div>
            `;
        } else {
            banner.className = 'p-3.5 rounded-xl border bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-xs';
            banner.innerHTML = `
                <div class="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <i class="fa-solid fa-laptop text-slate-400"></i> Hiện chỉ lưu trên trình duyệt máy này (Chưa bật đồng bộ)
                </div>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Kết nối Firebase miễn phí bên dưới để 2 máy tự cập nhật dữ liệu cho nhau theo thời gian thực.</p>
            `;
        }
    }
}

function collectLocalBundle() {
    return {
        version: 12,
        students: getStudents(),
        attendance: getAttendanceRecords(),
        reviews: getReviews(),
        settings: getSettings(),
        updatedAt: Date.now(),
        updatedBy: getDeviceId()
    };
}

function refreshAllViewsAfterSync() {
    applyThemeSettings();
    renderClassFilters();
    renderStudentList();
    renderTuitionStats();
    renderTimetable();
    renderReviews();
}

function applyRemoteBundle(data, silent = false) {
    if (!data || typeof data !== 'object') return false;
    const remoteTs = Number(data.updatedAt) || Date.now();
    if (remoteTs <= lastKnownCloudTimestamp) return false;
    lastKnownCloudTimestamp = remoteTs;

    // Firebase không lưu mảng rỗng ([]), nên khi đọc về nếu thiếu trường mảng ta gán []
    const students = Array.isArray(data.students) ? data.students.filter(Boolean) : [];
    const attendance = Array.isArray(data.attendance) ? data.attendance.filter(Boolean) : [];
    const reviews = Array.isArray(data.reviews) ? data.reviews.filter(Boolean) : [];

    saveStudents(students, true);
    saveAttendanceRecords(attendance, true);
    saveReviews(reviews, true);
    if (data.settings && typeof data.settings === 'object') {
        saveSettings({ ...getDefaultSettings(), ...data.settings }, true);
    }

    localStorage.setItem(SYNC_LAST_TIME_KEY, String(Date.now()));
    refreshAllViewsAfterSync();
    setSyncState('synced');

    if (!silent) {
        showToast('Đã tự động cập nhật dữ liệu mới từ máy kia!', 'info');
    }
    return true;
}

function scheduleCloudPush() {
    const cfg = getSyncConfig();
    if (!cfg) return;
    clearTimeout(syncPushTimer);
    setSyncState('pushing');
    syncPushTimer = setTimeout(() => {
        pushLocalToCloud(true);
    }, 450);
}

async function pushLocalToCloud(silent = false) {
    const cfg = getSyncConfig();
    if (!cfg) {
        if (!silent) showToast('Bạn chưa thiết lập kết nối đồng bộ!', 'warning');
        return false;
    }

    const bundle = collectLocalBundle();
    lastKnownCloudTimestamp = bundle.updatedAt;
    setSyncState('pushing');

    try {
        const res = await fetch(getRoomEndpoint(cfg), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bundle)
        });
        if (!res.ok) {
            const msg = res.status === 401 || res.status === 403
                ? 'Firebase từ chối quyền ghi (401/403). Vui lòng cập nhật mục Rules trong Firebase Console!'
                : `Lỗi kết nối Firebase (HTTP ${res.status})`;
            throw new Error(msg);
        }
        localStorage.setItem(SYNC_LAST_TIME_KEY, String(Date.now()));
        setSyncState('synced');
        if (!silent) showToast('Đã đẩy toàn bộ dữ liệu máy này lên đám mây!', 'success');
        return true;
    } catch (err) {
        console.error('Lỗi đẩy đồng bộ:', err);
        setSyncState('error', err.message);
        if (!silent) showToast(err.message || 'Không thể đồng bộ lên Firebase!', 'error');
        return false;
    }
}

async function pullCloudToLocal(silent = false, forceApply = false) {
    const cfg = getSyncConfig();
    if (!cfg) {
        if (!silent) showToast('Bạn chưa thiết lập kết nối đồng bộ!', 'warning');
        return null;
    }

    setSyncState('connecting');
    try {
        const res = await fetch(getRoomEndpoint(cfg), { cache: 'no-store' });
        if (!res.ok) {
            const msg = res.status === 401 || res.status === 403
                ? 'Firebase từ chối quyền đọc (401/403). Vui lòng kiểm tra mục Rules!'
                : `Không tải được dữ liệu (HTTP ${res.status})`;
            throw new Error(msg);
        }
        const data = await res.json();
        if (data && typeof data === 'object') {
            if (forceApply) lastKnownCloudTimestamp = 0;
            applyRemoteBundle(data, silent);
            if (!silent) showToast('Đã tải dữ liệu mới nhất từ đám mây!', 'success');
        } else {
            setSyncState('synced');
            if (!silent) showToast('Phòng này chưa có dữ liệu trên đám mây. Hãy bấm "Đẩy máy này lên"!', 'info');
        }
        return data;
    } catch (err) {
        console.error('Lỗi tải đồng bộ:', err);
        setSyncState('error', err.message);
        if (!silent) showToast(err.message || 'Không tải được dữ liệu từ Firebase!', 'error');
        return null;
    }
}

function stopRealtimeSync() {
    if (syncEventSource) {
        syncEventSource.close();
        syncEventSource = null;
    }
    if (syncPollTimer) {
        clearInterval(syncPollTimer);
        syncPollTimer = null;
    }
}

function startRealtimeSync() {
    stopRealtimeSync();
    const cfg = getSyncConfig();
    if (!cfg) {
        setSyncState('off');
        return;
    }

    const endpoint = getRoomEndpoint(cfg);

    // 1. SSE thời gian thực (Firebase RTDB hỗ trợ chuẩn EventSource không cần SDK)
    try {
        syncEventSource = new EventSource(endpoint);
        syncEventSource.addEventListener('put', (e) => {
            try {
                const payload = JSON.parse(e.data);
                if (!payload) return;
                if (payload.path === '/' && payload.data && typeof payload.data === 'object') {
                    if (payload.data.updatedBy !== getDeviceId()) {
                        applyRemoteBundle(payload.data, false);
                    } else {
                        lastKnownCloudTimestamp = Math.max(lastKnownCloudTimestamp, Number(payload.data.updatedAt) || 0);
                        setSyncState('synced');
                    }
                } else if (payload.path && payload.path !== '/') {
                    // Có thay đổi nhánh con → kéo lại bản đầy đủ
                    pullCloudToLocal(false, true);
                }
            } catch (err) {
                console.error('Lỗi đọc sự kiện đồng bộ:', err);
            }
        });
        syncEventSource.onerror = () => {
            // Trình duyệt sẽ tự nối lại SSE; polling 8 giây bên dưới vẫn đảm bảo an toàn
        };
    } catch (err) {
        console.warn('Trình duyệt không hỗ trợ SSE, chuyển sang chế độ kiểm tra định kỳ:', err);
    }

    // 2. Dự phòng kiểm tra nhẹ mỗi 8 giây (chỉ tải 1 số timestamp rất nhẹ)
    syncPollTimer = setInterval(async () => {
        const activeCfg = getSyncConfig();
        if (!activeCfg) return;
        try {
            const res = await fetch(getRoomTimestampEndpoint(activeCfg), { cache: 'no-store' });
            if (!res.ok) return;
            const remoteTs = Number(await res.json()) || 0;
            if (remoteTs > lastKnownCloudTimestamp) {
                await pullCloudToLocal(false, false);
            }
        } catch {
            // Bỏ qua lỗi mạng tạm thời
        }
    }, 8000);
}

// ---------------- GIAO DIỆN HỘP THOẠI ĐỒNG BỘ & LINK 1 CHẠM CHO MÁY 2 ----------------

function updateDevice2LinkBox() {
    const box = document.getElementById('sync-device2-box');
    const linkInput = document.getElementById('sync-device2-link');
    const disconnectBtn = document.getElementById('btn-sync-disconnect');
    const manualBtns = document.getElementById('sync-manual-actions');
    const cfg = getSyncConfig();

    if (cfg) {
        const link = generateDevice2SyncLink();
        if (linkInput) linkInput.value = link;
        if (box) box.classList.remove('hidden');
        if (disconnectBtn) disconnectBtn.classList.remove('hidden');
        if (manualBtns) manualBtns.classList.remove('hidden');
    } else {
        if (box) box.classList.add('hidden');
        if (disconnectBtn) disconnectBtn.classList.add('hidden');
        if (manualBtns) manualBtns.classList.add('hidden');
    }
}

function openSyncModal() {
    const cfg = getSyncConfig();
    const urlInput = document.getElementById('sync-firebase-url');
    const roomInput = document.getElementById('sync-room-code');

    if (urlInput) urlInput.value = cfg ? cfg.dbUrl : '';
    if (roomInput) roomInput.value = cfg ? cfg.roomCode : 'lop-hoc-nguyen-diu';

    setSyncState(cfg ? (currentSyncState === 'off' ? 'synced' : currentSyncState) : 'off');
    updateDevice2LinkBox();
    openModal('modal-sync');
}

async function handleConnectSync(event) {
    event.preventDefault();
    const rawUrl = document.getElementById('sync-firebase-url').value.trim();
    const rawRoom = document.getElementById('sync-room-code').value.trim();

    const dbUrl = normalizeFirebaseUrl(rawUrl);
    const roomCode = sanitizeRoomCode(rawRoom);

    if (!dbUrl || !dbUrl.includes('firebase')) {
        showToast('Link Firebase không đúng định dạng (VD: https://ten-du-an.firebasedatabase.app)', 'warning');
        return;
    }
    if (!roomCode || roomCode.length < 3) {
        showToast('Mã phòng cần ít nhất 3 ký tự (chữ không dấu, số, dấu gạch ngang)', 'warning');
        return;
    }

    const cfg = { dbUrl, roomCode };
    saveSyncConfig(cfg);
    setSyncState('connecting');

    // Kiểm tra xem trên mây đã có dữ liệu cho phòng này chưa
    try {
        const res = await fetch(getRoomEndpoint(cfg), { cache: 'no-store' });
        if (!res.ok) {
            const msg = res.status === 401 || res.status === 403
                ? 'Firebase từ chối truy cập (401/403). Hãy kiểm tra mục Rules ở phần hướng dẫn bên dưới!'
                : `Không kết nối được Firebase (HTTP ${res.status})`;
            throw new Error(msg);
        }
        const existingData = await res.json();

        if (existingData && typeof existingData === 'object' && Array.isArray(existingData.students)) {
            const takeCloud = confirm(
                `Phòng "${roomCode}" đã có sẵn dữ liệu trên đám mây (${existingData.students.length} học sinh).\n\n` +
                `• Bấm [OK] để TẢI dữ liệu từ đám mây về máy này (khuyên dùng cho Máy 2).\n` +
                `• Bấm [Cancel / Hủy] để GIỮ dữ liệu máy này và GHI ĐÈ lên đám mây (dùng cho Máy 1).`
            );
            if (takeCloud) {
                lastKnownCloudTimestamp = 0;
                applyRemoteBundle(existingData, true);
                showToast('Đã kết nối & tải toàn bộ dữ liệu từ đám mây!', 'success');
            } else {
                await pushLocalToCloud(true);
                showToast('Đã kết nối & đẩy dữ liệu máy này làm bản chuẩn!', 'success');
            }
        } else {
            // Phòng còn trống → đẩy dữ liệu máy này lên làm chuẩn
            const ok = await pushLocalToCloud(true);
            if (!ok) return;
            showToast('Đã bật đồng bộ thành công! Bạn có thể gửi Link cho Máy 2.', 'success');
        }

        startRealtimeSync();
        updateDevice2LinkBox();
    } catch (err) {
        console.error('Lỗi thiết lập đồng bộ:', err);
        setSyncState('error', err.message);
        showToast(err.message || 'Không kết nối được Firebase!', 'error');
    }
}

function disconnectCloudSync() {
    if (!confirm('Ngắt kết nối đồng bộ trên máy này? (Dữ liệu đang có trên máy vẫn được giữ nguyên)')) return;
    stopRealtimeSync();
    saveSyncConfig(null);
    lastKnownCloudTimestamp = 0;
    setSyncState('off');
    updateDevice2LinkBox();
    showToast('Đã ngắt kết nối đồng bộ', 'info');
}

function generateDevice2SyncLink() {
    const cfg = getSyncConfig();
    if (!cfg) return '';
    const jsonStr = JSON.stringify({ dbUrl: cfg.dbUrl, roomCode: cfg.roomCode });
    const bytes = new TextEncoder().encode(jsonStr);
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    const token = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const base = window.location.origin + window.location.pathname;
    return `${base}?sync=${encodeURIComponent(token)}`;
}

function decodeSyncToken(token) {
    let b64 = token.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    const jsonStr = new TextDecoder().decode(bytes);
    return JSON.parse(jsonStr);
}

function copyDevice2SyncLink() {
    const link = generateDevice2SyncLink();
    if (!link) {
        showToast('Hãy kết nối đồng bộ trước khi tạo link cho Máy 2!', 'warning');
        return;
    }
    navigator.clipboard.writeText(link).then(() => {
        showToast('Đã sao chép Link đồng bộ! Gửi link này qua Zalo cho Máy 2 mở là xong.', 'success');
    }).catch(() => {
        const input = document.getElementById('sync-device2-link');
        if (input) {
            input.select();
            document.execCommand('copy');
            showToast('Đã sao chép Link đồng bộ cho Máy 2!', 'success');
        }
    });
}

function copyFirebaseRules() {
    const rules = `{
  "rules": {
    "rooms": {
      "$roomId": {
        ".read": true,
        ".write": true
      }
    }
  }
}`;
    navigator.clipboard.writeText(rules).then(() => {
        showToast('Đã sao chép đoạn Rules Firebase!', 'success');
    });
}

async function initCloudSync() {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('sync');

    if (token) {
        try {
            const cfg = decodeSyncToken(token);
            if (cfg && cfg.dbUrl && cfg.roomCode) {
                saveSyncConfig(cfg);
                // Xóa tham số ?sync=... trên thanh địa chỉ cho gọn & bảo mật
                window.history.replaceState({}, document.title, window.location.pathname);
                const data = await pullCloudToLocal(true, true);
                startRealtimeSync();
                showToast(
                    data ? 'Đã kết nối tự động & tải toàn bộ dữ liệu từ Máy 1!' : 'Đã kết nối phòng đồng bộ thành công!',
                    'success'
                );
                return;
            }
        } catch (err) {
            console.error('Link đồng bộ không hợp lệ:', err);
            showToast('Link đồng bộ không hợp lệ hoặc bị cắt thiếu ký tự!', 'error');
        }
    }

    const existingCfg = getSyncConfig();
    if (existingCfg) {
        await pullCloudToLocal(true, false);
        startRealtimeSync();
    } else {
        setSyncState('off');
    }
}

// ---------------- SAO LƯU & KHÔI PHỤC NHANH BẰNG FILE JSON (KHÔNG CẦN FIREBASE) ----------------

function exportDataBackupJson() {
    const bundle = collectLocalBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SaoLuu_LopHoc_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Đã xuất file sao lưu (.json)! Bạn có thể gửi file này sang máy khác.', 'success');
}

function importDataBackupJson(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if (!data || typeof data !== 'object' || (!Array.isArray(data.students) && !Array.isArray(data.reviews))) {
                throw new Error('Cấu trúc file không đúng');
            }
            if (!confirm('Khôi phục dữ liệu từ file sao lưu sẽ thay thế dữ liệu hiện tại trên máy này. Tiếp tục?')) {
                event.target.value = '';
                return;
            }
            lastKnownCloudTimestamp = 0;
            applyRemoteBundle({ ...data, updatedAt: Date.now() }, true);
            scheduleCloudPush();
            showToast('Đã khôi phục toàn bộ dữ liệu từ file sao lưu!', 'success');
        } catch (err) {
            console.error(err);
            showToast('File sao lưu không hợp lệ!', 'error');
        } finally {
            event.target.value = '';
        }
    };
    reader.readAsText(file);
}
