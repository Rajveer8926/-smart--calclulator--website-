// SmartCalc Ledger - Core Javascript Application Logic

// Initial State
let state = {
  transactions: [],
  catalog: [
    { id: 'cat_1', name: 'Milk (1L)', price: 60, icon: '🥛' },
    { id: 'cat_2', name: 'Bread (White)', price: 30, icon: '🍞' },
    { id: 'cat_3', name: 'Eggs (Dozen)', price: 80, icon: '🥚' },
    { id: 'cat_4', name: 'Rice (1kg)', price: 75, icon: '🌾' },
    { id: 'cat_5', name: 'Refined Oil (1L)', price: 135, icon: '🛢️' },
    { id: 'cat_6', name: 'Sugar (1kg)', price: 45, icon: '🍬' },
    { id: 'cat_7', name: 'Tea Powder (250g)', price: 90, icon: '🍵' },
    { id: 'cat_8', name: 'Wheat Flour (5kg)', price: 210, icon: '🍞' },
    { id: 'cat_9', name: 'Soap Bar', price: 25, icon: '🧼' },
    { id: 'cat_10', name: 'Biscuit Packet', price: 20, icon: '🍪' },
    { id: 'cat_11', name: 'Soft Drink (500ml)', price: 40, icon: '🥤' },
    { id: 'cat_12', name: 'Salt Packet (1kg)', price: 22, icon: '🧂' },
  ],
  currentBill: {
    items: [],
    customerName: '',
    customerPhone: '',
    paymentMethod: 'cash',
    transactionType: 'sale', // 'sale' or 'expense'
    notes: ''
  },
  activeTab: 'ledger',
  theme: 'dark' // Default to dark for premium look
};

// DOM Elements cache
let elements = {};

function initDOMElements() {
  elements = {
    // Theme
    themeToggle: document.getElementById('theme-toggle'),
    themeIcon: document.getElementById('theme-icon'),
    
    // Calculator
    calcHistory: document.getElementById('calc-history'),
    calcInput: document.getElementById('calc-input'),
    calcKeys: document.querySelectorAll('.calc-key'),
    
    // Parser
    parserTextarea: document.getElementById('parser-textarea'),
    btnParseAdd: document.getElementById('btn-parse-add'),
    parserHelpTrigger: document.getElementById('parser-help-trigger'),
    parserHelpModal: document.getElementById('parser-help-modal'),
    closeParserHelp: document.getElementById('close-parser-help'),
    
    // Active Bill
    billItemsList: document.getElementById('bill-items-list'),
    billTotalAmount: document.getElementById('bill-total-amount'),
    billCustomerName: document.getElementById('bill-cust-name'),
    billCustomerPhone: document.getElementById('bill-cust-phone'),
    billPaymentMethod: document.getElementById('bill-payment-method'),
    billTransactionType: document.getElementById('bill-tx-type'),
    billNotes: document.getElementById('bill-notes'),
    btnClearBill: document.getElementById('btn-clear-bill'),
    btnSaveBill: document.getElementById('btn-save-bill'),
    btnPrintBill: document.getElementById('btn-print-bill'),
    
    // Tabs Navigation
    tabButtons: document.querySelectorAll('.tab-btn'),
    tabContents: document.querySelectorAll('.tab-content'),
    
    // Ledger Tab
    ledgerTableBody: document.getElementById('ledger-table-body'),
    ledgerSearch: document.getElementById('ledger-search'),
    ledgerFilterType: document.getElementById('ledger-filter-type'),
    ledgerFilterPayment: document.getElementById('ledger-filter-payment'),
    
    // Udhar Tab
    udharGrid: document.getElementById('udhar-grid'),
    udharSearch: document.getElementById('udhar-search'),
    payCreditModal: document.getElementById('pay-credit-modal'),
    closePayCreditModal: document.getElementById('close-pay-credit-modal'),
    payCreditName: document.getElementById('pay-credit-name'),
    payCreditOutstanding: document.getElementById('pay-credit-outstanding'),
    payCreditAmountInput: document.getElementById('pay-credit-amount'),
    btnConfirmPayCredit: document.getElementById('btn-confirm-pay-credit'),
    
    // Catalog Tab
    catalogGrid: document.getElementById('catalog-grid'),
    
    // KPI Cards
    kpiSales: document.getElementById('kpi-sales'),
    kpiExpenses: document.getElementById('kpi-expenses'),
    kpiUdhar: document.getElementById('kpi-udhar'),
    kpiNet: document.getElementById('kpi-net'),
    
    // Charts
    chartContainer: document.getElementById('chart-container'),
    topItemsList: document.getElementById('top-items-list'),
    paymentSplitList: document.getElementById('payment-split-list'),
    
    // Export/Import
    btnExportCSV: document.getElementById('btn-export-csv'),
    btnBackupJSON: document.getElementById('btn-backup-json'),
    btnRestoreJSON: document.getElementById('btn-restore-json'),
    fileRestoreInput: document.getElementById('file-restore-input'),
    
    // Printable Area
    receiptPrintArea: document.getElementById('receipt-print-area'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastText: document.getElementById('toast-text')
  };
}

// LocalStorage helpers
function saveToLocalStorage() {
  localStorage.setItem('smartcalc_state', JSON.stringify({
    transactions: state.transactions,
    catalog: state.catalog,
    theme: state.theme
  }));
}

function loadFromLocalStorage() {
  const saved = localStorage.getItem('smartcalc_state');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed.transactions) state.transactions = parsed.transactions;
      if (parsed.catalog) state.catalog = parsed.catalog;
      if (parsed.theme) state.theme = parsed.theme;
    } catch (e) {
      console.error("Error parsing stored state", e);
    }
  }
}

// Toast Notifications
function showToast(message, type = 'success') {
  elements.toastText.textContent = message;
  elements.toast.className = 'toast active ' + type;
  
  setTimeout(() => {
    elements.toast.classList.remove('active');
  }, 3000);
}

// Smart Parser Engine
function parseTextToItems(text) {
  if (!text || !text.trim()) return [];
  
  // Split items by commas or newlines
  const lines = text.split(/[\n,]+/);
  const parsedItems = [];
  
  for (let line of lines) {
    line = line.trim();
    if (!line) continue;
    
    let qty = 1;
    let price = 0;
    let name = "";
    
    // Regular Expressions
    // Regex 1: Explicit multiplier: e.g. "2 x 40 milk", "milk 2 @ 40", "bread 2*15"
    const explicitMultRegex = /(\d+(?:\.\d+)?)\s*[x*@]\s*(\d+(?:\.\d+)?)/i;
    
    // Regex 2: Qty - Name - Price: e.g. "3 milk 40", "2 chocolate chip cookies 15.50"
    const qtyNamePriceRegex = /^(\d+(?:\.\d+)?)\s+([^0-9]+)\s+(\d+(?:\.\d+)?)$/;
    
    // Regex 3: Name - Qty - Price: e.g. "milk 2 40"
    const nameQtyPriceRegex = /^([^0-9]+)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)$/;
    
    // Regex 4: Name - Price: e.g. "cheese 120", "tomato soup 35.00"
    const namePriceRegex = /^([^0-9]+)\s+(\d+(?:\.\d+)?)$/;
    
    // Regex 5: Qty - Name: e.g. "3 apples", "2 soap bars" (price is 0, to be updated later)
    const qtyNameRegex = /^(\d+(?:\.\d+)?)\s+([^0-9]+)$/;

    let match;
    
    if ((match = line.match(explicitMultRegex))) {
      qty = parseFloat(match[1]);
      price = parseFloat(match[2]);
      // Remove multiplier match from line to isolate item name
      name = line.replace(explicitMultRegex, '').trim();
    } else if ((match = line.match(qtyNamePriceRegex))) {
      qty = parseFloat(match[1]);
      name = match[2];
      price = parseFloat(match[3]);
    } else if ((match = line.match(nameQtyPriceRegex))) {
      name = match[1];
      qty = parseFloat(match[2]);
      price = parseFloat(match[3]);
    } else if ((match = line.match(namePriceRegex))) {
      name = match[1];
      qty = 1;
      price = parseFloat(match[2]);
    } else if ((match = line.match(qtyNameRegex))) {
      qty = parseFloat(match[1]);
      name = match[2];
      price = 0;
    } else {
      // Fallback
      name = line;
      qty = 1;
      price = 0;
    }
    
    // Cleanup item name from leftover symbols and whitespaces
    name = name.replace(/^[\s,x*@#\-_]+|[\s,x*@#\-_]+$/gi, '').trim();
    if (!name) name = "General Item";
    
    parsedItems.push({
      id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      name: name,
      qty: qty,
      price: price,
      total: qty * price
    });
  }
  
  return parsedItems;
}

// Calculator Logic
let calcCurrentExpr = '';
let calcLastResult = '';

function handleCalculatorClick(keyVal) {
  if (keyVal === 'C') {
    calcCurrentExpr = '';
    calcLastResult = '';
    elements.calcHistory.textContent = '';
    elements.calcInput.textContent = '0';
  } else if (keyVal === '⌫') {
    calcCurrentExpr = calcCurrentExpr.slice(0, -1);
    elements.calcInput.textContent = calcCurrentExpr || '0';
  } else if (keyVal === '=') {
    try {
      if (!calcCurrentExpr) return;
      // Sanitize expression (only allow mathematical characters)
      const sanitized = calcCurrentExpr.replace(/[^0-9+\-*/().]/g, '');
      const result = eval(sanitized);
      
      elements.calcHistory.textContent = calcCurrentExpr + ' =';
      calcLastResult = result.toString();
      elements.calcInput.textContent = Number(result).toLocaleString('en-IN', { maximumFractionDigits: 2 });
      calcCurrentExpr = calcLastResult; // Set expression to result for compounding
    } catch (err) {
      elements.calcInput.textContent = 'Error';
      calcCurrentExpr = '';
    }
  } else if (keyVal === '+ Add') {
    // Add current calculator value as a general item to the bill
    let val = parseFloat(elements.calcInput.textContent.replace(/,/g, ''));
    if (!isNaN(val) && val > 0) {
      addItemToBill('Calc Item', 1, val);
      showToast(`Added Calc Item: ₹${val}`);
    }
  } else {
    // Prevent multiple consecutive operator inputs
    const operators = ['+', '-', '*', '/'];
    if (operators.includes(keyVal) && operators.includes(calcCurrentExpr.slice(-1))) {
      calcCurrentExpr = calcCurrentExpr.slice(0, -1) + keyVal;
    } else {
      calcCurrentExpr += keyVal;
    }
    elements.calcInput.textContent = calcCurrentExpr;
  }
}

// Bill / Cart Operations
function addItemToBill(name, qty, price) {
  // Check if item already exists with exact same price
  const existingIndex = state.currentBill.items.findIndex(
    item => item.name.toLowerCase() === name.toLowerCase() && item.price === price
  );
  
  if (existingIndex > -1) {
    state.currentBill.items[existingIndex].qty += qty;
    state.currentBill.items[existingIndex].total = state.currentBill.items[existingIndex].qty * price;
  } else {
    state.currentBill.items.push({
      id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      name: name,
      qty: qty,
      price: price,
      total: qty * price
    });
  }
  
  renderBill();
}

function removeItemFromBill(itemId) {
  state.currentBill.items = state.currentBill.items.filter(item => item.id !== itemId);
  renderBill();
}

function clearBill() {
  state.currentBill.items = [];
  state.currentBill.customerName = '';
  state.currentBill.customerPhone = '';
  state.currentBill.paymentMethod = 'cash';
  state.currentBill.transactionType = 'sale';
  state.currentBill.notes = '';
  
  elements.billCustomerName.value = '';
  elements.billCustomerPhone.value = '';
  elements.billPaymentMethod.value = 'cash';
  elements.billTransactionType.value = 'sale';
  elements.billNotes.value = '';
  elements.parserTextarea.value = '';
  
  renderBill();
}

function renderBill() {
  elements.billItemsList.innerHTML = '';
  let subtotal = 0;
  
  state.currentBill.items.forEach(item => {
    subtotal += item.total;
    
    const itemEl = document.createElement('div');
    itemEl.className = 'bill-item';
    itemEl.innerHTML = `
      <div class="bill-item-details">
        <span class="bill-item-name">${item.name}</span>
        <span class="bill-item-calc">${item.qty} × ₹${item.price.toFixed(2)}</span>
      </div>
      <div class="bill-item-right">
        <span class="bill-item-price">₹${item.total.toFixed(2)}</span>
        <button class="bill-item-remove" data-id="${item.id}">×</button>
      </div>
    `;
    
    // Remove handler
    itemEl.querySelector('.bill-item-remove').addEventListener('click', (e) => {
      removeItemFromBill(e.target.dataset.id);
    });
    
    elements.billItemsList.appendChild(itemEl);
  });
  
  elements.billTotalAmount.textContent = '₹' + subtotal.toFixed(2);
}

// Save Current Bill to Ledger Database
function saveBill() {
  const items = state.currentBill.items;
  if (items.length === 0) {
    showToast('Add some items to the bill first!', 'danger');
    return;
  }
  
  const total = items.reduce((sum, item) => sum + item.total, 0);
  const type = elements.billTransactionType.value;
  const paymentMethod = elements.billPaymentMethod.value;
  const customerName = elements.billCustomerName.value.trim() || (type === 'sale' ? 'General Customer' : 'General Vendor');
  const customerPhone = elements.billCustomerPhone.value.trim();
  const notes = elements.billNotes.value.trim();
  
  const tx = {
    id: 'tx_' + Date.now(),
    date: new Date().toISOString(),
    type: type,
    items: JSON.parse(JSON.stringify(items)),
    total: total,
    paymentMethod: paymentMethod,
    customerName: customerName,
    customerPhone: customerPhone,
    notes: notes
  };
  
  state.transactions.unshift(tx); // Add to beginning
  saveToLocalStorage();
  
  // Refresh UI
  renderKPICards();
  renderLedgerTable();
  renderUdharGrid();
  renderAnalytics();
  
  showToast(`Transaction saved successfully! Total: ₹${total.toFixed(2)}`);
  
  // Clear the invoice card
  clearBill();
}

// KPI Dashboard Calculations
function renderKPICards() {
  let todaySales = 0;
  let todayExpenses = 0;
  let totalUdhar = 0;
  
  const todayStr = new Date().toDateString();
  
  state.transactions.forEach(tx => {
    const txDate = new Date(tx.date).toDateString();
    
    if (tx.type === 'sale') {
      if (txDate === todayStr) {
        todaySales += tx.total;
      }
    } else if (tx.type === 'expense') {
      if (txDate === todayStr) {
        todayExpenses += tx.total;
      }
    }
  });
  
  // Outstanding Udhar calculation (unpaid balance per customer credit entries)
  // Let's group all credits/udhar transactions and subtract payments
  const creditBalances = {};
  state.transactions.forEach(tx => {
    const nameKey = tx.customerName.toLowerCase().trim();
    if (!nameKey || nameKey.includes('general customer') || nameKey.includes('general vendor')) return;
    
    if (tx.paymentMethod === 'credit') {
      // It's outstanding credit
      if (tx.type === 'sale') {
        creditBalances[nameKey] = (creditBalances[nameKey] || 0) + tx.total;
      } else {
        // Expense with credit means we owe money to supplier. But for simplicity,
        // we track only customer credit (Udhar) given to customer.
      }
    } else if (tx.paymentMethod === 'settle') {
      // This is a payment made to settle credit
      creditBalances[nameKey] = (creditBalances[nameKey] || 0) - tx.total;
    }
  });
  
  Object.values(creditBalances).forEach(bal => {
    if (bal > 0) totalUdhar += bal;
  });
  
  const netProfit = todaySales - todayExpenses;
  
  elements.kpiSales.textContent = '₹' + todaySales.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  elements.kpiExpenses.textContent = '₹' + todayExpenses.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  elements.kpiUdhar.textContent = '₹' + totalUdhar.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  elements.kpiNet.textContent = (netProfit >= 0 ? '+' : '-') + '₹' + Math.abs(netProfit).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  
  // Accent styling for net profit card
  if (netProfit >= 0) {
    elements.kpiNet.parentElement.querySelector('.stat-icon').style.backgroundColor = 'var(--success-light)';
    elements.kpiNet.parentElement.querySelector('.stat-icon').style.color = 'var(--success-color)';
    elements.kpiNet.style.color = 'var(--success-color)';
  } else {
    elements.kpiNet.parentElement.querySelector('.stat-icon').style.backgroundColor = 'var(--danger-light)';
    elements.kpiNet.parentElement.querySelector('.stat-icon').style.color = 'var(--danger-color)';
    elements.kpiNet.style.color = 'var(--danger-color)';
  }
}

// Tab 1: Ledger Table Renderer
function renderLedgerTable() {
  const searchQuery = elements.ledgerSearch.value.toLowerCase().trim();
  const filterType = elements.ledgerFilterType.value;
  const filterPayment = elements.ledgerFilterPayment.value;
  
  elements.ledgerTableBody.innerHTML = '';
  
  const filteredTx = state.transactions.filter(tx => {
    // Search filter
    const matchesSearch = tx.customerName.toLowerCase().includes(searchQuery) ||
                          tx.customerPhone.includes(searchQuery) ||
                          tx.id.toLowerCase().includes(searchQuery) ||
                          tx.items.some(item => item.name.toLowerCase().includes(searchQuery));
    
    // Type filter
    const matchesType = filterType === 'all' || tx.type === filterType;
    
    // Payment filter
    const matchesPayment = filterPayment === 'all' || tx.paymentMethod === filterPayment;
    
    return matchesSearch && matchesType && matchesPayment;
  });
  
  if (filteredTx.length === 0) {
    elements.ledgerTableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">
          No transactions found matching the criteria.
        </td>
      </tr>
    `;
    return;
  }
  
  filteredTx.forEach(tx => {
    const tr = document.createElement('tr');
    tr.className = tx.type === 'sale' ? 'income-row' : 'expense-row';
    
    const itemsSummary = tx.items.map(item => `${item.qty}×${item.name}`).join(', ');
    const displayDate = new Date(tx.date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
    
    // Determine payment method label class
    let badgeClass = 'badge-cash';
    if (tx.paymentMethod === 'upi' || tx.paymentMethod === 'digital') badgeClass = 'badge-upi';
    if (tx.paymentMethod === 'card') badgeClass = 'badge-card';
    if (tx.paymentMethod === 'credit') badgeClass = 'badge-credit';
    if (tx.paymentMethod === 'settle') badgeClass = 'badge-cash'; // Settlement shows cash back
    
    tr.innerHTML = `
      <td style="font-family: var(--font-mono); font-size: 0.8rem; font-weight: 500;">${tx.id.substring(3)}</td>
      <td>${displayDate}</td>
      <td>
        <span class="badge ${tx.type === 'sale' ? 'badge-sale' : 'badge-expense'}">${tx.type}</span>
      </td>
      <td>
        <div><strong>${tx.customerName}</strong></div>
        <div class="table-item-summary" title="${itemsSummary}">${itemsSummary || tx.notes || 'N/A'}</div>
      </td>
      <td>
        <span class="badge ${badgeClass}">${tx.paymentMethod === 'settle' ? 'Settlement' : tx.paymentMethod}</span>
      </td>
      <td style="font-family: var(--font-mono); font-weight: 600;">₹${tx.total.toFixed(2)}</td>
      <td>
        <button class="btn btn-outline btn-icon-only btn-print-row" data-id="${tx.id}" style="width: 32px; height: 32px; font-size: 0.85rem;" title="Print Receipt">🖨️</button>
        <button class="btn btn-outline btn-icon-only btn-delete-row" data-id="${tx.id}" style="width: 32px; height: 32px; font-size: 0.85rem;" title="Delete Record">🗑️</button>
      </td>
    `;
    
    // Bind click actions
    tr.querySelector('.btn-print-row').addEventListener('click', (e) => {
      e.stopPropagation();
      printReceipt(tx.id);
    });
    
    tr.querySelector('.btn-delete-row').addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm('Are you sure you want to delete this record? This action cannot be undone.')) {
        deleteTransaction(tx.id);
      }
    });
    
    elements.ledgerTableBody.appendChild(tr);
  });
}

function deleteTransaction(txId) {
  state.transactions = state.transactions.filter(tx => tx.id !== txId);
  saveToLocalStorage();
  
  renderKPICards();
  renderLedgerTable();
  renderUdharGrid();
  renderAnalytics();
  
  showToast('Transaction record deleted.');
}

// Tab 2: Udhar Book Grid Renderer
let activeUdharCustomerKey = '';

function renderUdharGrid() {
  const searchQuery = elements.udharSearch.value.toLowerCase().trim();
  elements.udharGrid.innerHTML = '';
  
  // Calculate customer credit balance
  const customerCredits = {}; // key: nameKey, value: { name, phone, outstandingBalance }
  
  state.transactions.forEach(tx => {
    // Only track actual customer credits
    const nameKey = tx.customerName.toLowerCase().trim();
    if (!nameKey || nameKey.includes('general customer') || nameKey.includes('general vendor')) return;
    
    if (!customerCredits[nameKey]) {
      customerCredits[nameKey] = {
        name: tx.customerName,
        phone: tx.customerPhone || 'No Phone',
        balance: 0
      };
    }
    
    if (tx.paymentMethod === 'credit') {
      if (tx.type === 'sale') {
        customerCredits[nameKey].balance += tx.total;
      }
    } else if (tx.paymentMethod === 'settle') {
      customerCredits[nameKey].balance -= tx.total;
    }
  });
  
  // Filter search
  const customers = Object.values(customerCredits).filter(cust => {
    return cust.name.toLowerCase().includes(searchQuery) || cust.phone.includes(searchQuery);
  });
  
  if (customers.length === 0) {
    elements.udharGrid.innerHTML = `
      <div style="grid-column: span 12; text-align: center; color: var(--text-muted); padding: 2rem;">
        No outstanding credits/udhar accounts found.
      </div>
    `;
    return;
  }
  
  customers.forEach(cust => {
    // Only display customers who have non-zero balances (or who recently paid up)
    if (Math.abs(cust.balance) < 0.01) return;
    
    const card = document.createElement('div');
    card.className = 'udhar-card';
    card.innerHTML = `
      <div class="udhar-card-header">
        <div>
          <div class="udhar-card-name">${cust.name}</div>
          <div class="udhar-card-phone">📞 ${cust.phone}</div>
        </div>
        <div class="badge badge-credit">${cust.balance > 0 ? 'Udhar' : 'Surplus'}</div>
      </div>
      <div class="udhar-card-amount">₹${cust.balance.toFixed(2)}</div>
      <div class="udhar-card-actions">
        <button class="btn btn-success btn-settle-credit" data-name="${cust.name}" data-balance="${cust.balance}">💸 Settle Payment</button>
      </div>
    `;
    
    card.querySelector('.btn-settle-credit').addEventListener('click', (e) => {
      openSettleCreditModal(e.target.dataset.name, parseFloat(e.target.dataset.balance));
    });
    
    elements.udharGrid.appendChild(card);
  });
}

function openSettleCreditModal(name, balance) {
  activeUdharCustomerKey = name;
  elements.payCreditName.textContent = name;
  elements.payCreditOutstanding.textContent = '₹' + balance.toFixed(2);
  elements.payCreditAmountInput.value = balance;
  
  elements.payCreditModal.classList.add('active');
}

function closePayCreditModal() {
  elements.payCreditModal.classList.remove('active');
  activeUdharCustomerKey = '';
}

function submitSettleCredit() {
  const settleAmount = parseFloat(elements.payCreditAmountInput.value);
  if (isNaN(settleAmount) || settleAmount <= 0) {
    showToast('Please enter a valid payment amount.', 'danger');
    return;
  }
  
  // Save as a special settlement transaction
  const tx = {
    id: 'tx_settle_' + Date.now(),
    date: new Date().toISOString(),
    type: 'sale', // Cash inflow
    items: [{
      id: 'settle_item',
      name: 'Credit Balance Settlement',
      qty: 1,
      price: settleAmount,
      total: settleAmount
    }],
    total: settleAmount,
    paymentMethod: 'settle', // Custom payment type
    customerName: activeUdharCustomerKey,
    customerPhone: '',
    notes: `Settled outstanding credit balance`
  };
  
  state.transactions.unshift(tx);
  saveToLocalStorage();
  
  renderKPICards();
  renderLedgerTable();
  renderUdharGrid();
  renderAnalytics();
  
  showToast(`Settle payment of ₹${settleAmount.toFixed(2)} recorded for ${activeUdharCustomerKey}`);
  closePayCreditModal();
}

// Tab 3: Analytics and Charts Engine (SVG Custom Drawing)
function renderAnalytics() {
  renderSalesChart();
  renderTopItemsList();
  renderPaymentSplit();
}

function renderSalesChart() {
  elements.chartContainer.innerHTML = '';
  
  // Aggregate sales for the last 7 days
  const dailyData = {};
  const last7Days = [];
  
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toDateString();
    dailyData[dateStr] = 0;
    
    // Short label, e.g., "05 Jul"
    last7Days.push({
      dateStr: dateStr,
      label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    });
  }
  
  state.transactions.forEach(tx => {
    if (tx.type === 'sale') {
      const txDateStr = new Date(tx.date).toDateString();
      if (dailyData[txDateStr] !== undefined) {
        dailyData[txDateStr] += tx.total;
      }
    }
  });
  
  const dataVals = last7Days.map(day => dailyData[day.dateStr]);
  const maxVal = Math.max(...dataVals, 1000); // minimum scale peak at 1000
  
  // Draw custom SVG
  const width = 600;
  const height = 250;
  const margin = { top: 20, right: 20, bottom: 40, left: 50 };
  const chartWidth = width - margin.left - margin.right;
  const chartHeight = height - margin.top - margin.bottom;
  
  const barWidth = 40;
  const barSpacing = (chartWidth - (barWidth * 7)) / 8;
  
  let svgContent = `<svg viewBox="0 0 ${width} ${height}" class="svg-chart" xmlns="http://www.w3.org/2000/svg">`;
  
  // 1. Draw Grid lines
  const gridlines = 4;
  for (let i = 0; i <= gridlines; i++) {
    const yVal = margin.top + (chartHeight / gridlines) * i;
    const priceVal = maxVal - (maxVal / gridlines) * i;
    svgContent += `
      <line x1="${margin.left}" y1="${yVal}" x2="${width - margin.right}" y2="${yVal}" class="chart-gridline" />
      <text x="${margin.left - 10}" y="${yVal + 4}" class="chart-label" text-anchor="end">₹${Math.round(priceVal)}</text>
    `;
  }
  
  // 2. Draw Axis lines
  svgContent += `
    <line x1="${margin.left}" y1="${height - margin.bottom}" x2="${width - margin.right}" y2="${height - margin.bottom}" class="chart-axis" />
    <line x1="${margin.left}" y1="${margin.top}" x2="${margin.left}" y2="${height - margin.bottom}" class="chart-axis" />
  `;
  
  // 3. Draw Bars and labels
  last7Days.forEach((day, index) => {
    const val = dailyData[day.dateStr];
    const barHeight = (val / maxVal) * chartHeight;
    const x = margin.left + barSpacing + index * (barWidth + barSpacing);
    const y = height - margin.bottom - barHeight;
    
    svgContent += `
      <g>
        <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="4" class="chart-bar">
          <title>${day.label}: ₹${val.toFixed(2)}</title>
        </rect>
        <text x="${x + barWidth / 2}" y="${height - margin.bottom + 20}" class="chart-label" text-anchor="middle">${day.label}</text>
        ${val > 0 ? `<text x="${x + barWidth / 2}" y="${y - 8}" class="chart-label-value">₹${Math.round(val)}</text>` : ''}
      </g>
    `;
  });
  
  svgContent += `</svg>`;
  elements.chartContainer.innerHTML = svgContent;
}

function renderTopItemsList() {
  elements.topItemsList.innerHTML = '';
  
  // Aggregate items sold
  const itemCounts = {};
  state.transactions.forEach(tx => {
    if (tx.type === 'sale') {
      tx.items.forEach(item => {
        itemCounts[item.name] = (itemCounts[item.name] || 0) + item.qty;
      });
    }
  });
  
  // Sort
  const sortedItems = Object.entries(itemCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5); // top 5
    
  if (sortedItems.length === 0) {
    elements.topItemsList.innerHTML = `<div style="text-align: center; color: var(--text-muted); font-size: 0.85rem; padding: 1rem;">No items sold yet.</div>`;
    return;
  }
  
  sortedItems.forEach(([name, count]) => {
    const row = document.createElement('div');
    row.className = 'top-item-row';
    row.innerHTML = `
      <span style="font-size: 0.85rem; font-weight: 500;">${name}</span>
      <span style="font-family: var(--font-mono); font-size: 0.85rem; font-weight: 700; color: var(--accent-color);">${count} sold</span>
    `;
    elements.topItemsList.appendChild(row);
  });
}

function renderPaymentSplit() {
  elements.paymentSplitList.innerHTML = '';
  
  const paymentTotals = { cash: 0, card: 0, upi: 0, credit: 0 };
  let totalSales = 0;
  
  state.transactions.forEach(tx => {
    if (tx.type === 'sale' && tx.paymentMethod !== 'settle') {
      paymentTotals[tx.paymentMethod] = (paymentTotals[tx.paymentMethod] || 0) + tx.total;
      totalSales += tx.total;
    }
  });
  
  const methods = Object.keys(paymentTotals);
  
  methods.forEach(method => {
    const val = paymentTotals[method];
    const percent = totalSales > 0 ? (val / totalSales) * 100 : 0;
    
    // Choose color
    let barColor = 'var(--accent-color)';
    if (method === 'cash') barColor = 'var(--success-color)';
    if (method === 'credit') barColor = 'var(--warning-color)';
    if (method === 'card') barColor = '#0ea5e9';
    
    const row = document.createElement('div');
    row.className = 'payment-split-item';
    row.innerHTML = `
      <span style="text-transform: capitalize; width: 60px;">${method}</span>
      <div class="payment-split-bar-bg">
        <div class="payment-split-bar-fill" style="width: ${percent}%; background-color: ${barColor};"></div>
      </div>
      <span style="font-family: var(--font-mono); font-weight: 600; width: 80px; text-align: right;">₹${val.toFixed(0)} (${percent.toFixed(0)}%)</span>
    `;
    
    elements.paymentSplitList.appendChild(row);
  });
}

// Tab 4: Quick Catalog Grid Renderer
function renderCatalogGrid() {
  elements.catalogGrid.innerHTML = '';
  
  state.catalog.forEach(item => {
    const itemEl = document.createElement('div');
    itemEl.className = 'catalog-item';
    itemEl.innerHTML = `
      <div class="catalog-item-icon">${item.icon}</div>
      <div class="catalog-item-name" title="${item.name}">${item.name}</div>
      <div class="catalog-item-price">₹${item.price}</div>
    `;
    
    // Quick Add on click
    itemEl.addEventListener('click', () => {
      addItemToBill(item.name, 1, item.price);
      showToast(`Added ${item.name} (₹${item.price}) to active bill.`);
    });
    
    elements.catalogGrid.appendChild(itemEl);
  });
}

// Printable Thermal Receipt Generator
function printReceipt(txId) {
  const tx = state.transactions.find(t => t.id === txId);
  if (!tx) return;
  
  const displayDate = new Date(tx.date).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  
  let receiptHTML = `
    <div class="receipt-header">
      <div class="receipt-shop-name">SMART SHOP LEDGER</div>
      <div>Sector-24, Retail Outlet Market</div>
      <div>Ph: +91 98765 43210</div>
    </div>
    
    <div class="receipt-row">
      <span>Date:</span>
      <span>${displayDate}</span>
    </div>
    <div class="receipt-row">
      <span>Bill No:</span>
      <span>${tx.id.substring(3)}</span>
    </div>
    <div class="receipt-row">
      <span>Cust Name:</span>
      <span>${tx.customerName}</span>
    </div>
    ${tx.customerPhone ? `<div class="receipt-row"><span>Phone:</span><span>${tx.customerPhone}</span></div>` : ''}
    
    <div class="receipt-divider"></div>
    
    <div class="receipt-row receipt-bold">
      <span>Item Description</span>
      <span>Total</span>
    </div>
    <div class="receipt-divider" style="margin-top:1mm;"></div>
  `;
  
  tx.items.forEach(item => {
    receiptHTML += `
      <div class="receipt-row">
        <span>${item.name} (${item.qty} × ₹${item.price.toFixed(0)})</span>
        <span>₹${item.total.toFixed(2)}</span>
      </div>
    `;
  });
  
  receiptHTML += `
    <div class="receipt-divider"></div>
    
    <div class="receipt-row receipt-bold" style="font-size: 13px;">
      <span>GRAND TOTAL:</span>
      <span>₹${tx.total.toFixed(2)}</span>
    </div>
    
    <div class="receipt-row">
      <span>Paid via:</span>
      <span style="text-transform: uppercase; font-weight: bold;">${tx.paymentMethod === 'settle' ? 'Settlement' : tx.paymentMethod}</span>
    </div>
    
    <div class="receipt-footer">
      <div>Thank you for shopping with us!</div>
      <div>Powered by SmartCalc Ledger</div>
    </div>
  `;
  
  elements.receiptPrintArea.innerHTML = receiptHTML;
  window.print();
}

// Data Import / Export Portability
function exportToCSV() {
  if (state.transactions.length === 0) {
    showToast('No transactions to export yet.', 'danger');
    return;
  }
  
  let csvContent = 'data:text/csv;charset=utf-8,';
  // Headers
  csvContent += 'Transaction ID,Date,Type,Customer Name,Customer Phone,Items Summary,Payment Method,Total Amount,Notes\n';
  
  state.transactions.forEach(tx => {
    const itemsSummary = tx.items.map(item => `${item.qty} x ${item.name} (${item.price})`).join(' | ');
    const row = [
      tx.id,
      tx.date,
      tx.type,
      `"${tx.customerName.replace(/"/g, '""')}"`,
      tx.customerPhone,
      `"${itemsSummary.replace(/"/g, '""')}"`,
      tx.paymentMethod,
      tx.total,
      `"${(tx.notes || '').replace(/"/g, '""')}"`
    ].join(',');
    
    csvContent += row + '\n';
  });
  
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `smartcalc_ledger_${new Date().toISOString().slice(0,10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  showToast('CSV export downloaded.');
}

function backupJSON() {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(state));
  const link = document.createElement('a');
  link.setAttribute('href', dataStr);
  link.setAttribute('download', `smartcalc_ledger_backup_${new Date().toISOString().slice(0,10)}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  showToast('Database backup downloaded.');
}

function restoreJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = function(evt) {
    try {
      const parsed = JSON.parse(evt.target.result);
      
      if (parsed.transactions && Array.isArray(parsed.transactions)) {
        state.transactions = parsed.transactions;
        if (parsed.catalog) state.catalog = parsed.catalog;
        if (parsed.theme) state.theme = parsed.theme;
        
        saveToLocalStorage();
        
        // Refresh UI
        applyTheme();
        renderKPICards();
        renderLedgerTable();
        renderUdharGrid();
        renderAnalytics();
        renderCatalogGrid();
        
        showToast('Database restored successfully from backup.');
      } else {
        showToast('Invalid backup file structure.', 'danger');
      }
    } catch (err) {
      showToast('Error parsing backup file.', 'danger');
    }
  };
  reader.readAsText(file);
}

// Theme Manager
function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  if (state.theme === 'dark') {
    elements.themeIcon.textContent = '☀️'; // Icon displays Sun to switch to light
    elements.themeToggle.title = 'Switch to Light Mode';
  } else {
    elements.themeIcon.textContent = '🌙'; // Icon displays Moon to switch to dark
    elements.themeToggle.title = 'Switch to Dark Mode';
  }
}

function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  saveToLocalStorage();
  applyTheme();
  
  // Re-render SVG chart because of axis text fill overrides
  renderSalesChart();
}

// Set up UI Event Listeners
function bindEvents() {
  // Theme
  elements.themeToggle.addEventListener('click', toggleTheme);
  
  // Calculator Keys
  elements.calcKeys.forEach(key => {
    key.addEventListener('click', (e) => {
      handleCalculatorClick(e.target.textContent.trim());
    });
  });
  
  // Parser
  elements.btnParseAdd.addEventListener('click', () => {
    const text = elements.parserTextarea.value.trim();
    if (!text) {
      showToast('Type some items in the parse area first.', 'warning');
      return;
    }
    
    const items = parseTextToItems(text);
    if (items.length > 0) {
      items.forEach(item => {
        addItemToBill(item.name, item.qty, item.price);
      });
      elements.parserTextarea.value = '';
      showToast(`Parsed and added ${items.length} items to active bill.`);
    } else {
      showToast('Could not parse any items. Check format.', 'danger');
    }
  });
  
  elements.parserHelpTrigger.addEventListener('click', () => {
    elements.parserHelpModal.classList.add('active');
  });
  
  elements.closeParserHelp.addEventListener('click', () => {
    elements.parserHelpModal.classList.remove('active');
  });
  
  // Keyboard entry support for calculator (optional check)
  document.addEventListener('keydown', (e) => {
    // Only capture when not focused in an input/textarea
    if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') {
      return;
    }
    
    const validKeys = ['0','1','2','3','4','5','6','7','8','9','.','+','-','*','/','Enter','Backspace','Escape'];
    if (validKeys.includes(e.key)) {
      e.preventDefault();
      if (e.key === 'Enter') handleCalculatorClick('=');
      else if (e.key === 'Backspace') handleCalculatorClick('⌫');
      else if (e.key === 'Escape') handleCalculatorClick('C');
      else handleCalculatorClick(e.key);
    }
  });
  
  // Active Bill form buttons
  elements.btnClearBill.addEventListener('click', clearBill);
  elements.btnSaveBill.addEventListener('click', saveBill);
  elements.btnPrintBill.addEventListener('click', () => {
    if (state.currentBill.items.length === 0) {
      showToast('Cannot print receipt. Bill is empty!', 'danger');
      return;
    }
    // We print current bill context. Save transaction first or generate instant invoice
    // We create a temporary mock transaction ID to print
    const mockTx = {
      id: 'tx_print_temp',
      date: new Date().toISOString(),
      type: elements.billTransactionType.value,
      items: state.currentBill.items,
      total: state.currentBill.items.reduce((s,i) => s + i.total, 0),
      paymentMethod: elements.billPaymentMethod.value,
      customerName: elements.billCustomerName.value.trim() || 'Valued Customer',
      customerPhone: elements.billCustomerPhone.value.trim()
    };
    
    // Inject temp mock transaction to database to print
    state.transactions.unshift(mockTx);
    printReceipt(mockTx.id);
    state.transactions.shift(); // remove mock
  });
  
  // Tabs Navigation
  elements.tabButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const tabName = e.target.dataset.tab;
      
      elements.tabButtons.forEach(b => b.classList.remove('active'));
      elements.tabContents.forEach(c => c.classList.remove('active'));
      
      e.target.classList.add('active');
      document.getElementById(`${tabName}-tab`).classList.add('active');
      
      state.activeTab = tabName;
      
      // Specially render charts/grids if active
      if (tabName === 'analytics') renderAnalytics();
      if (tabName === 'udhar') renderUdharGrid();
      if (tabName === 'catalog') renderCatalogGrid();
    });
  });
  
  // Search & Filters in Ledger
  elements.ledgerSearch.addEventListener('input', renderLedgerTable);
  elements.ledgerFilterType.addEventListener('change', renderLedgerTable);
  elements.ledgerFilterPayment.addEventListener('change', renderLedgerTable);
  
  // Search in Udhar Book
  elements.udharSearch.addEventListener('input', renderUdharGrid);
  
  // Modal settle credits actions
  elements.closePayCreditModal.addEventListener('click', closePayCreditModal);
  elements.btnConfirmPayCredit.addEventListener('click', submitSettleCredit);
  
  // Export/Import
  elements.btnExportCSV.addEventListener('click', exportToCSV);
  elements.btnBackupJSON.addEventListener('click', backupJSON);
  elements.btnRestoreJSON.addEventListener('click', () => {
    elements.fileRestoreInput.click();
  });
  elements.fileRestoreInput.addEventListener('change', restoreJSON);
}

// Dummy data initializer for gorgeous dashboard metrics on first load
function initDemoData() {
  if (state.transactions.length === 0) {
    const demoTx = [
      {
        id: 'tx_demo1',
        date: new Date(Date.now() - 3600000 * 3).toISOString(), // 3 hours ago
        type: 'sale',
        items: [
          { name: 'Wheat Flour (5kg)', qty: 1, price: 210, total: 210 },
          { name: 'Refined Oil (1L)', qty: 2, price: 135, total: 270 }
        ],
        total: 480,
        paymentMethod: 'cash',
        customerName: 'Rajesh Kumar',
        customerPhone: '9845120349',
        notes: 'Monthly groceries'
      },
      {
        id: 'tx_demo2',
        date: new Date(Date.now() - 3600000 * 6).toISOString(), // 6 hours ago
        type: 'sale',
        items: [
          { name: 'Milk (1L)', qty: 3, price: 60, total: 180 },
          { name: 'Bread (White)', qty: 1, price: 30, total: 30 },
          { name: 'Eggs (Dozen)', qty: 1, price: 80, total: 80 }
        ],
        total: 290,
        paymentMethod: 'upi',
        customerName: 'Anjali Sharma',
        customerPhone: '9822301948',
        notes: 'Morning breakfast supplies'
      },
      {
        id: 'tx_demo3',
        date: new Date(Date.now() - 3600000 * 24).toISOString(), // Yesterday
        type: 'sale',
        items: [
          { name: 'Refined Oil (1L)', qty: 5, price: 135, total: 675 }
        ],
        total: 675,
        paymentMethod: 'credit', // Udhar
        customerName: 'Amit Patel',
        customerPhone: '9788641235',
        notes: 'Will pay by end of week'
      },
      {
        id: 'tx_demo4',
        date: new Date(Date.now() - 3600000 * 30).toISOString(),
        type: 'expense',
        items: [
          { name: 'Bulk Soap Inventory Buy', qty: 100, price: 18, total: 1800 }
        ],
        total: 1800,
        paymentMethod: 'cash',
        customerName: 'Suresh Wholesalers',
        customerPhone: '9001254321',
        notes: 'Inventory procurement stock'
      },
      {
        id: 'tx_demo5',
        date: new Date(Date.now() - 3600000 * 48).toISOString(), // 2 days ago
        type: 'sale',
        items: [
          { name: 'Wheat Flour (5kg)', qty: 2, price: 210, total: 420 },
          { name: 'Sugar (1kg)', qty: 4, price: 45, total: 180 },
          { name: 'Tea Powder (250g)', qty: 1, price: 90, total: 90 }
        ],
        total: 690,
        paymentMethod: 'upi',
        customerName: 'Preeti Singh',
        customerPhone: '8955123049',
        notes: 'Family groceries pack'
      },
      {
        id: 'tx_demo6',
        date: new Date(Date.now() - 3600000 * 72).toISOString(), // 3 days ago
        type: 'sale',
        items: [
          { name: 'Rice (1kg)', qty: 10, price: 75, total: 750 }
        ],
        total: 750,
        paymentMethod: 'credit',
        customerName: 'Amit Patel',
        customerPhone: '9788641235',
        notes: 'Added to running udhar book tab'
      }
    ];
    
    state.transactions = demoTx;
    saveToLocalStorage();
  }
}

// App Initialization
window.addEventListener('DOMContentLoaded', () => {
  initDOMElements();
  loadFromLocalStorage();
  initDemoData();
  
  // Set up state
  applyTheme();
  bindEvents();
  
  // First Render
  renderKPICards();
  renderLedgerTable();
  renderBill();
  renderCatalogGrid();
  renderAnalytics();
  
  showToast('Welcome to SmartCalc Shopkeeper Ledger!');
});
