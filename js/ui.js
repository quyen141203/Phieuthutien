/**
 * Quản lý UI, Modal (chống cắt mép trên màn nhỏ), Toast, Tùy biến Giao diện & Xem trước nhập tiền (.000)
 */

let currentFormSchedule = [];

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    
    const toast = document.createElement('div');
    const bgColors = {
        success: 'bg-emerald-600',
        error: 'bg-rose-600',
        info: 'bg-indigo-600',
        warning: 'bg-amber-600'
    };

    toast.className = `toast ${bgColors[type] || 'bg-slate-800'} text-white px-4 py-3 rounded-xl shadow-xl flex items-center space-x-2 text-sm z-[100] min-w-[260px]`;
    toast.innerHTML = `
        <i class="fa-solid ${type === 'success' ? 'fa-circle-check' : (type === 'error' ? 'fa-triangle-exclamation' : 'fa-circle-info')} text-lg"></i>
        <span class="flex-1 font-medium">${message}</span>
    `;

    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3200);
}

function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));

    const activeSection = document.getElementById(`view-${tabId}`);
    const activeBtn = document.getElementById(`tab-btn-${tabId}`);

    if (activeSection) activeSection.classList.remove('hidden');
    if (activeBtn) activeBtn.classList.add('active');

    if (tabId === 'students') renderStudentList();
    if (tabId === 'attendance') populateAttendanceControls();
    if (tabId === 'timetable') renderTimetable();
    if (tabId === 'tuition') renderTuitionStats();
    if (tabId === 'reviews') renderReviews();
}

function openModal(modalId) {
    const m = document.getElementById(modalId);
    if (m) {
        m.classList.remove('hidden');
        m.scrollTop = 0;
    }
}

function closeModal(modalId) {
    const m = document.getElementById(modalId);
    if (m) m.classList.add('hidden');
}

// ---------------- CẤU HÌNH GIAO DIỆN & MÀU SẮC ----------------

function applyThemeSettings() {
    const settings = getSettings();
    
    const htmlEl = document.documentElement;
    const toggleIcon = document.getElementById('theme-toggle-icon');
    const btnLight = document.getElementById('btn-mode-light');
    const btnDark = document.getElementById('btn-mode-dark');

    if (settings.darkMode) {
        htmlEl.classList.add('dark');
        htmlEl.classList.remove('light');
        if (toggleIcon) toggleIcon.className = 'fa-solid fa-sun text-amber-400';
        if (btnDark) {
            btnDark.className = 'px-3 py-1 rounded-md text-xs font-semibold transition flex items-center gap-1.5 bg-slate-800 text-white shadow-xs';
        }
        if (btnLight) {
            btnLight.className = 'px-3 py-1 rounded-md text-xs font-semibold transition flex items-center gap-1.5 text-slate-500 dark:text-slate-400';
        }
    } else {
        htmlEl.classList.remove('dark');
        htmlEl.classList.add('light');
        if (toggleIcon) toggleIcon.className = 'fa-solid fa-moon text-amber-300';
        if (btnLight) {
            btnLight.className = 'px-3 py-1 rounded-md text-xs font-semibold transition flex items-center gap-1.5 bg-white text-slate-800 shadow-xs';
        }
        if (btnDark) {
            btnDark.className = 'px-3 py-1 rounded-md text-xs font-semibold transition flex items-center gap-1.5 text-slate-500 dark:text-slate-400';
        }
    }

    const activeAccent = settings.appAccent || 'emerald';
    const bodyEl = document.body;
    bodyEl.classList.remove('theme-emerald', 'theme-blue', 'theme-indigo', 'theme-purple', 'theme-pink', 'theme-amber');
    bodyEl.classList.add(`theme-${activeAccent}`);

    // Đánh dấu màu chủ đạo đang chọn trong modal Cài đặt
    document.querySelectorAll('.accent-picker-btn[data-accent]').forEach(btn => {
        const isSelected = btn.getAttribute('data-accent') === activeAccent;
        btn.classList.toggle('ring-2', isSelected);
        btn.classList.toggle('ring-offset-1', isSelected);
        btn.classList.toggle('ring-emerald-500', isSelected);
    });

    const headerName = document.getElementById('header-center-name');
    if (headerName) headerName.innerText = settings.centerName || 'LỚP HỌC NGUYỄN DỊU';

    changeSyncedCardTheme(settings.cardTheme || 'green', false);
}

function toggleDarkMode() {
    const settings = getSettings();
    settings.darkMode = !settings.darkMode;
    saveSettings(settings);
    applyThemeSettings();
    showToast(`Đã chuyển sang chế độ ${settings.darkMode ? 'Tối (Dark Mode)' : 'Sáng (Light Mode)'}`, 'info');
}

function setDarkMode(isDark) {
    const settings = getSettings();
    settings.darkMode = isDark;
    saveSettings(settings);
    applyThemeSettings();
}

function setAppAccent(accentColor) {
    const settings = getSettings();
    settings.appAccent = accentColor;
    saveSettings(settings);
    applyThemeSettings();
    showToast(`Đã đổi màu chủ đạo thành ${accentColor.toUpperCase()}`, 'success');
}

function changeSyncedCardTheme(themeName, saveToStorage = true) {
    const validThemes = ['green', 'blue', 'purple', 'pink', 'yellow', 'gray'];
    const safeTheme = validThemes.includes(themeName) ? themeName : 'green';

    if (saveToStorage) {
        const settings = getSettings();
        settings.cardTheme = safeTheme;
        saveSettings(settings);
    }

    const receiptCard = document.getElementById('receipt-card');
    const reviewCard = document.getElementById('review-card-export');
    const themeClasses = validThemes.map(t => `card-theme-${t}`);

    if (receiptCard) {
        themeClasses.forEach(c => receiptCard.classList.remove(c));
        receiptCard.classList.add(`card-theme-${safeTheme}`);
    }

    if (reviewCard) {
        themeClasses.forEach(c => reviewCard.classList.remove(c));
        reviewCard.classList.add(`card-theme-${safeTheme}`);
    }

    // Highlight nút màu đang chọn trên cả Phiếu Học Phí và Phiếu Nhận Xét
    document.querySelectorAll('.card-theme-btn[data-card-theme]').forEach(btn => {
        const isCurrent = btn.getAttribute('data-card-theme') === safeTheme;
        btn.classList.toggle('active-card-theme', isCurrent);
    });
}

// ---------------- ĐIỀU CHỈNH LỊCH HỌC VÀ THỜI GIAN CỤ THỂ ----------------

function renderScheduleListInForm() {
    const container = document.getElementById('schedule-list-container');
    if (!container) return;
    container.innerHTML = '';

    if (currentFormSchedule.length === 0) {
        container.innerHTML = `<div class="text-xs text-slate-400 italic py-1 text-center">Chưa chọn lịch học nào trong tuần</div>`;
        return;
    }

    currentFormSchedule.forEach((item, index) => {
        const dayName = DAY_LABELS[item.day] || item.day;
        container.innerHTML += `
            <div class="flex items-center justify-between bg-white dark:bg-slate-700 p-2 rounded-lg border border-slate-200 dark:border-slate-600 text-xs shadow-2xs">
                <div class="flex items-center space-x-2">
                    <span class="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 font-bold text-[11px]">${dayName}</span>
                    <span class="font-mono text-slate-700 dark:text-slate-200 font-semibold"><i class="fa-regular fa-clock text-slate-400 mr-1"></i>${item.startTime} - ${item.endTime}</span>
                </div>
                <button type="button" onclick="removeScheduleItemFromForm(${index})" class="text-slate-400 hover:text-rose-500 p-1 rounded" title="Xóa khung giờ">
                    <i class="fa-solid fa-xmark text-sm"></i>
                </button>
            </div>
        `;
    });
}

function addScheduleItemFromForm() {
    const day = document.getElementById('sched-input-day').value;
    const startTime = document.getElementById('sched-input-start').value;
    const endTime = document.getElementById('sched-input-end').value;

    if (!startTime || !endTime) {
        showToast('Vui lòng chọn đầy đủ giờ bắt đầu và kết thúc', 'warning');
        return;
    }

    if (startTime >= endTime) {
        showToast('Giờ kết thúc phải lớn hơn giờ bắt đầu', 'warning');
        return;
    }

    const exists = currentFormSchedule.some(s => s.day === day && s.startTime === startTime && s.endTime === endTime);
    if (exists) {
        showToast('Khung giờ này đã tồn tại', 'warning');
        return;
    }

    currentFormSchedule.push({ day, startTime, endTime });
    const dayOrder = { 'Thu2': 1, 'Thu3': 2, 'Thu4': 3, 'Thu5': 4, 'Thu6': 5, 'Thu7': 6, 'CN': 7 };
    currentFormSchedule.sort((a, b) => {
        if (dayOrder[a.day] !== dayOrder[b.day]) return dayOrder[a.day] - dayOrder[b.day];
        return a.startTime.localeCompare(b.startTime);
    });

    renderScheduleListInForm();
    showToast('Đã thêm khung giờ học', 'success');
}

function removeScheduleItemFromForm(index) {
    currentFormSchedule.splice(index, 1);
    renderScheduleListInForm();
}

// ---------------- CHỌN THÁNG ÁP DỤNG GIẢM TRỪ TRONG FORM HỌC SINH ----------------

let currentFormDiscountMonths = [];
let currentDiscountPickerYear = new Date().getFullYear();

function getActiveTuitionMonth() {
    const el = document.getElementById('tuition-month-filter');
    return (el && el.value) ? el.value : new Date().toISOString().slice(0, 7);
}

function getSelectedDiscountScope() {
    const checked = document.querySelector('input[name="student-discount-scope"]:checked');
    return checked && checked.value === 'months' ? 'months' : 'all';
}

function setSelectedDiscountScope(scope) {
    const val = scope === 'months' ? 'months' : 'all';
    document.querySelectorAll('input[name="student-discount-scope"]').forEach(r => {
        r.checked = (r.value === val);
    });
}

function handleDiscountScopeChange() {
    const scope = getSelectedDiscountScope();
    const picker = document.getElementById('student-discount-months-picker');
    if (picker) {
        picker.classList.toggle('hidden', scope !== 'months');
    }
    // Nếu vừa chuyển sang "Chỉ các tháng đã chọn" và chưa có tháng nào, gợi ý chọn sẵn tháng đang xem
    if (scope === 'months' && currentFormDiscountMonths.length === 0) {
        const activeMonth = getActiveTuitionMonth();
        if (/^\d{4}-\d{2}$/.test(activeMonth)) {
            currentFormDiscountMonths = [activeMonth];
            currentDiscountPickerYear = parseInt(activeMonth.split('-')[0], 10) || currentDiscountPickerYear;
        }
    }
    renderDiscountMonthsGrid();
    updateStudentFeePreview();
}

function changeDiscountPickerYear(delta) {
    currentDiscountPickerYear += delta;
    renderDiscountMonthsGrid();
}

function toggleDiscountMonth(ym) {
    if (!/^\d{4}-\d{2}$/.test(ym)) return;
    const idx = currentFormDiscountMonths.indexOf(ym);
    if (idx >= 0) {
        currentFormDiscountMonths.splice(idx, 1);
    } else {
        currentFormDiscountMonths.push(ym);
    }
    currentFormDiscountMonths = normalizeDiscountMonths(currentFormDiscountMonths);
    renderDiscountMonthsGrid();
    updateStudentFeePreview();
}

function selectActiveFilterDiscountMonth() {
    const activeMonth = getActiveTuitionMonth();
    if (!/^\d{4}-\d{2}$/.test(activeMonth)) return;
    if (!currentFormDiscountMonths.includes(activeMonth)) {
        currentFormDiscountMonths.push(activeMonth);
        currentFormDiscountMonths = normalizeDiscountMonths(currentFormDiscountMonths);
    }
    currentDiscountPickerYear = parseInt(activeMonth.split('-')[0], 10) || currentDiscountPickerYear;
    renderDiscountMonthsGrid();
    updateStudentFeePreview();
}

function clearSelectedDiscountMonths() {
    currentFormDiscountMonths = [];
    renderDiscountMonthsGrid();
    updateStudentFeePreview();
}

function renderDiscountMonthsGrid() {
    const yearEl = document.getElementById('student-discount-picker-year');
    const gridEl = document.getElementById('student-discount-months-grid');
    const tagsEl = document.getElementById('student-discount-selected-tags');
    if (!gridEl) return;

    if (yearEl) yearEl.innerText = `Năm ${currentDiscountPickerYear}`;

    const activeMonth = getActiveTuitionMonth();
    let html = '';
    for (let m = 1; m <= 12; m++) {
        const mm = String(m).padStart(2, '0');
        const ym = `${currentDiscountPickerYear}-${mm}`;
        const active = currentFormDiscountMonths.includes(ym);
        const isCurrent = ym === activeMonth;
        html += `
            <button type="button" onclick="toggleDiscountMonth('${ym}')"
                class="py-1.5 px-2 rounded-lg text-xs font-bold border transition relative ${
                    active
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : isCurrent
                            ? 'bg-white dark:bg-slate-700 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700 hover:bg-rose-50 dark:hover:bg-rose-900/30'
                            : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-rose-400'
                }">
                T${m}
            </button>
        `;
    }
    gridEl.innerHTML = html;

    if (tagsEl) {
        if (currentFormDiscountMonths.length === 0) {
            tagsEl.innerHTML = '<span class="text-rose-600 dark:text-rose-400 italic">Chưa chọn tháng nào. Vui lòng tích ít nhất 1 tháng để áp dụng giảm trừ.</span>';
        } else {
            tagsEl.innerHTML = currentFormDiscountMonths.map(ym => {
                const [y, m] = ym.split('-');
                return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800 font-semibold">
                    T${parseInt(m, 10)}/${y}
                    <button type="button" onclick="toggleDiscountMonth('${ym}')" class="hover:text-rose-900 dark:hover:text-white font-bold leading-none">&times;</button>
                </span>`;
            }).join('');
        }
    }
}

// ---------------- XEM TRƯỚC SỐ TIỀN KHI NHẬP (.000 đ) ----------------

function updateStudentFeePreview() {
    const box = document.getElementById('student-fee-live-preview');
    if (!box) return;

    const studentId = document.getElementById('student-id').value;
    const feeVnd = thousandInputToVnd(document.getElementById('student-fee').value);
    const debtVnd = thousandInputToVnd(document.getElementById('student-debt').value);
    const discountVnd = thousandInputToVnd(document.getElementById('student-discount').value);
    const paidVnd = thousandInputToVnd(document.getElementById('student-paid').value);
    const discountScope = getSelectedDiscountScope();
    const discountMonths = normalizeDiscountMonths(currentFormDiscountMonths);

    const monthFilter = getActiveTuitionMonth();

    let attendedCount = 0;
    if (studentId) {
        const records = getAttendanceRecords();
        records.forEach(r => {
            if (r.date && r.date.startsWith(monthFilter) && r.statuses && r.statuses[studentId] === 'present') {
                attendedCount++;
            }
        });
    }

    const summaryParts = [
        `<span>Đơn giá: <strong class="text-slate-800 dark:text-white">${formatVnd(feeVnd)}</strong>/buổi</span>`
    ];
    if (debtVnd > 0) summaryParts.push(`<span>Nợ cũ: <strong class="text-amber-600 dark:text-amber-400">+${formatVnd(debtVnd)}</strong></span>`);
    if (discountVnd > 0) {
        const scopeLabel = discountScope === 'months'
            ? ` (${formatDiscountMonthsSummary({ discountScope, discountMonths }, 3)})`
            : ' (Mọi tháng)';
        summaryParts.push(`<span>Giảm trừ: <strong class="text-rose-600 dark:text-rose-400">-${formatVnd(discountVnd)}</strong><span class="text-[10px] opacity-80">${scopeLabel}</span></span>`);
    }
    if (paidVnd > 0) summaryParts.push(`<span>Đã thu: <strong class="text-emerald-600 dark:text-emerald-400">${formatVnd(paidVnd)}</strong></span>`);

    let monthCalcHtml = '';
    if (studentId) {
        const calc = calculateStudentTuition({
            feePerSession: feeVnd,
            debtFee: debtVnd,
            discountFee: discountVnd,
            discountScope,
            discountMonths,
            paidAmount: paidVnd
        }, attendedCount, monthFilter);
        const [y, m] = monthFilter.split('-');
        const notAppliedNote = (discountVnd > 0 && calc.discountFee === 0 && discountScope === 'months')
            ? ` <span class="text-slate-400 italic">(không giảm T${parseInt(m, 10)}/${y})</span>`
            : '';
        monthCalcHtml = `
            <div class="mt-1.5 pt-1.5 border-t border-emerald-200/70 dark:border-slate-600 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span class="text-slate-600 dark:text-slate-300">
                    Dự tính T${parseInt(m, 10)}/${y} (<b>${attendedCount} buổi</b>):
                    ${formatVnd(calc.grossFee)}${calc.debtFee > 0 ? ` + ${formatVnd(calc.debtFee)}` : ''}${calc.discountFee > 0 ? ` <span class="text-rose-600 dark:text-rose-400 font-bold">- ${formatVnd(calc.discountFee)}</span>` : notAppliedNote}
                </span>
                <span class="font-bold text-emerald-700 dark:text-emerald-300">Phải đóng: ${formatVnd(calc.netFee)}</span>
            </div>
        `;
    }

    box.innerHTML = `
        <div class="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
            ${summaryParts.join(' <span class="opacity-40">•</span> ')}
        </div>
        ${monthCalcHtml}
    `;
}

function openStudentModal(studentId = null) {
    const modal = document.getElementById('modal-student');
    const form = document.getElementById('form-student');
    if (!modal || !form) return;
    
    form.reset();

    const activeMonth = getActiveTuitionMonth();
    const activeYear = parseInt(activeMonth.split('-')[0], 10) || new Date().getFullYear();

    if (studentId) {
        document.getElementById('modal-student-title').innerText = 'Chỉnh Sửa Hồ Sơ Học Sinh';
        const students = getStudents();
        const std = students.find(s => s.id === studentId);
        if (std) {
            document.getElementById('student-id').value = std.id;
            document.getElementById('student-name').value = std.name;
            document.getElementById('student-class').value = std.className;
            document.getElementById('student-fee').value = vndToThousandInput(std.feePerSession);
            document.getElementById('student-parent-name').value = std.parentName || '';
            document.getElementById('student-phone').value = std.parentPhone || std.phone || '';
            document.getElementById('student-note').value = std.note || '';
            document.getElementById('student-debt').value = vndToThousandInput(std.debtFee);
            document.getElementById('student-discount').value = vndToThousandInput(std.discountFee ?? std.discount);
            document.getElementById('student-paid').value = vndToThousandInput(std.paidAmount);
            currentFormSchedule = std.fixedSchedule ? [...std.fixedSchedule] : [];
            currentFormDiscountMonths = normalizeDiscountMonths(std.discountMonths);
            setSelectedDiscountScope(std.discountScope === 'months' ? 'months' : 'all');
            currentDiscountPickerYear = currentFormDiscountMonths.length > 0
                ? (parseInt(currentFormDiscountMonths[0].split('-')[0], 10) || activeYear)
                : activeYear;
        }
    } else {
        document.getElementById('modal-student-title').innerText = 'Thêm Học Sinh Mới';
        document.getElementById('student-id').value = '';
        document.getElementById('student-fee').value = '';
        document.getElementById('student-debt').value = 0;
        document.getElementById('student-discount').value = 0;
        document.getElementById('student-paid').value = 0;
        currentFormSchedule = [];
        currentFormDiscountMonths = [];
        setSelectedDiscountScope('all');
        currentDiscountPickerYear = activeYear;
    }

    const picker = document.getElementById('student-discount-months-picker');
    if (picker) {
        picker.classList.toggle('hidden', getSelectedDiscountScope() !== 'months');
    }
    renderDiscountMonthsGrid();
    renderScheduleListInForm();
    updateStudentFeePreview();
    openModal('modal-student');
}

function closeStudentModal() {
    closeModal('modal-student');
}
