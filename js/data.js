/**
 * Quản lý dữ liệu LocalStorage, Khởi tạo mặc định, Học phí / Giảm trừ & Hook Đồng bộ
 */
const STORAGE_KEYS = {
    STUDENTS: 'edumanager_students',
    ATTENDANCE: 'edumanager_attendance',
    REVIEWS: 'edumanager_reviews',
    SETTINGS: 'edumanager_settings'
};

const MONEY_THOUSAND_UNIT = 1000;

const DAY_LABELS = {
    'Thu2': 'Thứ 2',
    'Thu3': 'Thứ 3',
    'Thu4': 'Thứ 4',
    'Thu5': 'Thứ 5',
    'Thu6': 'Thứ 6',
    'Thu7': 'Thứ 7',
    'CN': 'Chủ Nhật'
};

const DAY_SHORT_LABELS = {
    'Thu2': 'T2',
    'Thu3': 'T3',
    'Thu4': 'T4',
    'Thu5': 'T5',
    'Thu6': 'T6',
    'Thu7': 'T7',
    'CN': 'CN'
};

/**
 * Thoát ký tự HTML để hiển thị nội dung người dùng an toàn (nhận xét, tên, ghi chú)
 */
function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Chuyển số tiền VNĐ sang số nghìn đồng để hiển thị trong ô nhập có sẵn đuôi ".000 đ"
 */
function vndToThousandInput(vnd) {
    const n = Number(vnd) || 0;
    if (n <= 0) return 0;
    const k = n / MONEY_THOUSAND_UNIT;
    return Number.isInteger(k) ? k : Number(k.toFixed(3));
}

/**
 * Chuyển số người dùng gõ trước ".000 đ" thành VNĐ đầy đủ
 */
function thousandInputToVnd(val) {
    if (val === null || val === undefined || val === '') return 0;
    const cleaned = String(val).replace(/,/g, '.').replace(/\s+/g, '').trim();
    const num = parseFloat(cleaned);
    if (isNaN(num) || num <= 0) return 0;
    return Math.round(num * MONEY_THOUSAND_UNIT);
}

/**
 * Định dạng tiền tệ VNĐ
 */
function formatVnd(amount) {
    return (Number(amount) || 0).toLocaleString('vi-VN') + ' đ';
}

/**
 * Nén ảnh QR tải lên (tối đa 420x420) để đồng bộ giữa 2 máy nhanh và không quá dung lượng
 */
function compressQrImageFile(file, maxSize = 420) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Không đọc được tệp ảnh'));
        reader.onload = (e) => {
            const rawDataUrl = e.target.result;
            const img = new Image();
            img.onerror = () => resolve(rawDataUrl);
            img.onload = () => {
                let w = img.width;
                let h = img.height;
                if (w <= maxSize && h <= maxSize && rawDataUrl.length < 180000) {
                    resolve(rawDataUrl);
                    return;
                }
                const ratio = Math.min(maxSize / w, maxSize / h, 1);
                const cw = Math.max(1, Math.round(w * ratio));
                const ch = Math.max(1, Math.round(h * ratio));
                const canvas = document.createElement('canvas');
                canvas.width = cw;
                canvas.height = ch;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, cw, ch);
                ctx.drawImage(img, 0, 0, cw, ch);
                // Dùng JPEG chất lượng 0.88 cho QR gọn nhẹ (<60KB) mà vẫn cực sắc nét
                resolve(canvas.toDataURL('image/jpeg', 0.88));
            };
            img.src = rawDataUrl;
        };
        reader.readAsDataURL(file);
    });
}

/**
 * Chuẩn hóa danh sách tháng áp dụng giảm trừ (định dạng YYYY-MM, không trùng, đã sắp xếp)
 */
function normalizeDiscountMonths(months) {
    if (!Array.isArray(months)) return [];
    const unique = new Set();
    months.forEach(m => {
        const val = String(m || '').trim();
        if (/^\d{4}-\d{2}$/.test(val)) {
            unique.add(val);
        }
    });
    return Array.from(unique).sort();
}

/**
 * Định dạng gọn danh sách tháng áp dụng giảm trừ để hiển thị trên thẻ / tooltip
 */
function formatDiscountMonthsSummary(student, maxItems = 4) {
    if (!student || student.discountScope !== 'months') {
        return 'Tất cả các tháng';
    }
    const months = normalizeDiscountMonths(student.discountMonths);
    if (months.length === 0) return 'Chưa chọn tháng';

    const byYear = {};
    months.forEach(ym => {
        const [y, m] = ym.split('-');
        if (!byYear[y]) byYear[y] = [];
        byYear[y].push(`T${parseInt(m, 10)}`);
    });

    const years = Object.keys(byYear).sort();
    if (years.length === 1) {
        const y = years[0];
        const list = byYear[y];
        if (list.length <= maxItems) {
            return `${list.join(', ')}/${y}`;
        }
        return `${list.slice(0, maxItems).join(', ')}...+${list.length - maxItems} (${y})`;
    }

    const flat = months.map(ym => {
        const [y, m] = ym.split('-');
        return `T${parseInt(m, 10)}/${y}`;
    });
    if (flat.length <= maxItems) return flat.join(', ');
    return `${flat.slice(0, maxItems).join(', ')} (+${flat.length - maxItems})`;
}

/**
 * Lấy số tiền giảm trừ thực tế của 1 học sinh cho tháng targetMonth ('YYYY-MM')
 */
function getEffectiveDiscountFee(student, targetMonth = null) {
    const rawDiscount = Math.max(0, Number(student && (student.discountFee ?? student.discount)) || 0);
    if (rawDiscount <= 0) return 0;

    const scope = (student && student.discountScope === 'months') ? 'months' : 'all';
    if (scope === 'all' || !targetMonth) return rawDiscount;

    const ym = String(targetMonth).slice(0, 7);
    const months = normalizeDiscountMonths(student && student.discountMonths);
    return months.includes(ym) ? rawDiscount : 0;
}

/**
 * Tính toán học phí của 1 học sinh trong tháng (tự động khấu trừ giảm trừ theo phạm vi tháng)
 */
function calculateStudentTuition(student, attendedCount, targetMonth = null) {
    const count = Math.max(0, Number(attendedCount) || 0);
    const feePerSession = Math.max(0, Number(student && student.feePerSession) || 0);
    const grossFee = count * feePerSession;
    const debtFee = Math.max(0, Number(student && student.debtFee) || 0);
    const rawDiscountFee = Math.max(0, Number(student && (student.discountFee ?? student.discount)) || 0);
    const discountScope = (student && student.discountScope === 'months') ? 'months' : 'all';
    const discountMonths = normalizeDiscountMonths(student && student.discountMonths);
    const discountFee = getEffectiveDiscountFee(student, targetMonth);
    const paidAmount = Math.max(0, Number(student && student.paidAmount) || 0);
    const totalBeforeDiscount = grossFee + debtFee;
    const appliedDiscount = Math.min(discountFee, totalBeforeDiscount);
    const netFee = Math.max(0, totalBeforeDiscount - discountFee);
    const remainingFee = Math.max(0, netFee - paidAmount);

    return {
        count,
        feePerSession,
        grossFee,
        debtFee,
        rawDiscountFee,
        discountScope,
        discountMonths,
        discountFee,
        appliedDiscount,
        totalBeforeDiscount,
        netFee,
        paidAmount,
        remainingFee
    };
}

function getDefaultSettings() {
    return {
        centerName: 'LỚP HỌC NGUYỄN DỊU',
        websiteName: 'Trung tâm Gia sư',
        qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=LOP_HOC_NGUYEN_DIU_THANH_TOAN',
        qrText: '',
        darkMode: false,
        appAccent: 'emerald',
        cardTheme: 'green'
    };
}

function initSampleData() {
    if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(getDefaultSettings()));
    }

    if (!localStorage.getItem(STORAGE_KEYS.STUDENTS)) {
        const defaultStudents = [
            {
                id: 'std_1',
                name: 'Vũ Thị Yến Nhi',
                className: 'Lớp 6',
                feePerSession: 150000,
                parentName: 'Vũ Văn B',
                parentPhone: '0912345678',
                phone: '0912345678',
                note: 'THCS Cầu Giấy A',
                debtFee: 0,
                discountFee: 0,
                discountScope: 'all',
                discountMonths: [],
                paidAmount: 0,
                fixedSchedule: [
                    { day: 'Thu2', startTime: '18:00', endTime: '19:30' },
                    { day: 'Thu6', startTime: '18:00', endTime: '19:30' }
                ]
            },
            {
                id: 'std_2',
                name: 'Nguyễn Minh Anh',
                className: 'Lớp 8',
                feePerSession: 150000,
                parentName: 'Nguyễn Văn C',
                parentPhone: '0987654321',
                phone: '0987654321',
                note: 'THCS Cầu Giấy A',
                debtFee: 50000,
                discountFee: 20000,
                discountScope: 'months',
                discountMonths: ['2026-11'],
                paidAmount: 0,
                fixedSchedule: [
                    { day: 'Thu2', startTime: '18:00', endTime: '19:30' },
                    { day: 'Thu4', startTime: '18:00', endTime: '19:30' }
                ]
            }
        ];
        localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(defaultStudents));
    }

    if (!localStorage.getItem(STORAGE_KEYS.ATTENDANCE)) {
        const defaultAttendance = [
            { date: '2026-11-02', className: 'Lớp 6', statuses: { 'std_1': 'present' } },
            { date: '2026-11-02', className: 'Lớp 8', statuses: { 'std_2': 'present' } }
        ];
        localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(defaultAttendance));
    }

    if (!localStorage.getItem(STORAGE_KEYS.REVIEWS)) {
        const defaultReviews = [
            {
                id: 'rev_1',
                studentId: 'std_1',
                studentName: 'Vũ Thị Yến Nhi',
                date: '02/11/2026',
                content: 'Em Nhi hăng hái phát biểu, tiếp thu bài nhanh và hoàn thành xuất sắc các bài tập trên lớp.'
            }
        ];
        localStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(defaultReviews));
    }
}

function notifyLocalDataChanged() {
    if (typeof scheduleCloudPush === 'function') {
        scheduleCloudPush();
    }
}

function getSettings() {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return getDefaultSettings();
    try {
        return { ...getDefaultSettings(), ...JSON.parse(raw) };
    } catch {
        return getDefaultSettings();
    }
}

function saveSettings(settings, skipSync = false) {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    if (!skipSync) notifyLocalDataChanged();
}

function getStudents() {
    let raw = [];
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.STUDENTS));
        raw = Array.isArray(parsed) ? parsed : [];
    } catch {
        raw = [];
    }
    return raw.filter(Boolean).map(s => {
        s.feePerSession = Math.max(0, Number(s.feePerSession) || 0);
        s.debtFee = Math.max(0, Number(s.debtFee) || 0);
        s.discountFee = Math.max(0, Number(s.discountFee ?? s.discount) || 0);
        s.discountScope = s.discountScope === 'months' ? 'months' : 'all';
        s.discountMonths = normalizeDiscountMonths(s.discountMonths);
        s.paidAmount = Math.max(0, Number(s.paidAmount) || 0);

        if (Array.isArray(s.fixedSchedule)) {
            s.fixedSchedule = s.fixedSchedule.filter(Boolean).map(sc => {
                if (!sc.startTime) {
                    if (sc.session === 'Sang') { sc.startTime = '08:00'; sc.endTime = '09:30'; }
                    else if (sc.session === 'Chieu') { sc.startTime = '14:00'; sc.endTime = '15:30'; }
                    else { sc.startTime = '18:00'; sc.endTime = '19:30'; }
                }
                return sc;
            });
        } else {
            s.fixedSchedule = [];
        }
        return s;
    });
}

function saveStudents(students, skipSync = false) {
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(Array.isArray(students) ? students : []));
    if (!skipSync) notifyLocalDataChanged();
}

function getAttendanceRecords() {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.ATTENDANCE));
        return Array.isArray(parsed) ? parsed.filter(Boolean).map(r => ({
            ...r,
            statuses: (r && typeof r.statuses === 'object' && r.statuses) ? r.statuses : {}
        })) : [];
    } catch {
        return [];
    }
}

function saveAttendanceRecords(records, skipSync = false) {
    localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(Array.isArray(records) ? records : []));
    if (!skipSync) notifyLocalDataChanged();
}

function getReviews() {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.REVIEWS));
        return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
        return [];
    }
}

function saveReviews(reviews, skipSync = false) {
    localStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(Array.isArray(reviews) ? reviews : []));
    if (!skipSync) notifyLocalDataChanged();
}

initSampleData();
