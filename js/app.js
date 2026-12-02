/**
 * Logic Nghiệp vụ, Giảm trừ tự khấu trừ, Nhập tiền (.000), Chỉnh sửa QR, Lịch học & Xuất phiếu HD / Excel
 */

let tempSettingsQrDataUrl = '';
let tempDirectQrDataUrl = '';
let originalDirectQrDataUrl = '';
let originalDirectQrText = '';
let currentReceiptStudentId = null;

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('attendance-date').value = new Date().toISOString().split('T')[0];
    document.getElementById('review-date').value = new Date().toISOString().split('T')[0];
    
    const now = new Date();
    const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    document.getElementById('tuition-month-filter').value = monthStr;

    applyThemeSettings();
    renderClassFilters();
    renderStudentList();
    renderReviews();
    if (typeof initCloudSync === 'function') {
        initCloudSync();
    }
});

// ---------------- 0. CÀI ĐẶT HỆ THỐNG & QR ----------------

function openCenterSettingsModal() {
    const settings = getSettings();
    document.getElementById('settings-center-name').value = settings.centerName || 'LỚP HỌC NGUYỄN DỊU';
    document.getElementById('settings-website-name').value = settings.websiteName || 'Trung tâm Gia sư';
    document.getElementById('settings-qr-text').value = settings.qrText || '';
    
    tempSettingsQrDataUrl = settings.qrCodeUrl || '';
    const previewImg = document.getElementById('settings-qr-preview');
    previewImg.src = settings.qrCodeUrl || 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=LOP_HOC_NGUYEN_DIU_THANH_TOAN';

    openModal('modal-settings');
}

async function handleSettingsQrUpload(event) {
    const file = event.target.files[0];
    if (file) {
        try {
            tempSettingsQrDataUrl = await compressQrImageFile(file);
            document.getElementById('settings-qr-preview').src = tempSettingsQrDataUrl;
            showToast('Đã nhận & tối ưu file ảnh QR mới', 'success');
        } catch {
            showToast('Không đọc được ảnh QR!', 'error');
        }
    }
}

function handleSettingsQrTextChange(val) {
    if (val.trim()) {
        const generatedUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(val.trim())}`;
        document.getElementById('settings-qr-preview').src = generatedUrl;
        tempSettingsQrDataUrl = generatedUrl;
    }
}

function handleSaveSettings(event) {
    event.preventDefault();
    const settings = getSettings();
    
    settings.centerName = document.getElementById('settings-center-name').value.trim();
    settings.websiteName = document.getElementById('settings-website-name').value.trim();
    settings.qrText = document.getElementById('settings-qr-text').value.trim();
    if (tempSettingsQrDataUrl) {
        settings.qrCodeUrl = tempSettingsQrDataUrl;
    }

    saveSettings(settings);
    applyThemeSettings();
    closeModal('modal-settings');
    showToast('Đã lưu tất cả thiết lập cài đặt!', 'success');
}

// ---------------- 1. POPUP ĐỔI MÃ QR TRỰC TIẾP (Z-INDEX Z-[90], HIỂN THỊ TRÊN PHIẾU THU) ----------------

function openDirectQrModal() {
    const settings = getSettings();
    originalDirectQrText = settings.qrText || '';
    originalDirectQrDataUrl = settings.qrCodeUrl || '';

    document.getElementById('direct-qr-text').value = originalDirectQrText;
    document.getElementById('direct-qr-file').value = '';
    
    tempDirectQrDataUrl = originalDirectQrDataUrl;
    const previewImg = document.getElementById('direct-qr-preview');
    previewImg.src = originalDirectQrDataUrl || 'https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=THANH_TOAN_HOC_PHI';

    openModal('modal-qr-edit-direct');
}

function closeDirectQrModal() {
    const currentText = document.getElementById('direct-qr-text').value.trim();
    const hasChanged = (tempDirectQrDataUrl !== originalDirectQrDataUrl) || (currentText !== originalDirectQrText);

    if (hasChanged) {
        if (confirm('Bạn có thay đổi mã QR chưa lưu. Bạn có chắc chắn muốn thoát?')) {
            closeModal('modal-qr-edit-direct');
        }
    } else {
        closeModal('modal-qr-edit-direct');
    }
}

async function handleDirectQrUpload(event) {
    const file = event.target.files[0];
    if (file) {
        try {
            tempDirectQrDataUrl = await compressQrImageFile(file);
            document.getElementById('direct-qr-preview').src = tempDirectQrDataUrl;
            showToast('Đã tải & tối ưu ảnh QR mới vào xem trước!', 'success');
        } catch {
            showToast('Không đọc được ảnh QR!', 'error');
        }
    }
}

function handleDirectQrTextChange(val) {
    if (val.trim()) {
        const generatedUrl = `https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=${encodeURIComponent(val.trim())}`;
        document.getElementById('direct-qr-preview').src = generatedUrl;
        tempDirectQrDataUrl = generatedUrl;
    }
}

function handleSaveDirectQr(event) {
    event.preventDefault();
    const qrText = document.getElementById('direct-qr-text').value.trim();
    const settings = getSettings();

    settings.qrText = qrText;
    if (tempDirectQrDataUrl) {
        settings.qrCodeUrl = tempDirectQrDataUrl;
    } else if (qrText) {
        settings.qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=${encodeURIComponent(qrText)}`;
    }

    saveSettings(settings);

    // Cập nhật ngay lập tức ảnh QR trên phiếu học phí đang mở
    const receiptQr = document.getElementById('receipt-qr-code');
    if (receiptQr) receiptQr.src = settings.qrCodeUrl;

    const receiptQrTextInfo = document.getElementById('receipt-qr-text-info');
    if (receiptQrTextInfo) receiptQrTextInfo.innerText = settings.qrText ? `STK: ${settings.qrText}` : '';

    originalDirectQrDataUrl = settings.qrCodeUrl;
    originalDirectQrText = settings.qrText;

    closeModal('modal-qr-edit-direct');
    showToast('Đã lưu và cập nhật Mã QR mới sắc nét lên phiếu!', 'success');
}

// ---------------- 2. QUẢN LÝ HỌC SINH ----------------

function renderClassFilters() {
    const students = getStudents();
    const classes = [...new Set(students.map(s => s.className))];

    const filterSelect = document.getElementById('student-class-filter');
    const attendanceSelect = document.getElementById('attendance-class-select');
    const timetableSelect = document.getElementById('timetable-class-filter');
    
    const prevFilter = filterSelect.value;
    const prevAttendance = attendanceSelect.value;
    const prevTimetable = timetableSelect ? timetableSelect.value : '';

    filterSelect.innerHTML = '<option value="">Tất cả các lớp</option>';
    if (timetableSelect) timetableSelect.innerHTML = '<option value="">Tất cả các lớp</option>';
    attendanceSelect.innerHTML = '';

    classes.forEach(c => {
        filterSelect.innerHTML += `<option value="${c}">${c}</option>`;
        attendanceSelect.innerHTML += `<option value="${c}">${c}</option>`;
        if (timetableSelect) timetableSelect.innerHTML += `<option value="${c}">${c}</option>`;
    });

    if (classes.includes(prevFilter)) filterSelect.value = prevFilter;
    if (classes.includes(prevAttendance)) attendanceSelect.value = prevAttendance;
    if (timetableSelect && classes.includes(prevTimetable)) timetableSelect.value = prevTimetable;

    populateAttendanceControls();
}

function renderStudentList() {
    const students = getStudents();
    const searchVal = document.getElementById('student-search-input').value.toLowerCase();
    const classVal = document.getElementById('student-class-filter').value;

    const filtered = students.filter(s => {
        const matchesSearch = s.name.toLowerCase().includes(searchVal) || (s.parentPhone && s.parentPhone.includes(searchVal)) || (s.note && s.note.toLowerCase().includes(searchVal));
        const matchesClass = !classVal || s.className === classVal;
        return matchesSearch && matchesClass;
    });

    const grid = document.getElementById('student-grid');
    grid.innerHTML = '';

    if (filtered.length === 0) {
        grid.innerHTML = `<div class="col-span-full text-center py-8 text-slate-400">Không tìm thấy học sinh nào</div>`;
        return;
    }

    filtered.forEach(s => {
        let scheduleHtml = '';
        if (s.fixedSchedule && s.fixedSchedule.length > 0) {
            scheduleHtml = s.fixedSchedule.map(sc => {
                const dayStr = DAY_SHORT_LABELS[sc.day] || sc.day;
                return `<span class="inline-block bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-1.5 py-0.5 rounded text-[11px] font-mono border border-slate-200 dark:border-slate-600 mr-1 mb-1"><b>${dayStr}:</b> ${sc.startTime}-${sc.endTime}</span>`;
            }).join('');
        } else {
            scheduleHtml = `<span class="text-slate-400 italic text-[11px]">Chưa sắp lịch</span>`;
        }

        const financeBadges = [];
        if (s.discountFee > 0) {
            const scopeText = s.discountScope === 'months'
                ? ` (${formatDiscountMonthsSummary(s, 3)})`
                : ' (Mọi tháng)';
            const scopeTitle = s.discountScope === 'months'
                ? `Áp dụng giảm trừ cho: ${formatDiscountMonthsSummary(s, 12)}`
                : 'Áp dụng giảm trừ cho tất cả các tháng';
            financeBadges.push(`<span title="${escapeHtml(scopeTitle)}" class="inline-flex items-center gap-1 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 px-2 py-0.5 rounded-full text-[11px] font-bold"><i class="fa-solid fa-tag text-[10px]"></i> Giảm -${formatVnd(s.discountFee)}<span class="font-medium opacity-85 text-[10px]">${escapeHtml(scopeText)}</span></span>`);
        }
        if (s.debtFee > 0) {
            financeBadges.push(`<span class="inline-flex items-center gap-1 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-full text-[11px] font-semibold">Nợ cũ +${formatVnd(s.debtFee)}</span>`);
        }
        if (s.paidAmount > 0) {
            financeBadges.push(`<span class="inline-flex items-center gap-1 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 px-2 py-0.5 rounded-full text-[11px] font-semibold">Đã thu ${formatVnd(s.paidAmount)}</span>`);
        }

        grid.innerHTML += `
            <div class="bg-white dark:bg-slate-800 rounded-xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition flex flex-col justify-between">
                <div>
                    <div class="flex justify-between items-start mb-3">
                        <div>
                            <h3 class="font-bold text-slate-800 dark:text-white text-base">${s.name}</h3>
                            <span class="inline-block bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold text-xs px-2.5 py-0.5 rounded-full mt-1">${s.className}</span>
                        </div>
                        <div class="flex space-x-1">
                            <button onclick="viewStudentDetail('${s.id}')" class="p-1.5 text-slate-400 hover:text-emerald-600 rounded" title="Xem chi tiết"><i class="fa-solid fa-eye"></i></button>
                            <button onclick="openStudentModal('${s.id}')" class="p-1.5 text-slate-400 hover:text-amber-600 rounded" title="Sửa"><i class="fa-solid fa-pen"></i></button>
                            <button onclick="deleteStudent('${s.id}')" class="p-1.5 text-slate-400 hover:text-rose-600 rounded" title="Xóa"><i class="fa-solid fa-trash"></i></button>
                        </div>
                    </div>
                    <div class="text-xs text-slate-600 dark:text-slate-400 space-y-1 mb-3">
                        <p><i class="fa-solid fa-money-bill-wave text-emerald-500 w-4"></i> ${formatVnd(s.feePerSession)} / buổi</p>
                        <p><i class="fa-solid fa-user-shield text-slate-400 w-4"></i> PH: ${s.parentName || 'Chưa cập nhật'}</p>
                        <p><i class="fa-solid fa-phone text-slate-400 w-4"></i> SĐT: ${s.parentPhone || 'Chưa cập nhật'}</p>
                        ${s.note ? `<p><i class="fa-solid fa-school text-slate-400 w-4"></i> ${s.note}</p>` : ''}
                    </div>
                    ${financeBadges.length > 0 ? `<div class="flex flex-wrap gap-1.5 mb-3">${financeBadges.join('')}</div>` : ''}
                    <div class="mb-4 pt-2 border-t border-slate-100 dark:border-slate-700">
                        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">LỊCH HỌC CỐ ĐỊNH:</span>
                        <div class="flex flex-wrap">${scheduleHtml}</div>
                    </div>
                </div>
                <button onclick="openReceiptModal('${s.id}')" class="w-full bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold py-2 rounded-lg transition flex items-center justify-center gap-1.5 border border-emerald-200 dark:border-emerald-800">
                    <i class="fa-solid fa-image"></i> Xuất Phiếu Ảnh Học Phí
                </button>
            </div>
        `;
    });
}

function handleSaveStudent(event) {
    event.preventDefault();
    const id = document.getElementById('student-id').value;
    const name = document.getElementById('student-name').value.trim();
    const className = document.getElementById('student-class').value.trim();
    const feePerSession = thousandInputToVnd(document.getElementById('student-fee').value);
    const parentName = document.getElementById('student-parent-name').value.trim();
    const parentPhone = document.getElementById('student-phone').value.trim();
    const note = document.getElementById('student-note').value.trim();
    const debtFee = thousandInputToVnd(document.getElementById('student-debt').value);
    const discountFee = thousandInputToVnd(document.getElementById('student-discount').value);
    const discountScope = getSelectedDiscountScope();
    const discountMonths = discountScope === 'months' ? normalizeDiscountMonths(currentFormDiscountMonths) : [];
    const paidAmount = thousandInputToVnd(document.getElementById('student-paid').value);

    if (discountFee > 0 && discountScope === 'months' && discountMonths.length === 0) {
        showToast('Vui lòng chọn ít nhất 1 tháng áp dụng giảm trừ!', 'warning');
        return;
    }

    const fixedSchedule = [...currentFormSchedule];

    // phone được lưu song song với parentPhone để tương thích báo cáo Excel
    const fields = { name, className, phone: parentPhone, parentPhone, parentName, note, feePerSession, debtFee, discountFee, discountScope, discountMonths, paidAmount, fixedSchedule };

    let students = getStudents();

    if (id) {
        students = students.map(s => s.id === id ? { ...s, ...fields } : s);
        showToast('Cập nhật hồ sơ học sinh thành công!', 'success');
    } else {
        students.push({ id: 'std_' + Date.now(), ...fields });
        showToast('Thêm học sinh thành công!', 'success');
    }

    saveStudents(students);
    closeStudentModal();
    renderClassFilters();
    renderStudentList();
    renderTuitionStats();
}

function deleteStudent(id) {
    if (confirm('Bạn có chắc chắn muốn xóa học sinh này không?')) {
        let students = getStudents().filter(s => s.id !== id);
        saveStudents(students);
        showToast('Đã xóa học sinh', 'warning');
        renderClassFilters();
        renderStudentList();
        renderTuitionStats();
    }
}

function viewStudentDetail(id) {
    const std = getStudents().find(s => s.id === id);
    if (!std) return;

    const monthFilter = document.getElementById('tuition-month-filter').value || new Date().toISOString().slice(0, 7);
    const records = getAttendanceRecords();
    let attendedCount = 0;
    records.forEach(r => {
        if (r.date && r.date.startsWith(monthFilter) && r.statuses && r.statuses[std.id] === 'present') {
            attendedCount++;
        }
    });
    const calc = calculateStudentTuition(std, attendedCount, monthFilter);
    const [year, month] = monthFilter.split('-');
    const discountScopeInfo = std.discountFee > 0
        ? (std.discountScope === 'months'
            ? `Chỉ áp dụng: ${formatDiscountMonthsSummary(std, 12)}`
            : 'Tất cả các tháng')
        : '';

    let schedDetail = 'Chưa có lịch học';
    if (std.fixedSchedule && std.fixedSchedule.length > 0) {
        schedDetail = std.fixedSchedule.map(sc => `<li><strong>${DAY_LABELS[sc.day] || sc.day}:</strong> ${sc.startTime} - ${sc.endTime}</li>`).join('');
        schedDetail = `<ul class="list-disc pl-5 mt-1 space-y-0.5">${schedDetail}</ul>`;
    }

    const content = document.getElementById('student-detail-content');
    content.innerHTML = `
        <div class="space-y-2">
            <p><strong>Họ tên:</strong> ${std.name}</p>
            <p><strong>Lớp học:</strong> ${std.className}</p>
            <p><strong>Đơn giá:</strong> ${formatVnd(std.feePerSession)} / buổi</p>
            <p><strong>Phụ huynh:</strong> ${std.parentName || 'N/A'}</p>
            <p><strong>Số điện thoại:</strong> ${std.parentPhone || std.phone || 'N/A'}</p>
            <p><strong>Ghi chú / Trường học:</strong> ${std.note || 'N/A'}</p>
            <div class="bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
                <div class="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Tổng hợp học phí Tháng ${parseInt(month, 10)}/${year}</div>
                <div class="flex justify-between"><span>Học phí tạm tính (${calc.count} buổi):</span><span class="font-semibold">${formatVnd(calc.grossFee)}</span></div>
                <div class="flex justify-between"><span>Nợ tháng trước:</span><span class="font-semibold ${calc.debtFee > 0 ? 'text-amber-600 dark:text-amber-400' : ''}">${calc.debtFee > 0 ? '+' : ''}${formatVnd(calc.debtFee)}</span></div>
                <div class="flex justify-between items-start gap-2">
                    <span>Giảm trừ / Chiết khấu:${discountScopeInfo ? `<span class="block text-[10px] text-slate-400 font-normal">${escapeHtml(discountScopeInfo)}</span>` : ''}</span>
                    <span class="font-bold whitespace-nowrap ${calc.discountFee > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}">${calc.discountFee > 0 ? '-' : ''}${formatVnd(calc.discountFee)}</span>
                </div>
                <div class="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-1.5 font-bold text-sm">
                    <span>Tổng phải đóng (sau giảm):</span>
                    <span class="text-emerald-600 dark:text-emerald-400">${formatVnd(calc.netFee)}</span>
                </div>
                <div class="flex justify-between"><span>Đã thu:</span><span class="font-semibold text-sky-600 dark:text-sky-400">${formatVnd(calc.paidAmount)}</span></div>
                <div class="flex justify-between"><span>Còn lại:</span><span class="font-bold">${formatVnd(calc.remainingFee)}</span></div>
            </div>
            <div class="border-t pt-2 mt-2 dark:border-slate-700">
                <strong>Lịch học cố định hàng tuần:</strong>
                ${schedDetail}
            </div>
        </div>
    `;
    openModal('modal-student-detail');
}

// ---------------- 3. ĐIỂM DANH ----------------

function populateAttendanceControls() {
    loadAttendanceGrid();
}

function loadAttendanceGrid() {
    const dateInput = document.getElementById('attendance-date');
    const classSelect = document.getElementById('attendance-class-select');
    if (!dateInput || !classSelect) return;

    const date = dateInput.value;
    const className = classSelect.value;
    const tbody = document.getElementById('attendance-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (!className) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center py-6 text-slate-400">Vui lòng chọn lớp học</td></tr>`;
        return;
    }

    const students = getStudents().filter(s => s.className === className);
    const records = getAttendanceRecords();
    const existingDayRecord = records.find(r => r.date === date && r.className === className) || { statuses: {} };

    if (students.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center py-6 text-slate-400">Chưa có học sinh trong lớp này</td></tr>`;
        return;
    }

    const attendanceMonth = date ? date.slice(0, 7) : new Date().toISOString().slice(0, 7);
    students.forEach(s => {
        const currentStatus = existingDayRecord.statuses[s.id] || 'unattended';
        const effectiveDisc = getEffectiveDiscountFee(s, attendanceMonth);
        const discPill = effectiveDisc > 0
            ? `<span class="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800" title="Áp dụng giảm trừ tháng này">Giảm -${vndToThousandInput(effectiveDisc)}k</span>`
            : '';
        tbody.innerHTML += `
            <tr class="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                <td class="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">${s.name}${discPill}</td>
                <td class="py-3 px-4 text-slate-500 dark:text-slate-400">${s.className}</td>
                <td class="py-3 px-4 text-center">
                    <select onchange="updateAttendanceStatus('${s.id}', this.value)" class="border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white rounded px-2 py-1 text-xs focus:ring-2 focus:ring-emerald-500 bg-white">
                        <option value="unattended" ${currentStatus === 'unattended' ? 'selected' : ''}>-- Chưa điểm danh --</option>
                        <option value="present" ${currentStatus === 'present' ? 'selected' : ''}>✅ Có mặt</option>
                        <option value="absent" ${currentStatus === 'absent' ? 'selected' : ''}>❌ Vắng mặt</option>
                        <option value="excused" ${currentStatus === 'excused' ? 'selected' : ''}>📝 Có phép</option>
                    </select>
                </td>
                <td class="py-3 px-4 text-center font-mono text-xs dark:text-slate-300">${formatVnd(s.feePerSession)}</td>
            </tr>
        `;
    });
}

function updateAttendanceStatus(studentId, status) {
    const date = document.getElementById('attendance-date').value;
    const className = document.getElementById('attendance-class-select').value;
    let records = getAttendanceRecords();

    let recordIndex = records.findIndex(r => r.date === date && r.className === className);
    if (recordIndex === -1) {
        records.push({ date, className, statuses: { [studentId]: status } });
    } else {
        records[recordIndex].statuses[studentId] = status;
    }

    saveAttendanceRecords(records);
    showToast('Đã lưu điểm danh', 'success');
}

function bulkMarkAttendance(status) {
    const date = document.getElementById('attendance-date').value;
    const className = document.getElementById('attendance-class-select').value;
    const students = getStudents().filter(s => s.className === className);
    let records = getAttendanceRecords();

    let recordIndex = records.findIndex(r => r.date === date && r.className === className);
    let statuses = recordIndex !== -1 ? records[recordIndex].statuses : {};

    students.forEach(s => {
        statuses[s.id] = status;
    });

    if (recordIndex === -1) {
        records.push({ date, className, statuses });
    } else {
        records[recordIndex].statuses = statuses;
    }

    saveAttendanceRecords(records);
    loadAttendanceGrid();
    showToast('Đã lưu điểm danh hàng loạt', 'info');
}

// ---------------- 4. THỜI KHÓA BIỂU TUẦN CÓ THỜI GIAN CỤ THỂ ----------------

function renderTimetable() {
    const days = [
        { key: 'Thu2', title: 'Thứ 2' },
        { key: 'Thu3', title: 'Thứ 3' },
        { key: 'Thu4', title: 'Thứ 4' },
        { key: 'Thu5', title: 'Thứ 5' },
        { key: 'Thu6', title: 'Thứ 6' },
        { key: 'Thu7', title: 'Thứ 7' },
        { key: 'CN', title: 'Chủ Nhật' }
    ];

    const filterClass = document.getElementById('timetable-class-filter') ? document.getElementById('timetable-class-filter').value : '';

    let students = getStudents();
    if (filterClass) {
        students = students.filter(s => s.className === filterClass);
    }

    const tbody = document.getElementById('timetable-matrix-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    const timeSlotsMap = {};

    students.forEach(s => {
        if (s.fixedSchedule && s.fixedSchedule.length > 0) {
            s.fixedSchedule.forEach(sc => {
                const timeKey = `${sc.startTime} - ${sc.endTime}`;
                if (!timeSlotsMap[timeKey]) {
                    timeSlotsMap[timeKey] = {};
                    days.forEach(d => timeSlotsMap[timeKey][d.key] = []);
                }
                if (!timeSlotsMap[timeKey][sc.day]) {
                    timeSlotsMap[timeKey][sc.day] = [];
                }
                timeSlotsMap[timeKey][sc.day].push({
                    studentName: s.name,
                    className: s.className
                });
            });
        }
    });

    const sortedTimeKeys = Object.keys(timeSlotsMap).sort((a, b) => {
        const startA = a.split(' - ')[0] || '';
        const startB = b.split(' - ')[0] || '';
        return startA.localeCompare(startB);
    });

    if (sortedTimeKeys.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="text-center py-8 text-slate-400">Chưa có lịch học cụ thể nào được xếp trong tuần</td></tr>`;
        return;
    }

    sortedTimeKeys.forEach(timeKey => {
        let rowHtml = `
            <tr class="align-top hover:bg-slate-50/50 dark:hover:bg-slate-700/30 transition">
                <td class="p-3 text-center bg-slate-50 dark:bg-slate-700/50 border-r border-slate-200 dark:border-slate-700">
                    <span class="inline-block bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 font-mono font-bold text-xs px-2 py-1 rounded-lg shadow-2xs border border-amber-200 dark:border-amber-800">
                        <i class="fa-regular fa-clock mr-1"></i>${timeKey}
                    </span>
                </td>
        `;

        days.forEach(d => {
            const items = timeSlotsMap[timeKey][d.key] || [];
            
            const classGroup = {};
            items.forEach(item => {
                if (!classGroup[item.className]) classGroup[item.className] = [];
                classGroup[item.className].push(item.studentName);
            });

            let cellContent = '';
            Object.keys(classGroup).forEach(clsName => {
                const stdList = classGroup[clsName];
                cellContent += `
                    <div class="bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/80 rounded-xl p-2.5 mb-2 shadow-2xs">
                        <div class="font-bold text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between mb-1">
                            <span><i class="fa-solid fa-graduation-cap mr-1"></i>${clsName}</span>
                            <span class="bg-emerald-200 dark:bg-emerald-800 text-emerald-900 dark:text-emerald-100 text-[10px] px-1.5 py-0.2 rounded-full font-bold">${stdList.length}</span>
                        </div>
                        <div class="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                            ${stdList.map(name => `<div class="truncate">• ${name}</div>`).join('')}
                        </div>
                    </div>
                `;
            });

            if (!cellContent) {
                cellContent = `<span class="text-[11px] text-slate-300 dark:text-slate-600 italic block text-center py-4">-</span>`;
            }

            rowHtml += `<td class="p-2 border-r border-slate-200 dark:border-slate-700 last:border-r-0">${cellContent}</td>`;
        });

        rowHtml += `</tr>`;
        tbody.innerHTML += rowHtml;
    });
}

// ---------------- 5. THỐNG KÊ HỌC PHÍ (TỰ KHẤU TRỪ GIẢM TRỪ / CHIẾT KHẤU) ----------------

function renderTuitionStats() {
    const students = getStudents();
    const records = getAttendanceRecords();
    const monthFilterEl = document.getElementById('tuition-month-filter');
    const monthFilter = (monthFilterEl && monthFilterEl.value) ? monthFilterEl.value : new Date().toISOString().slice(0, 7);
    const todayStr = new Date().toISOString().split('T')[0];

    const totalStudentsEl = document.getElementById('stat-total-students');
    if (totalStudentsEl) totalStudentsEl.innerText = students.length;

    let todayTotal = 0;
    let monthTotal = 0;
    let monthDiscountTotal = 0;
    let monthGrossTotal = 0;
    let monthSessionsTotal = 0;
    let yearTotal = 0;

    const currentYear = monthFilter ? monthFilter.split('-')[0] : new Date().getFullYear().toString();
    const tbody = document.getElementById('tuition-table-body');
    const tfoot = document.getElementById('tuition-table-foot');
    if (!tbody) return;
    tbody.innerHTML = '';

    students.forEach(s => {
        let attendedCountMonth = 0;
        const yearMonthsAttended = {};

        records.forEach(r => {
            const isPresent = r.statuses && r.statuses[s.id] === 'present';
            if (isPresent) {
                const fee = Number(s.feePerSession) || 0;
                if (r.date === todayStr) todayTotal += fee;
                if (r.date && r.date.startsWith(monthFilter)) {
                    attendedCountMonth++;
                }
                if (r.date && r.date.startsWith(currentYear)) {
                    const ym = r.date.slice(0, 7);
                    yearMonthsAttended[ym] = (yearMonthsAttended[ym] || 0) + 1;
                }
            }
        });

        // Tính tổng thực thu trong năm (khấu trừ giảm trừ đúng cho từng tháng có hiệu lực)
        Object.keys(yearMonthsAttended).forEach(ym => {
            const c = calculateStudentTuition({ ...s, debtFee: ym === monthFilter ? s.debtFee : 0 }, yearMonthsAttended[ym], ym);
            yearTotal += c.netFee;
        });

        const calc = calculateStudentTuition(s, attendedCountMonth, monthFilter);
        monthSessionsTotal += calc.count;
        monthGrossTotal += calc.totalBeforeDiscount;
        monthDiscountTotal += calc.discountFee;
        monthTotal += calc.netFee;

        const debtSubHtml = calc.debtFee > 0
            ? `<div class="text-[11px] text-amber-600 dark:text-amber-400 font-medium">+ Nợ cũ: ${formatVnd(calc.debtFee)}</div>`
            : '';
        const paidSubHtml = calc.paidAmount > 0
            ? `<div class="text-[11px] text-sky-600 dark:text-sky-400 font-medium">Đã thu: ${formatVnd(calc.paidAmount)} • Còn: ${formatVnd(calc.remainingFee)}</div>`
            : '';

        tbody.innerHTML += `
            <tr class="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                <td class="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">${s.name}</td>
                <td class="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">${s.className}</td>
                <td class="py-3 px-4 text-center font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">${calc.count} buổi</td>
                <td class="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">${formatVnd(calc.feePerSession)}</td>
                <td class="py-3 px-4 text-right font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    <div>${formatVnd(calc.grossFee)}</div>
                    ${debtSubHtml}
                </td>
                <td class="py-3 px-4 text-right font-mono whitespace-nowrap">
                    ${calc.discountFee > 0
                        ? `<span title="${escapeHtml(s.discountScope === 'months' ? 'Áp dụng cho: ' + formatDiscountMonthsSummary(s, 12) : 'Áp dụng tất cả các tháng')}" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 font-bold border border-rose-200 dark:border-rose-800">-${formatVnd(calc.discountFee)}</span>`
                        : s.discountFee > 0 && s.discountScope === 'months'
                            ? `<div class="text-slate-400">0 đ</div><div class="text-[10px] font-sans text-slate-400" title="Áp dụng giảm ${formatVnd(s.discountFee)} cho: ${escapeHtml(formatDiscountMonthsSummary(s, 12))}">(${escapeHtml(formatDiscountMonthsSummary(s, 2))})</div>`
                            : `<span class="text-slate-400">0 đ</span>`
                    }
                </td>
                <td class="py-3 px-4 text-right font-mono whitespace-nowrap">
                    <div class="font-bold text-emerald-600 dark:text-emerald-400">${formatVnd(calc.netFee)}</div>
                    ${paidSubHtml}
                </td>
                <td class="py-3 px-4 text-center whitespace-nowrap">
                    <div class="inline-flex items-center gap-1.5">
                        <button onclick="openQuickFinanceModal('${s.id}')" class="px-2.5 py-1 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 hover:bg-amber-100 rounded text-xs font-semibold border border-amber-200 dark:border-amber-800" title="Chỉnh nhanh giảm trừ / nợ / đã thu">
                            <i class="fa-solid fa-tag mr-1"></i> Giảm trừ
                        </button>
                        <button onclick="openReceiptModal('${s.id}')" class="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 rounded text-xs font-semibold border border-emerald-200 dark:border-emerald-800" title="Xuất phiếu ảnh học phí">
                            <i class="fa-solid fa-receipt mr-1"></i> Xuất Phiếu
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });

    if (tfoot) {
        if (students.length > 0) {
            tfoot.innerHTML = `
                <tr>
                    <td colspan="2" class="py-3 px-4 text-slate-700 dark:text-slate-200 uppercase">Tổng cộng tháng</td>
                    <td class="py-3 px-4 text-center text-emerald-700 dark:text-emerald-300">${monthSessionsTotal} buổi</td>
                    <td class="py-3 px-4"></td>
                    <td class="py-3 px-4 text-right font-mono text-slate-700 dark:text-slate-200">${formatVnd(monthGrossTotal)}</td>
                    <td class="py-3 px-4 text-right font-mono text-rose-600 dark:text-rose-400">${monthDiscountTotal > 0 ? '-' + formatVnd(monthDiscountTotal) : '0 đ'}</td>
                    <td class="py-3 px-4 text-right font-mono text-emerald-700 dark:text-emerald-300 text-sm">${formatVnd(monthTotal)}</td>
                    <td class="py-3 px-4"></td>
                </tr>
            `;
        } else {
            tfoot.innerHTML = '';
        }
    }

    const statToday = document.getElementById('stat-today-tuition');
    const statMonth = document.getElementById('stat-month-tuition');
    const statYear = document.getElementById('stat-year-tuition');
    const statMonthDiscountNote = document.getElementById('stat-month-discount-note');

    if (statToday) statToday.innerText = formatVnd(todayTotal);
    if (statMonth) statMonth.innerText = formatVnd(monthTotal);
    if (statYear) statYear.innerText = formatVnd(yearTotal);
    if (statMonthDiscountNote) {
        if (monthDiscountTotal > 0) {
            statMonthDiscountNote.innerText = `Đã giảm trừ: -${formatVnd(monthDiscountTotal)}`;
            statMonthDiscountNote.classList.remove('hidden');
        } else {
            statMonthDiscountNote.innerText = '';
            statMonthDiscountNote.classList.add('hidden');
        }
    }
}

// ---------------- 5B. MODAL CHỈNH NHANH GIẢM TRỪ / NỢ / ĐÃ THU TỪ TAB THỐNG KÊ ----------------

let currentQuickDiscountMonths = [];
let currentQuickDiscountYear = new Date().getFullYear();

function getSelectedQuickDiscountScope() {
    const checked = document.querySelector('input[name="qf-discount-scope"]:checked');
    return checked && checked.value === 'months' ? 'months' : 'all';
}

function setSelectedQuickDiscountScope(scope) {
    const val = scope === 'months' ? 'months' : 'all';
    document.querySelectorAll('input[name="qf-discount-scope"]').forEach(r => {
        r.checked = (r.value === val);
    });
}

function handleQuickDiscountScopeChange() {
    const scope = getSelectedQuickDiscountScope();
    const picker = document.getElementById('qf-discount-months-picker');
    if (picker) picker.classList.toggle('hidden', scope !== 'months');

    if (scope === 'months' && currentQuickDiscountMonths.length === 0) {
        const monthFilter = getActiveTuitionMonth();
        if (/^\d{4}-\d{2}$/.test(monthFilter)) {
            currentQuickDiscountMonths = [monthFilter];
            currentQuickDiscountYear = parseInt(monthFilter.split('-')[0], 10) || currentQuickDiscountYear;
        }
    }
    renderQuickDiscountMonthsGrid();
    updateQuickFinancePreview();
}

function changeQuickDiscountPickerYear(delta) {
    currentQuickDiscountYear += delta;
    renderQuickDiscountMonthsGrid();
}

function toggleQuickDiscountMonth(ym) {
    if (!/^\d{4}-\d{2}$/.test(ym)) return;
    const idx = currentQuickDiscountMonths.indexOf(ym);
    if (idx >= 0) currentQuickDiscountMonths.splice(idx, 1);
    else currentQuickDiscountMonths.push(ym);
    currentQuickDiscountMonths = normalizeDiscountMonths(currentQuickDiscountMonths);
    renderQuickDiscountMonthsGrid();
    updateQuickFinancePreview();
}

function clearQuickDiscountMonths() {
    currentQuickDiscountMonths = [];
    renderQuickDiscountMonthsGrid();
    updateQuickFinancePreview();
}

function renderQuickDiscountMonthsGrid() {
    const yearEl = document.getElementById('qf-discount-picker-year');
    const gridEl = document.getElementById('qf-discount-months-grid');
    const tagsEl = document.getElementById('qf-discount-selected-tags');
    if (!gridEl) return;

    if (yearEl) yearEl.innerText = `Năm ${currentQuickDiscountYear}`;

    const activeMonth = getActiveTuitionMonth();
    let html = '';
    for (let m = 1; m <= 12; m++) {
        const mm = String(m).padStart(2, '0');
        const ym = `${currentQuickDiscountYear}-${mm}`;
        const active = currentQuickDiscountMonths.includes(ym);
        const isCurrent = ym === activeMonth;
        html += `
            <button type="button" onclick="toggleQuickDiscountMonth('${ym}')"
                class="py-1 px-1.5 rounded-lg text-xs font-bold border transition ${
                    active
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : isCurrent
                            ? 'bg-white dark:bg-slate-700 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700'
                            : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-rose-400'
                }">
                T${m}
            </button>
        `;
    }
    gridEl.innerHTML = html;

    if (tagsEl) {
        if (currentQuickDiscountMonths.length === 0) {
            tagsEl.innerHTML = '<span class="text-rose-600 dark:text-rose-400 italic">Chưa chọn tháng nào.</span>';
        } else {
            tagsEl.innerHTML = currentQuickDiscountMonths.map(ym => {
                const [y, m] = ym.split('-');
                return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-200 font-semibold">
                    T${parseInt(m, 10)}/${y}
                    <button type="button" onclick="toggleQuickDiscountMonth('${ym}')" class="hover:text-rose-900 dark:hover:text-white font-bold leading-none">&times;</button>
                </span>`;
            }).join('');
        }
    }
}

function openQuickFinanceModal(studentId) {
    const std = getStudents().find(s => s.id === studentId);
    if (!std) return;

    const monthFilter = getActiveTuitionMonth();
    const activeYear = parseInt(monthFilter.split('-')[0], 10) || new Date().getFullYear();

    document.getElementById('qf-student-id').value = std.id;
    document.getElementById('qf-student-name').innerText = `${std.name} (${std.className})`;
    document.getElementById('qf-debt').value = vndToThousandInput(std.debtFee);
    document.getElementById('qf-discount').value = vndToThousandInput(std.discountFee);
    document.getElementById('qf-paid').value = vndToThousandInput(std.paidAmount);

    currentQuickDiscountMonths = normalizeDiscountMonths(std.discountMonths);
    setSelectedQuickDiscountScope(std.discountScope === 'months' ? 'months' : 'all');
    currentQuickDiscountYear = currentQuickDiscountMonths.length > 0
        ? (parseInt(currentQuickDiscountMonths[0].split('-')[0], 10) || activeYear)
        : activeYear;

    const picker = document.getElementById('qf-discount-months-picker');
    if (picker) picker.classList.toggle('hidden', getSelectedQuickDiscountScope() !== 'months');

    renderQuickDiscountMonthsGrid();
    updateQuickFinancePreview();
    openModal('modal-quick-finance');

    setTimeout(() => {
        const discInput = document.getElementById('qf-discount');
        if (discInput) { discInput.focus(); discInput.select(); }
    }, 50);
}

function updateQuickFinancePreview() {
    const studentId = document.getElementById('qf-student-id').value;
    const std = getStudents().find(s => s.id === studentId);
    const previewEl = document.getElementById('qf-live-preview');
    if (!std || !previewEl) return;

    const monthFilter = getActiveTuitionMonth();
    const [y, m] = monthFilter.split('-');
    let count = 0;
    getAttendanceRecords().forEach(r => {
        if (r.date && r.date.startsWith(monthFilter) && r.statuses && r.statuses[studentId] === 'present') count++;
    });

    const debtFee = thousandInputToVnd(document.getElementById('qf-debt').value);
    const discountFee = thousandInputToVnd(document.getElementById('qf-discount').value);
    const discountScope = getSelectedQuickDiscountScope();
    const discountMonths = discountScope === 'months' ? normalizeDiscountMonths(currentQuickDiscountMonths) : [];
    const paidAmount = thousandInputToVnd(document.getElementById('qf-paid').value);
    const calc = calculateStudentTuition({ ...std, debtFee, discountFee, discountScope, discountMonths, paidAmount }, count, monthFilter);

    const notAppliedText = (discountFee > 0 && calc.discountFee === 0 && discountScope === 'months')
        ? `<span class="block text-[10px] font-normal text-slate-400">Không áp dụng cho T${parseInt(m, 10)}/${y}</span>`
        : '';

    previewEl.innerHTML = `
        <div class="flex justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>Học phí T${parseInt(m, 10)}/${y} (${calc.count} buổi × ${formatVnd(calc.feePerSession)}):</span>
            <span class="font-semibold">${formatVnd(calc.grossFee)}</span>
        </div>
        ${calc.debtFee > 0 ? `<div class="flex justify-between text-xs text-amber-600 dark:text-amber-400"><span>Nợ tháng trước:</span><span class="font-semibold">+${formatVnd(calc.debtFee)}</span></div>` : ''}
        <div class="flex justify-between items-start text-xs ${calc.discountFee > 0 ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-slate-500'}">
            <span>Giảm trừ / Chiết khấu:${notAppliedText}</span>
            <span>${calc.discountFee > 0 ? '-' : ''}${formatVnd(calc.discountFee)}</span>
        </div>
        <div class="flex justify-between text-sm font-extrabold text-emerald-700 dark:text-emerald-300 border-t border-slate-200 dark:border-slate-600 pt-1.5 mt-1">
            <span>Tổng sau giảm trừ:</span>
            <span>${formatVnd(calc.netFee)}</span>
        </div>
        ${calc.paidAmount > 0 ? `<div class="flex justify-between text-xs text-sky-600 dark:text-sky-400"><span>Đã thu (${formatVnd(calc.paidAmount)}) → Còn phải đóng:</span><span class="font-bold">${formatVnd(calc.remainingFee)}</span></div>` : ''}
    `;
}

function handleSaveQuickFinance(event) {
    event.preventDefault();
    const studentId = document.getElementById('qf-student-id').value;
    const debtFee = thousandInputToVnd(document.getElementById('qf-debt').value);
    const discountFee = thousandInputToVnd(document.getElementById('qf-discount').value);
    const discountScope = getSelectedQuickDiscountScope();
    const discountMonths = discountScope === 'months' ? normalizeDiscountMonths(currentQuickDiscountMonths) : [];
    const paidAmount = thousandInputToVnd(document.getElementById('qf-paid').value);

    if (discountFee > 0 && discountScope === 'months' && discountMonths.length === 0) {
        showToast('Vui lòng chọn ít nhất 1 tháng áp dụng giảm trừ!', 'warning');
        return;
    }

    const students = getStudents().map(s =>
        s.id === studentId ? { ...s, debtFee, discountFee, discountScope, discountMonths, paidAmount } : s
    );
    saveStudents(students);
    closeModal('modal-quick-finance');
    renderTuitionStats();
    renderStudentList();
    showToast('Đã cập nhật giảm trừ & tự động khấu trừ học phí!', 'success');
}

// ---------------- 6. NHẬN XÉT HỌC TẬP (HỖ TRỢ THÊM, SỬA TẠI CHỖ & KHÔNG MẤT DỮ LIỆU) ----------------

function reviewDateToIso(dateStr) {
    if (!dateStr) return new Date().toISOString().split('T')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
    const p = String(dateStr).split('/');
    if (p.length === 3) {
        return `${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}`;
    }
    return new Date().toISOString().split('T')[0];
}

function isoDateToReviewDate(isoStr) {
    if (!isoStr) return '';
    if (isoStr.includes('-')) {
        const p = isoStr.split('-');
        if (p.length === 3) return `${p[2]}/${p[1]}/${p[0]}`;
    }
    return isoStr;
}

function renderReviews() {
    const students = getStudents();
    const select = document.getElementById('review-student-select');
    if (select) {
        const prevSelected = select.value;
        select.innerHTML = '<option value="">-- Chọn học sinh --</option>';
        students.forEach(s => {
            select.innerHTML += `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} (${escapeHtml(s.className)})</option>`;
        });
        if (prevSelected && students.some(s => s.id === prevSelected)) {
            select.value = prevSelected;
        }
    }

    const reviews = getReviews();
    const list = document.getElementById('review-list');
    if (!list) return;
    list.innerHTML = '';

    if (reviews.length === 0) {
        list.innerHTML = `<div class="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 text-center text-slate-400">Chưa có nhận xét nào được tạo</div>`;
        return;
    }

    const editingId = (document.getElementById('review-edit-id')?.value || '').trim();

    reviews.slice().reverse().forEach(r => {
        const std = students.find(s => s.id === r.studentId);
        const name = std ? std.name : (r.studentName || 'Học sinh');
        const isEditingThis = editingId && editingId === r.id;

        list.innerHTML += `
            <div class="bg-white dark:bg-slate-800 p-5 rounded-xl border ${isEditingThis ? 'border-amber-400 ring-2 ring-amber-200 dark:ring-amber-900/60' : 'border-slate-200 dark:border-slate-700'} shadow-sm relative transition">
                <div class="flex justify-between items-start mb-2">
                    <div>
                        <h4 class="font-bold text-slate-800 dark:text-white text-base flex items-center gap-2">
                            <span>${escapeHtml(name)}</span>
                            ${isEditingThis ? '<span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 font-bold">Đang sửa</span>' : ''}
                        </h4>
                        <span class="text-xs text-emerald-600 dark:text-emerald-400 font-semibold"><i class="fa-regular fa-calendar-days mr-1"></i>Ngày học: ${escapeHtml(r.date)}</span>
                    </div>
                    <div class="flex space-x-1">
                        <button type="button" onclick="editReview('${r.id}')" class="p-1.5 text-slate-400 hover:text-amber-600 rounded text-xs" title="Sửa nhận xét">
                            <i class="fa-solid fa-pen"></i>
                        </button>
                        <button type="button" onclick="deleteReview('${r.id}')" class="p-1.5 text-slate-400 hover:text-rose-600 rounded text-xs" title="Xóa">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>
                
                <div class="text-xs text-slate-700 dark:text-slate-300 my-3 bg-slate-50 dark:bg-slate-900/50 p-3.5 rounded-lg border border-slate-100 dark:border-slate-700 leading-relaxed font-medium whitespace-pre-line">${escapeHtml(r.content)}</div>

                <div class="flex flex-wrap justify-end gap-2 pt-1 border-t border-slate-100 dark:border-slate-700">
                    <button type="button" onclick="copyReviewText('${r.id}')" class="px-3 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 rounded text-xs font-semibold flex items-center gap-1">
                        <i class="fa-solid fa-copy"></i> Sao chép văn bản
                    </button>
                    <button type="button" onclick="openReviewCardModal('${r.id}')" class="px-3 py-1.5 theme-bg-primary text-white rounded text-xs font-semibold flex items-center gap-1 shadow-xs hover:opacity-90">
                        <i class="fa-solid fa-image"></i> Xuất Phiếu Ảnh Nhận Xét
                    </button>
                </div>
            </div>
        `;
    });
}

function editReview(reviewId) {
    const rev = getReviews().find(r => r.id === reviewId);
    if (!rev) return;

    const editIdInput = document.getElementById('review-edit-id');
    const select = document.getElementById('review-student-select');
    const dateInput = document.getElementById('review-date');
    const contentInput = document.getElementById('review-content');
    const titleEl = document.getElementById('review-form-title');
    const submitLabelEl = document.getElementById('review-submit-label');
    const cancelBtn = document.getElementById('btn-cancel-review-edit');

    if (editIdInput) editIdInput.value = rev.id;
    if (select && rev.studentId) {
        // Nếu học sinh đã bị xóa khỏi danh sách vẫn cho phép sửa nhận xét cũ mà không mất
        if (!Array.from(select.options).some(o => o.value === rev.studentId)) {
            select.innerHTML += `<option value="${escapeHtml(rev.studentId)}">${escapeHtml(rev.studentName || 'Học sinh cũ')}</option>`;
        }
        select.value = rev.studentId;
    }
    if (dateInput) dateInput.value = reviewDateToIso(rev.date);
    if (contentInput) {
        contentInput.value = rev.content || '';
        contentInput.focus();
    }
    if (titleEl) titleEl.innerText = 'Chỉnh Sửa Nhận Xét';
    if (submitLabelEl) submitLabelEl.innerText = 'Cập Nhật Nhận Xét';
    if (cancelBtn) cancelBtn.classList.remove('hidden');

    renderReviews();
    const formCard = document.getElementById('form-review');
    if (formCard) formCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    showToast('Đang sửa nhận xét — bấm "Cập Nhật Nhận Xét" để lưu', 'info');
}

function cancelEditReview() {
    const editIdInput = document.getElementById('review-edit-id');
    const form = document.getElementById('form-review');
    const titleEl = document.getElementById('review-form-title');
    const submitLabelEl = document.getElementById('review-submit-label');
    const cancelBtn = document.getElementById('btn-cancel-review-edit');

    if (editIdInput) editIdInput.value = '';
    if (form) form.reset();
    const dateInput = document.getElementById('review-date');
    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
    if (titleEl) titleEl.innerText = 'Tạo Nhận Xét Mới';
    if (submitLabelEl) submitLabelEl.innerText = 'Lưu Nhận Xét';
    if (cancelBtn) cancelBtn.classList.add('hidden');
    renderReviews();
}

function handleSaveReview(event) {
    event.preventDefault();
    const editId = (document.getElementById('review-edit-id')?.value || '').trim();
    const studentId = document.getElementById('review-student-select').value;
    const dateInput = document.getElementById('review-date').value;
    const content = document.getElementById('review-content').value.trim();

    if (!studentId || !content) {
        showToast('Vui lòng chọn học sinh và nhập nội dung nhận xét!', 'warning');
        return;
    }

    const std = getStudents().find(s => s.id === studentId);
    const formattedDate = isoDateToReviewDate(dateInput);
    const reviews = getReviews();

    if (editId) {
        const idx = reviews.findIndex(r => r.id === editId);
        if (idx !== -1) {
            reviews[idx] = {
                ...reviews[idx],
                studentId,
                studentName: std ? std.name : (reviews[idx].studentName || 'Học sinh'),
                date: formattedDate,
                content,
                updatedAt: Date.now()
            };
        } else {
            reviews.push({
                id: editId,
                studentId,
                studentName: std ? std.name : 'Học sinh',
                date: formattedDate,
                content,
                updatedAt: Date.now()
            });
        }
        saveReviews(reviews);
        cancelEditReview();
        showToast('Cập nhật nhận xét thành công!', 'success');
    } else {
        reviews.push({
            id: 'rev_' + Date.now(),
            studentId,
            studentName: std ? std.name : 'Học sinh',
            date: formattedDate,
            content,
            updatedAt: Date.now()
        });
        saveReviews(reviews);
        cancelEditReview();
        showToast('Lưu nhận xét thành công!', 'success');
    }
}

function copyReviewText(reviewId) {
    const rev = getReviews().find(r => r.id === reviewId);
    if (!rev) return;
    const std = getStudents().find(s => s.id === rev.studentId);
    const settings = getSettings();
    const studentName = std ? std.name : (rev.studentName || '');

    const text = `KÍNH GỬI PHỤ HUYNH HỌC SINH ${studentName.toUpperCase()}\n` +
                 `---------------------------\n` +
                 `🏫 Trung tâm: ${settings.centerName}\n` +
                 `📅 Ngày học: ${rev.date}\n` +
                 `📝 Nhận xét đánh giá: ${rev.content}\n\n` +
                 `Cảm ơn Phụ huynh đã luôn đồng hành!`;

    navigator.clipboard.writeText(text).then(() => {
        showToast('Đã sao chép nội dung nhận xét!', 'success');
    });
}

function deleteReview(id) {
    if (confirm('Bạn có muốn xóa nhận xét này?')) {
        let reviews = getReviews().filter(r => r.id !== id);
        saveReviews(reviews);
        if ((document.getElementById('review-edit-id')?.value || '') === id) {
            cancelEditReview();
        } else {
            renderReviews();
        }
        showToast('Đã xóa nhận xét', 'info');
    }
}

// ---------------- 7. XUẤT PHIẾU HỌC PHÍ THÀNH ẢNH (HIỂN THỊ & KHẤU TRỪ GIẢM TRỪ) ----------------

function populateReceiptCard(studentId) {
    const std = getStudents().find(s => s.id === studentId);
    if (!std) return;

    const settings = getSettings();
    const monthFilter = document.getElementById('tuition-month-filter').value || new Date().toISOString().slice(0, 7);
    const records = getAttendanceRecords();

    const attendedDates = [];
    records.forEach(r => {
        if (r.date && r.date.startsWith(monthFilter) && r.statuses && r.statuses[studentId] === 'present') {
            const dateParts = r.date.split('-');
            attendedDates.push(`${dateParts[2]}/${dateParts[1]}`);
        }
    });

    const calc = calculateStudentTuition(std, attendedDates.length, monthFilter);
    const hasAdjustments = calc.debtFee > 0 || calc.discountFee > 0 || calc.paidAmount > 0;
    const finalDisplayAmount = calc.paidAmount > 0 ? calc.remainingFee : calc.netFee;

    document.getElementById('receipt-display-center-name').innerText = settings.centerName || 'LỚP HỌC NGUYỄN DỊU';
    document.getElementById('receipt-display-website').innerText = settings.websiteName || 'Trung tâm Gia sư';
    
    document.getElementById('receipt-student-name').innerText = std.name;
    document.getElementById('receipt-unit-price').innerText = formatVnd(calc.feePerSession);
    document.getElementById('receipt-session-count').innerText = `${calc.count} buổi`;

    // Hiển thị các dòng Tạm tính, Nợ tháng trước, Giảm trừ / Chiết khấu, Đã thanh toán
    const subtotalRow = document.getElementById('receipt-subtotal-row');
    const debtRow = document.getElementById('receipt-debt-row');
    const discountRow = document.getElementById('receipt-discount-row');
    const paidRow = document.getElementById('receipt-paid-row');

    if (subtotalRow) {
        subtotalRow.classList.toggle('hidden', !hasAdjustments);
        document.getElementById('receipt-subtotal-amount').innerText = formatVnd(calc.grossFee);
    }
    if (debtRow) {
        debtRow.classList.toggle('hidden', calc.debtFee <= 0);
        document.getElementById('receipt-debt-amount').innerText = '+' + formatVnd(calc.debtFee);
    }
    if (discountRow) {
        discountRow.classList.toggle('hidden', calc.discountFee <= 0);
        document.getElementById('receipt-discount-amount').innerText = '-' + formatVnd(calc.discountFee);
    }
    if (paidRow) {
        paidRow.classList.toggle('hidden', calc.paidAmount <= 0);
        document.getElementById('receipt-paid-amount').innerText = '-' + formatVnd(calc.paidAmount);
    }

    const totalLabelEl = document.getElementById('receipt-total-label');
    if (totalLabelEl) {
        totalLabelEl.innerText = calc.paidAmount > 0 ? 'CÒN PHẢI ĐÓNG' : 'TỔNG HỌC PHÍ';
    }
    document.getElementById('receipt-total-amount').innerText = formatVnd(finalDisplayAmount);
    
    const [year, month] = monthFilter.split('-');
    document.getElementById('receipt-month-title').innerText = `Tháng ${parseInt(month, 10)}`;

    const badgeContainer = document.getElementById('receipt-attendance-badges');
    badgeContainer.innerHTML = '';
    if (attendedDates.length > 0) {
        attendedDates.forEach(d => {
            badgeContainer.innerHTML += `<span class="badge-styled rounded-full shadow-xs"><span>${d}</span></span>`;
        });
    } else {
        badgeContainer.innerHTML = `<span class="text-xs text-slate-400 italic">Chưa có buổi học</span>`;
    }

    const qrImg = document.getElementById('receipt-qr-code');
    if (settings.qrCodeUrl) {
        qrImg.src = settings.qrCodeUrl;
    } else {
        qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=PAYMENT_${std.id}_AMOUNT_${finalDisplayAmount}`;
    }

    const receiptQrTextInfo = document.getElementById('receipt-qr-text-info');
    if (receiptQrTextInfo) {
        receiptQrTextInfo.innerText = settings.qrText ? `STK: ${settings.qrText}` : '';
    }
}

function updateReceiptQuickDiscountNote(std, monthFilter) {
    const noteEl = document.getElementById('receipt-quick-discount-scope-note');
    if (!noteEl || !std) return;
    const [y, m] = monthFilter.split('-');
    if (std.discountScope === 'months') {
        const monthsSummary = formatDiscountMonthsSummary(std, 4);
        noteEl.innerText = `Áp dụng theo tháng (${monthsSummary}) • Nhập ở đây sẽ áp cho T${parseInt(m, 10)}/${y}`;
    } else {
        noteEl.innerText = 'Đang áp dụng tất cả các tháng (đổi phạm vi trong Hồ sơ HS)';
    }
}

function openReceiptModal(studentId) {
    const std = getStudents().find(s => s.id === studentId);
    if (!std) return;

    currentReceiptStudentId = studentId;
    const monthFilter = getActiveTuitionMonth();
    const effectiveDisc = getEffectiveDiscountFee(std, monthFilter);
    const quickDiscInput = document.getElementById('receipt-quick-discount');
    if (quickDiscInput) {
        quickDiscInput.value = vndToThousandInput(effectiveDisc);
    }
    updateReceiptQuickDiscountNote(std, monthFilter);

    populateReceiptCard(studentId);
    changeSyncedCardTheme(getSettings().cardTheme || 'green', false);
    openModal('modal-receipt');
}

function handleReceiptQuickDiscountInput(val) {
    if (!currentReceiptStudentId) return;
    const monthFilter = getActiveTuitionMonth();
    const discountFee = thousandInputToVnd(val);
    let updatedStd = null;

    const students = getStudents().map(s => {
        if (s.id !== currentReceiptStudentId) return s;
        if (s.discountScope === 'months') {
            const months = normalizeDiscountMonths(s.discountMonths);
            if (discountFee > 0) {
                if (!months.includes(monthFilter)) months.push(monthFilter);
                updatedStd = { ...s, discountFee, discountMonths: normalizeDiscountMonths(months) };
            } else {
                const remainingMonths = months.filter(m => m !== monthFilter);
                updatedStd = remainingMonths.length > 0
                    ? { ...s, discountMonths: remainingMonths }
                    : { ...s, discountFee: 0, discountMonths: [] };
            }
            return updatedStd;
        }
        updatedStd = { ...s, discountFee };
        return updatedStd;
    });

    saveStudents(students);
    if (updatedStd) updateReceiptQuickDiscountNote(updatedStd, monthFilter);
    populateReceiptCard(currentReceiptStudentId);
    renderTuitionStats();
    renderStudentList();
}

// ---- Sửa lỗi chữ lệch khi xuất PNG bằng html2canvas ----
// html2canvas tự dàn lại chữ nên chữ trong badge / khung tổng bị trôi xuống. Ảnh (<img>) thì nó
// luôn vẽ đúng vị trí. Vì vậy, ngay trước khi chụp ta đổi các dòng chữ đó thành ảnh nhỏ đã được
// căn giữa theo "mực" của chữ (chiều cao chữ số / chữ hoa), chụp xong thì trả về như cũ.

function renderTextToImage(el, text, scale, refChars) {
    const cs = getComputedStyle(el);
    const fontSize = parseFloat(cs.fontSize) * scale;
    const font = `${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`;
    const ls = parseFloat(cs.letterSpacing);
    const spacing = isNaN(ls) ? 0 : ls * scale;

    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    const apply = () => {
        ctx.font = font;
        ctx.fillStyle = cs.color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
    };
    apply();
    const cap = ctx.measureText(refChars).actualBoundingBoxAscent;
    const m = ctx.measureText(text);
    const extraTop = Math.max(0, m.actualBoundingBoxAscent - cap);
    const extraBottom = Math.max(0, m.actualBoundingBoxDescent);
    const margin = Math.ceil(Math.max(extraTop, extraBottom)) + 2;
    const padX = Math.ceil(2 * scale);
    const textW = Math.ceil(m.width - spacing);

    c.width = textW + padX * 2;
    c.height = Math.ceil(cap) + margin * 2;
    apply();
    ctx.fillText(text, padX, margin + cap);

    return { url: c.toDataURL('image/png'), w: c.width / scale, h: c.height / scale, cap: cap / scale };
}

async function swapReceiptTextForImages(card, scale) {
    const restores = [];
    const loads = [];
    const remember = (el) => { const html = el.innerHTML, style = el.getAttribute('style'); restores.push(() => { el.innerHTML = html; style === null ? el.removeAttribute('style') : el.setAttribute('style', style); }); };
    const makeImg = (info) => {
        const img = new Image();
        img.src = info.url;
        img.style.cssText = `display:block;width:${info.w}px;height:${info.h}px;margin:0;padding:0;`;
        loads.push(img.decode().catch(() => {}));
        return img;
    };
    const centerBox = (el, w, h) => {
        el.style.cssText += `;display:flex;align-items:center;justify-content:center;width:${w}px;height:${h}px;line-height:normal;`;
    };

    try {
        // 1) Badge ngày đi học
        card.querySelectorAll('.badge-styled > span').forEach(span => {
            const text = span.textContent.trim();
            if (!text) return;
            const r = span.getBoundingClientRect();
            const info = renderTextToImage(span, text, scale, '0123456789');
            remember(span);
            span.innerHTML = '';
            span.appendChild(makeImg(info));
            centerBox(span, r.width, r.height);
        });

        // 2) Khung TỔNG HỌC PHÍ
        const box = card.querySelector('.receipt-total-box');
        const label = box && box.querySelector('.receipt-total-label');
        const amount = box && box.querySelector('.receipt-total-amount');
        if (box && label && amount) {
            const lr = label.getBoundingClientRect(), ar = amount.getBoundingClientRect();
            const lInfo = renderTextToImage(label, label.textContent.trim(), scale, 'HN');
            const aInfo = renderTextToImage(amount, amount.textContent.trim(), scale, '0123456789');
            const lMargin = (lr.height - lInfo.cap) / 2;
            const aMargin = (ar.height - aInfo.cap) / 2;

            remember(box); remember(label); remember(amount);
            label.innerHTML = ''; label.appendChild(makeImg(lInfo));
            amount.innerHTML = ''; amount.appendChild(makeImg(aInfo));
            centerBox(label, lr.width, lr.height);
            centerBox(amount, ar.width, ar.height);

            const total = parseFloat(getComputedStyle(box).paddingTop) + parseFloat(getComputedStyle(box).paddingBottom);
            const optical = 1.5;
            const pt = (total + aMargin - lMargin) / 2 + optical;
            box.style.paddingTop = pt + 'px';
            box.style.paddingBottom = (total - pt) + 'px';
        }
        await Promise.all(loads);
    } catch (err) {
        console.error('Không thể căn chữ phiếu, dùng chế độ chụp thường:', err);
    }
    return () => restores.reverse().forEach(fn => fn());
}

async function downloadReceiptAsImage() {
    const cardElement = document.getElementById('receipt-card');
    const editBtn = document.getElementById('btn-edit-qr');
    const SCALE = 4;

    if (editBtn) editBtn.style.display = 'none';
    showToast('Đang khởi tạo ảnh PNG nét (HD)...', 'info');

    let restoreText = () => {};
    try {
        restoreText = await swapReceiptTextForImages(cardElement, SCALE);
        const canvas = await html2canvas(cardElement, {
            scale: SCALE,
            useCORS: true,
            allowTaint: true,
            backgroundColor: '#ffffff'
        });

        const link = document.createElement('a');
        const studentName = document.getElementById('receipt-student-name').innerText.replace(/\s+/g, '_');
        link.download = `PhieuHocPhi_${studentName}.png`;
        link.href = canvas.toDataURL('image/png', 1.0);
        link.click();
        showToast('Đã tải ảnh phiếu học phí thành công!', 'success');
    } catch (err) {
        console.error(err);
        showToast('Có lỗi khi tạo file ảnh phiếu!', 'error');
    } finally {
        restoreText();
        if (editBtn) editBtn.style.display = 'flex';
    }
}

// ---------------- 8. XUẤT PHIẾU NHẬN XÉT DẠNG ẢNH ----------------

function openReviewCardModal(reviewId) {
    const rev = getReviews().find(r => r.id === reviewId);
    if (!rev) return;
    const std = getStudents().find(s => s.id === rev.studentId);
    const settings = getSettings();

    document.getElementById('review-card-center-name').innerText = settings.centerName || 'LỚP HỌC NGUYỄN DỊU';
    document.getElementById('review-card-student').innerText = std ? std.name : (rev.studentName || 'Học sinh');
    document.getElementById('review-card-date').innerText = rev.date;
    document.getElementById('review-card-text').innerText = rev.content;
    document.getElementById('review-card-website').innerText = settings.websiteName || 'Trung tâm Gia sư';

    changeSyncedCardTheme(settings.cardTheme || 'green', false);
    openModal('modal-review-card');
}

function downloadReviewCardAsImage() {
    const cardElement = document.getElementById('review-card-export');
    showToast('Đang tạo ảnh nhận xét sắc nét...', 'info');

    html2canvas(cardElement, {
        scale: 4,
        useCORS: true,
        allowTaint: true,
        backgroundColor: null
    }).then(canvas => {
        const link = document.createElement('a');
        const studentName = document.getElementById('review-card-student').innerText.replace(/\s+/g, '_');
        link.download = `NhanXet_${studentName}.png`;
        link.href = canvas.toDataURL('image/png', 1.0);
        link.click();
        showToast('Tải phiếu ảnh nhận xét thành công!', 'success');
    }).catch(err => {
        console.error(err);
        showToast('Lỗi khi tải ảnh nhận xét!', 'error');
    });
}

// ---------------- 9. XUẤT THỐNG KÊ THÀNH FILE EXCEL (.XLSX) THEO MẪU "PHIẾU THU TIỀN HỌC" ----------------

const EXCEL_FONT = { name: 'Times New Roman', size: 10 };
const EXCEL_THIN = { style: 'thin', color: { argb: 'FF000000' } };
const EXCEL_BORDER = { top: EXCEL_THIN, left: EXCEL_THIN, bottom: EXCEL_THIN, right: EXCEL_THIN };
const EXCEL_MIN_SESSIONS = 10;      // số cột buổi học mặc định
const EXCEL_MONEY_UNIT = 1000;      // ghi tiền theo NGHÌN đồng (150 = 150.000đ). Đặt 1 để ghi đủ số tiền.
const EXCEL_CLASS_COLORS = ['FFFFE8D6', 'FFFCE1E6', 'FFE0F2E4', 'FFDFEEF9', 'FFFFF7D6', 'FFE9E4F7'];
const CHECK_ON = '☑';
const CHECK_OFF = '☐';
const DAY_TO_JS = { CN: 0, Thu2: 1, Thu3: 2, Thu4: 3, Thu5: 4, Thu6: 5, Thu7: 6 };

function excelColLetter(n) {
    let s = '';
    while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
}

function getStudentMonthSessions(std, records, yearNum, monthNum) {
    const monthPrefix = `${yearNum}-${String(monthNum).padStart(2, '0')}`;
    const byDate = new Map();

    const weekdays = new Set((std.fixedSchedule || []).map(sc => DAY_TO_JS[sc.day]).filter(v => v !== undefined));
    if (weekdays.size > 0) {
        const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
        for (let d = 1; d <= daysInMonth; d++) {
            if (weekdays.has(new Date(yearNum, monthNum - 1, d).getDay())) {
                byDate.set(`${monthPrefix}-${String(d).padStart(2, '0')}`, false);
            }
        }
    }

    records.forEach(rec => {
        if (!rec.date || !rec.date.startsWith(monthPrefix) || !rec.statuses) return;
        if (!Object.prototype.hasOwnProperty.call(rec.statuses, std.id)) return;
        byDate.set(rec.date, byDate.get(rec.date) || rec.statuses[std.id] === 'present');
    });

    return [...byDate.keys()].sort().map(date => {
        const [y, m, d] = date.split('-').map(Number);
        return { y, m, d, present: byDate.get(date) };
    });
}

function buildTuitionWorkbook(ExcelLib, monthValue, students, records, settings) {
    const [yearStr, monthStr] = monthValue.split('-');
    const monthNum = parseInt(monthStr, 10);
    const yearNum = parseInt(yearStr, 10);

    const workbook = new ExcelLib.Workbook();
    workbook.creator = (settings && settings.centerName) || 'Lớp Học Nguyễn Dịu';
    workbook.created = new Date();

    const sessionsOf = students.map(std => getStudentMonthSessions(std, records, yearNum, monthNum));
    const N = Math.max(EXCEL_MIN_SESSIONS, ...sessionsOf.map(x => x.length));

    const C_FIRST = 6, C_LAST = 5 + N;
    const C_COUNT = C_LAST + 1;
    const C_FEE = C_LAST + 2;
    const C_MATH = C_LAST + 3;
    const C_DEBT = C_LAST + 4;
    const C_DISC = C_LAST + 5;
    const C_TOTAL = C_LAST + 6;
    const C_PAID = C_LAST + 7;
    const C_REMAIN = C_LAST + 8;
    const LAST_COL = C_REMAIN;
    const L = excelColLetter;

    const ws = workbook.addWorksheet(`Tháng ${monthNum}-${yearNum}`, {
        pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 }
    });

    const widths = [6, 9, 22, 15, 26];
    for (let i = 0; i < N; i++) widths.push(8);
    widths.push(10, 12, 11, 11, 12, 12, 11, 11);
    ws.columns = widths.map(w => ({ width: w }));

    // Dòng 1: tiêu đề tháng
    ws.getRow(1).height = 26;
    const title = ws.getCell('A1');
    title.value = `THÁNG ${monthNum} NĂM ${yearNum}`;
    title.font = { name: 'Times New Roman', size: 16, bold: true, color: { argb: 'FF7B0F0F' } };
    title.alignment = { vertical: 'middle', horizontal: 'left' };

    // Dòng 2: chú thích đơn vị & quy tắc khấu trừ giảm trừ
    ws.getRow(2).height = 18;
    const noteCell = ws.getCell('A2');
    noteCell.value = EXCEL_MONEY_UNIT === 1000
        ? 'Đơn vị tính: nghìn đồng (VD: 150 = 150.000 đ)  •  Cột Giảm trừ tự động khấu trừ vào TỔNG học phí'
        : 'Đơn vị tính: VNĐ  •  Cột Giảm trừ tự động khấu trừ vào TỔNG học phí';
    noteCell.font = { name: 'Times New Roman', size: 9.5, italic: true, color: { argb: 'FF555555' } };
    noteCell.alignment = { vertical: 'middle', horizontal: 'left' };

    // Dòng 3-4: tiêu đề bảng
    ws.getRow(3).height = 22;
    ws.getRow(4).height = 20;
    const put = (col, row, text) => { ws.getCell(row, col).value = text; };
    put(1, 3, 'STT'); put(2, 3, 'LỚP'); put(3, 3, 'HỌ TÊN'); put(4, 3, 'SỐ ĐT'); put(5, 3, 'GHI CHÚ');
    put(C_FIRST, 3, 'CÁC BUỔI HỌC TRONG THÁNG');
    for (let i = 1; i <= N; i++) put(5 + i, 4, `B${i}`);
    put(C_COUNT, 3, 'SỐ BUỔI'); put(C_FEE, 3, 'TIỀN/ BUỔI');
    put(C_MATH, 3, 'TIỀN HỌC CÁC MÔN');
    put(C_MATH, 4, 'Toán'); put(C_DEBT, 4, 'NỢ'); put(C_DISC, 4, 'Giảm trừ');
    put(C_TOTAL, 3, 'TỔNG'); put(C_PAID, 3, 'Đã thu'); put(C_REMAIN, 3, 'Còn');

    [1, 2, 3, 4, 5, C_COUNT, C_FEE, C_TOTAL, C_PAID, C_REMAIN].forEach(c => ws.mergeCells(`${L(c)}3:${L(c)}4`));
    ws.mergeCells(`${L(C_FIRST)}3:${L(C_LAST)}3`);
    ws.mergeCells(`${L(C_MATH)}3:${L(C_DISC)}3`);

    for (let r = 3; r <= 4; r++) {
        for (let c = 1; c <= LAST_COL; c++) {
            const cell = ws.getCell(r, c);
            cell.font = { ...EXCEL_FONT, bold: true, color: { argb: 'FF333333' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F3F5' } };
            cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
            cell.border = EXCEL_BORDER;
        }
    }
    // Nhấn nhẹ tiêu đề cột Giảm trừ
    ws.getCell(4, C_DISC).font = { ...EXCEL_FONT, bold: true, color: { argb: 'FFC2410C' } };
    ws.getCell(4, C_DISC).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF7ED' } };

    // Màu theo lớp
    const classColor = {};
    let colorIdx = 0;
    students.forEach(s => {
        const k = s.className || '';
        if (!(k in classColor)) classColor[k] = EXCEL_CLASS_COLORS[colorIdx++ % EXCEL_CLASS_COLORS.length];
    });

    const money = v => (Number(v) || 0) / EXCEL_MONEY_UNIT;

    const sumCols = {
        [C_MATH]: 0,
        [C_DEBT]: 0,
        [C_DISC]: 0,
        [C_TOTAL]: 0,
        [C_PAID]: 0,
        [C_REMAIN]: 0
    };

    // Dữ liệu: 2 hàng / học sinh, bắt đầu từ hàng 5
    const FIRST = 5;
    students.forEach((std, index) => {
        const top = FIRST + index * 2, bottom = top + 1;
        const sessions = sessionsOf[index];
        const presentCount = sessions.filter(x => x.present).length;

        const fee = money(std.feePerSession);
        const debt = money(std.debtFee);
        const discount = Math.abs(money(getEffectiveDiscountFee(std, monthValue)));
        const paid = money(std.paidAmount);
        const mathFee = presentCount * fee;
        const total = Math.max(0, mathFee + debt - discount);
        const remain = total - paid;

        sumCols[C_MATH] += mathFee;
        sumCols[C_DEBT] += debt;
        sumCols[C_DISC] += discount;
        sumCols[C_TOTAL] += total;
        sumCols[C_PAID] += paid;
        sumCols[C_REMAIN] += remain;

        ws.getRow(top).height = 21;
        ws.getRow(bottom).height = 19;

        ws.getCell(top, 1).value = index + 1;
        ws.getCell(top, 2).value = std.className || '';
        ws.getCell(top, 3).value = std.name || '';
        ws.getCell(top, 4).value = std.parentPhone || std.phone || '';
        ws.getCell(top, 5).value = std.note || '';

        for (let b = 0; b < N; b++) {
            const col = C_FIRST + b, sess = sessions[b];
            const dateCell = ws.getCell(top, col);
            dateCell.value = sess ? new Date(Date.UTC(sess.y, sess.m - 1, sess.d)) : null;
            ws.getCell(bottom, col).value = sess && sess.present ? CHECK_ON : CHECK_OFF;
        }

        const rngBottom = `${L(C_FIRST)}${bottom}:${L(C_LAST)}${bottom}`;
        ws.getCell(top, C_COUNT).value = { formula: `COUNTIF(${rngBottom},"${CHECK_ON}")`, result: presentCount };
        ws.getCell(top, C_FEE).value = fee;
        ws.getCell(top, C_MATH).value = { formula: `${L(C_COUNT)}${top}*${L(C_FEE)}${top}`, result: mathFee };
        ws.getCell(top, C_DEBT).value = debt || null;
        ws.getCell(top, C_DISC).value = discount || null;
        ws.getCell(top, C_TOTAL).value = { formula: `MAX(0,SUM(${L(C_MATH)}${top}:${L(C_DEBT)}${top})-ABS(${L(C_DISC)}${top}))`, result: total };
        ws.getCell(top, C_PAID).value = paid || null;
        ws.getCell(top, C_REMAIN).value = { formula: `${L(C_TOTAL)}${top}-${L(C_PAID)}${top}`, result: remain };

        [1, 2, 3, 4, 5, C_COUNT, C_FEE, C_MATH, C_DEBT, C_DISC, C_TOTAL, C_PAID, C_REMAIN]
            .forEach(c => ws.mergeCells(`${L(c)}${top}:${L(c)}${bottom}`));

        for (let r = top; r <= bottom; r++) {
            for (let c = 1; c <= LAST_COL; c++) {
                const cell = ws.getCell(r, c);
                cell.font = { ...EXCEL_FONT };
                cell.border = EXCEL_BORDER;
                if (c === 1 || c === 2 || (c >= C_FIRST && c <= C_COUNT)) {
                    cell.alignment = { vertical: 'middle', horizontal: 'center' };
                } else if (c >= C_FEE) {
                    cell.alignment = { vertical: 'middle', horizontal: 'right' };
                    cell.numFmt = '#,##0';
                } else {
                    cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: c === 5 };
                }
            }
        }
        ws.getCell(top, 4).numFmt = '@';

        // Định dạng nổi bật ô Giảm trừ (hiển thị dấu "-" rõ ràng là số tiền được giảm)
        const discCell = ws.getCell(top, C_DISC);
        discCell.numFmt = '-#,##0;-#,##0;""';
        if (discount > 0) {
            discCell.font = { ...EXCEL_FONT, bold: true, color: { argb: 'FFC2410C' } };
            discCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF7ED' } };
        }
        ws.getCell(top, C_TOTAL).font = { ...EXCEL_FONT, bold: true, color: { argb: 'FF047857' } };

        for (let c = C_FIRST; c <= C_LAST; c++) {
            const cell = ws.getCell(top, c);
            cell.numFmt = 'dd/mm';
            cell.font = { ...EXCEL_FONT, bold: true, color: { argb: 'FF444444' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: classColor[std.className || ''] } };
            const chk = ws.getCell(bottom, c);
            chk.font = { name: 'Segoe UI Symbol', size: 12, color: { argb: 'FF2E7D32' } };
            chk.alignment = { vertical: 'middle', horizontal: 'center' };
            chk.dataValidation = { type: 'list', allowBlank: true, formulae: [`"${CHECK_ON},${CHECK_OFF}"`], showErrorMessage: false };
        }
    });

    // Dòng "Tổng" ngay sau danh sách học sinh
    const totalRow = FIRST + students.length * 2;
    const lastRow = totalRow - 1;
    ws.getRow(totalRow).height = 22;
    ws.getCell(totalRow, C_FEE).value = 'Tổng';
    if (students.length > 0) {
        [C_MATH, C_DEBT, C_DISC, C_TOTAL, C_PAID, C_REMAIN].forEach(c => {
            ws.getCell(totalRow, c).value = {
                formula: `SUM(${L(c)}${FIRST}:${L(c)}${lastRow})`,
                result: sumCols[c]
            };
        });
    }
    for (let c = 1; c <= LAST_COL; c++) {
        const cell = ws.getCell(totalRow, c);
        cell.font = { ...EXCEL_FONT, bold: true };
        cell.alignment = { vertical: 'middle', horizontal: c >= C_FEE ? 'right' : 'center' };
        if (c > C_FEE) cell.numFmt = '#,##0';
    }
    ws.getCell(totalRow, C_FEE).alignment = { vertical: 'middle', horizontal: 'center' };
    ws.getCell(totalRow, C_DISC).numFmt = '-#,##0;-#,##0;0';
    if (sumCols[C_DISC] > 0) {
        ws.getCell(totalRow, C_DISC).font = { ...EXCEL_FONT, bold: true, color: { argb: 'FFC2410C' } };
    }
    ws.getCell(totalRow, C_TOTAL).font = { ...EXCEL_FONT, bold: true, color: { argb: 'FF047857' } };

    ws.views = [{ state: 'frozen', xSplit: 0, ySplit: 4 }];
    return { workbook, sessionColumns: N };
}

async function exportTuitionToExcel() {
    try {
        if (typeof ExcelJS === 'undefined') {
            showToast('Chưa tải xong thư viện ExcelJS. Vui lòng kiểm tra kết nối mạng!', 'error');
            return;
        }

        const monthValue = document.getElementById('tuition-month-filter').value || new Date().toISOString().slice(0, 7);
        const [yearStr, monthStr] = monthValue.split('-');
        const monthNum = parseInt(monthStr, 10);
        const yearNum = parseInt(yearStr, 10);

        showToast(`Đang khởi tạo file Excel Thống kê Tháng ${monthNum}/${yearNum}...`, 'info');

        const { workbook, sessionColumns } = buildTuitionWorkbook(
            ExcelJS, monthValue, getStudents(), getAttendanceRecords(), getSettings()
        );

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const fileName = `Thong_ke_thang_${String(monthNum).padStart(2, '0')}_${yearNum}.xlsx`;

        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);

        const extra = sessionColumns > EXCEL_MIN_SESSIONS ? ` (bảng tự mở rộng lên ${sessionColumns} buổi)` : '';
        showToast(`Đã xuất file Excel ${fileName} thành công!${extra}`, 'success');
    } catch (err) {
        console.error('Lỗi khi xuất file Excel:', err);
        showToast('Có lỗi xảy ra khi tạo file Excel!', 'error');
    }
}
