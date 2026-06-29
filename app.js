// ==================== LOCAL STORAGE HELPERS ====================
function saveData(key, data) {
    localStorage.setItem('fm_' + key, JSON.stringify(data));
}

function loadData(key, fallback) {
    const d = localStorage.getItem('fm_' + key);
    return d ? JSON.parse(d) : fallback;
}

function todayStr() {
    return new Date().toISOString().split('T')[0];
}

// ==================== DATE FILTER HELPERS ====================
function getStartOfWeek() {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const start = new Date(d.setDate(diff));
    start.setHours(0, 0, 0, 0);
    return start;
}

function filterByPeriod(items, period, dateField) {
    if (period === 'all') return items;

    const now = new Date();
    now.setHours(23, 59, 59, 999);

    return items.filter(item => {
        const d = item[dateField];
        if (!d) return false;
        const itemDate = new Date(d);

        if (period === 'today') {
            const today = new Date();
            return itemDate.toDateString() === today.toDateString();
        } else if (period === 'week') {
            return itemDate >= getStartOfWeek() && itemDate <= now;
        } else if (period === 'month') {
            return itemDate.getMonth() === now.getMonth() && itemDate.getFullYear() === now.getFullYear();
        }
        return true;
    });
}

// ==================== STATE ====================
let salary = loadData('salary', 0);
let expenses = loadData('expenses', []);
let investments = loadData('investments', []);
let monthlyExpenses = loadData('monthlyExpenses', []);
let activeExpFilter = 'all';
let activeSavFilter = 'all';

// ==================== TAB NAVIGATION ====================
document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(tab.dataset.tab).classList.add('active');

        // Refresh filtered views when switching to them
        if (tab.dataset.tab === 'allExpenses') renderAllExpenses();
        if (tab.dataset.tab === 'allSavings') renderAllSavings();
    });
});

// ==================== SALARY BAR ====================
function getTotalExpenses() {
    return expenses.reduce((sum, e) => sum + e.amount, 0);
}

function getTotalSaved() {
    return investments.reduce((sum, e) => sum + e.amount, 0);
}

function updateSalaryBar() {
    const spent = getTotalExpenses();
    const saved = getTotalSaved();
    const remaining = salary - spent - saved;

    document.getElementById('dispSalary').textContent = '₹' + salary.toFixed(2);
    document.getElementById('dispSpent').textContent = '₹' + spent.toFixed(2);
    document.getElementById('dispSaved').textContent = '₹' + saved.toFixed(2);

    const remEl = document.getElementById('dispRemaining');
    remEl.textContent = '₹' + remaining.toFixed(2);
    remEl.style.color = remaining >= 0 ? '#27ae60' : '#e74c3c';
}

document.getElementById('setSalary').addEventListener('click', () => {
    const val = parseFloat(document.getElementById('monthlySalary').value) || 0;
    if (val <= 0) {
        alert('Please enter a valid salary.');
        return;
    }
    salary = val;
    saveData('salary', salary);
    updateSalaryBar();
});

if (salary > 0) {
    document.getElementById('monthlySalary').value = salary;
}

// ==================== SAVINGS CALCULATOR ====================
const periodTypeSelect = document.getElementById('savingsPeriodType');
const periodLabel = document.getElementById('periodLabel');
const enableInterest = document.getElementById('enableInterest');
const interestFields = document.getElementById('interestFields');

periodTypeSelect.addEventListener('change', () => {
    periodLabel.textContent = periodTypeSelect.value === 'days' ? 'Days' : 'Months';
});

enableInterest.addEventListener('change', () => {
    interestFields.classList.toggle('hidden', !enableInterest.checked);
});

document.getElementById('calcSavings').addEventListener('click', () => {
    const amount = parseFloat(document.getElementById('savingsAmount').value) || 0;
    const period = parseInt(document.getElementById('savingsPeriod').value) || 0;
    const periodType = periodTypeSelect.value;

    if (amount <= 0 || period <= 0) {
        alert('Please enter a valid amount and period.');
        return;
    }

    const totalDays = periodType === 'months' ? period * 30 : period;
    const perDay = amount / totalDays;

    let interest = 0;
    let finalAmount = amount;

    if (enableInterest.checked) {
        const rate = parseFloat(document.getElementById('interestRate').value) || 0;
        const timeInYears = totalDays / 365;
        interest = amount * rate * timeInYears / 100;
        finalAmount = amount + interest;
    }

    document.getElementById('resTotalSaved').textContent = '₹' + amount.toFixed(2);
    document.getElementById('resPerDay').textContent = '₹' + perDay.toFixed(2);
    document.getElementById('resInterest').textContent = '₹' + interest.toFixed(2);
    document.getElementById('resFinal').textContent = '₹' + finalAmount.toFixed(2);
    document.getElementById('savingsResult').classList.remove('hidden');
});

// ==================== EXPENSE TRACKER ====================
function renderExpenses() {
    const tbody = document.getElementById('expenseBody');
    tbody.innerHTML = '';

    let total = 0;
    expenses.forEach((exp, i) => {
        total += exp.amount;
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${i + 1}</td>
            <td>${exp.name}</td>
            <td>${exp.category}</td>
            <td>₹${exp.amount.toFixed(2)}</td>
            <td><button class="btn btn-sm" onclick="removeExpense(${i})">Delete</button></td>
        `;
        tbody.appendChild(tr);
    });

    document.getElementById('expenseTotal').textContent = '₹' + total.toFixed(2);
    updateSalaryBar();
}

window.removeExpense = function(index) {
    expenses.splice(index, 1);
    saveData('expenses', expenses);
    renderExpenses();
};

document.getElementById('addExpense').addEventListener('click', () => {
    const name = document.getElementById('expName').value.trim();
    const amount = parseFloat(document.getElementById('expAmount').value) || 0;
    const category = document.getElementById('expCategory').value;

    if (!name || amount <= 0) {
        alert('Please enter a valid expense name and amount.');
        return;
    }

    expenses.push({ name, amount, category, date: todayStr() });
    saveData('expenses', expenses);
    document.getElementById('expName').value = '';
    document.getElementById('expAmount').value = '';
    renderExpenses();
});

// ==================== MONTHLY OVERVIEW ====================
function renderMonthlyExpenses() {
    const tbody = document.getElementById('monthlyExpBody');
    tbody.innerHTML = '';

    monthlyExpenses.forEach((exp, i) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${i + 1}</td>
            <td>${exp.name}</td>
            <td>₹${exp.amount.toFixed(2)}</td>
            <td><button class="btn btn-sm" onclick="removeMonthlyExp(${i})">Delete</button></td>
        `;
        tbody.appendChild(tr);
    });
}

window.removeMonthlyExp = function(index) {
    monthlyExpenses.splice(index, 1);
    saveData('monthlyExpenses', monthlyExpenses);
    renderMonthlyExpenses();
};

document.getElementById('addMonthlyExp').addEventListener('click', () => {
    const name = document.getElementById('monthExpName').value.trim();
    const amount = parseFloat(document.getElementById('monthExpAmount').value) || 0;

    if (!name || amount <= 0) {
        alert('Please enter a valid expense name and amount.');
        return;
    }

    monthlyExpenses.push({ name, amount });
    saveData('monthlyExpenses', monthlyExpenses);
    document.getElementById('monthExpName').value = '';
    document.getElementById('monthExpAmount').value = '';
    renderMonthlyExpenses();
});

document.getElementById('calcMonthly').addEventListener('click', () => {
    const income = parseFloat(document.getElementById('monthlyIncome').value) || 0;
    const savingsGoal = parseFloat(document.getElementById('monthlySavingsGoal').value) || 0;

    if (income <= 0) {
        alert('Please enter your monthly income.');
        return;
    }

    const totalExp = monthlyExpenses.reduce((sum, e) => sum + e.amount, 0);
    const remaining = income - totalExp;
    const afterSavings = remaining - savingsGoal;

    document.getElementById('resIncome').textContent = '₹' + income.toFixed(2);
    document.getElementById('resExpenses').textContent = '₹' + totalExp.toFixed(2);
    document.getElementById('resGoal').textContent = '₹' + savingsGoal.toFixed(2);

    const remEl = document.getElementById('resRemaining');
    remEl.textContent = '₹' + remaining.toFixed(2);
    remEl.className = remaining >= 0 ? 'positive' : 'negative';

    const afterEl = document.getElementById('resAfterSavings');
    afterEl.textContent = '₹' + afterSavings.toFixed(2);
    afterEl.className = afterSavings >= 0 ? 'positive' : 'negative';

    const statusEl = document.getElementById('resStatus');
    if (afterSavings >= 0) {
        statusEl.textContent = 'On track! You can meet your savings goal.';
        statusEl.className = 'positive';
    } else {
        statusEl.textContent = 'Over budget! Reduce expenses or lower savings goal.';
        statusEl.className = 'negative';
    }

    document.getElementById('monthlyResult').classList.remove('hidden');
});

// ==================== SAVINGS & INVESTMENTS ====================
function renderInvestments() {
    const tbody = document.getElementById('investmentBody');
    tbody.innerHTML = '';

    let totalSaved = 0;
    let totalInvested = 0;

    investments.forEach((inv, i) => {
        if (inv.type === 'Savings') {
            totalSaved += inv.amount;
        } else {
            totalInvested += inv.amount;
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${i + 1}</td>
            <td>${inv.name}</td>
            <td>${inv.type}</td>
            <td>₹${inv.amount.toFixed(2)}</td>
            <td>${inv.date || '-'}</td>
            <td>${inv.note || '-'}</td>
            <td><button class="btn btn-sm" onclick="removeInvestment(${i})">Delete</button></td>
        `;
        tbody.appendChild(tr);
    });

    document.getElementById('invTotalSaved').textContent = '₹' + totalSaved.toFixed(2);
    document.getElementById('invTotalInvested').textContent = '₹' + totalInvested.toFixed(2);
    document.getElementById('invGrandTotal').textContent = '₹' + (totalSaved + totalInvested).toFixed(2);
    updateSalaryBar();
}

window.removeInvestment = function(index) {
    investments.splice(index, 1);
    saveData('investments', investments);
    renderInvestments();
};

document.getElementById('addInvestment').addEventListener('click', () => {
    const name = document.getElementById('invName').value.trim();
    const amount = parseFloat(document.getElementById('invAmount').value) || 0;
    const type = document.getElementById('invType').value;
    const date = document.getElementById('invDate').value || todayStr();
    const note = document.getElementById('invNote').value.trim();

    if (!name || amount <= 0) {
        alert('Please enter a valid name and amount.');
        return;
    }

    investments.push({ name, amount, type, date, note });
    saveData('investments', investments);
    document.getElementById('invName').value = '';
    document.getElementById('invAmount').value = '';
    document.getElementById('invDate').value = '';
    document.getElementById('invNote').value = '';
    renderInvestments();
});

// ==================== ALL EXPENSES (FILTERED) ====================
function renderAllExpenses() {
    const filtered = filterByPeriod(expenses, activeExpFilter, 'date');
    const tbody = document.getElementById('allExpBody');
    tbody.innerHTML = '';

    let total = 0;
    filtered.forEach((exp, i) => {
        total += exp.amount;
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${i + 1}</td>
            <td>${exp.name}</td>
            <td>${exp.category}</td>
            <td>₹${exp.amount.toFixed(2)}</td>
            <td>${exp.date || '-'}</td>
        `;
        tbody.appendChild(tr);
    });

    document.getElementById('allExpTotal').textContent = '₹' + total.toFixed(2);
}

// ==================== ALL SAVINGS (FILTERED) ====================
function renderAllSavings() {
    const filtered = filterByPeriod(investments, activeSavFilter, 'date');
    const tbody = document.getElementById('allSavBody');
    tbody.innerHTML = '';

    let total = 0;
    filtered.forEach((inv, i) => {
        total += inv.amount;
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${i + 1}</td>
            <td>${inv.name}</td>
            <td>${inv.type}</td>
            <td>₹${inv.amount.toFixed(2)}</td>
            <td>${inv.date || '-'}</td>
            <td>${inv.note || '-'}</td>
        `;
        tbody.appendChild(tr);
    });

    document.getElementById('allSavTotal').textContent = '₹' + total.toFixed(2);
}

// ==================== FILTER BUTTON HANDLERS ====================
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const target = btn.dataset.target;
        const filter = btn.dataset.filter;

        // Update active state for this filter group
        btn.parentElement.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        if (target === 'allExp') {
            activeExpFilter = filter;
            renderAllExpenses();
        } else if (target === 'allSav') {
            activeSavFilter = filter;
            renderAllSavings();
        }
    });
});

// ==================== INIT ====================
renderExpenses();
renderMonthlyExpenses();
renderInvestments();
renderAllExpenses();
renderAllSavings();
updateSalaryBar();
