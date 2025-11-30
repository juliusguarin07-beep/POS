// Configuration - Use LocalStorage for product data
const CONFIG = {
    storageKey: 'pharmacyProducts'
};

// State Management
const state = {
    products: [],
    cart: [],
    currentTransaction: null
};

// Initialize app
document.addEventListener('DOMContentLoaded', async () => {
    setupEventListeners();
    updateDate();
    loadProductsFromStorage();
    
    if (state.products.length === 0) {
        loadSampleProducts();
    }
    displayProducts(state.products);
});

// Event Listeners
function setupEventListeners() {
    // Product search
    document.getElementById('searchBox').addEventListener('input', filterProducts);
    
    // Cart operations
    document.getElementById('clearCartBtn').addEventListener('click', clearCart);
    document.getElementById('completeBtn').addEventListener('click', completeSale);
    document.getElementById('printReceiptBtn').addEventListener('click', openReceiptModal);
    
    // Tax and payment calculations
    document.getElementById('taxRate').addEventListener('input', calculateTotals);
    document.getElementById('amountPaid').addEventListener('input', calculateChange);
    
    // Settings button
    document.getElementById('settingsHeaderBtn').addEventListener('click', showSettingsModal);
    
    // Modal close buttons
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            e.target.closest('.modal')?.classList.remove('show');
        });
    });
    
    document.getElementById('closeReceiptBtn').addEventListener('click', closeReceiptModal);
    document.getElementById('printBtn').addEventListener('click', printReceipt);
    
    // Settings tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', switchTab);
    });
    
    // CSV Upload
    document.getElementById('uploadCsvBtn').addEventListener('click', handleCsvUpload);
    
    // Add Product
    document.getElementById('addProductBtn').addEventListener('click', handleAddProduct);
    
    // Product Management
    document.getElementById('clearAllProductsBtn').addEventListener('click', clearAllProducts);
    document.getElementById('exportProductsBtn').addEventListener('click', exportProductsAsCSV);
    document.getElementById('downloadInventoryBtn').addEventListener('click', downloadInventoryAsGoogleSheet);
    
    // Edit Stock & Image
    document.getElementById('editProductSelect').addEventListener('change', handleProductSelect);
    document.getElementById('updateStockBtn').addEventListener('click', handleUpdateStock);
    
    // Settings buttons
    document.getElementById('closeSettingsBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        document.getElementById('settingsModal').classList.remove('show');
    });
}

// ==================== CSV & Product Management ====================

function switchTab(e) {
    const tabName = e.target.getAttribute('data-tab');
    
    // Remove active from all buttons and contents
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    // Add active to clicked button and corresponding content
    e.target.classList.add('active');
    document.getElementById(tabName).classList.add('active');
    
    // Load products list if viewing products
    if (tabName === 'view-products') {
        displayProductsList();
    }
}

function handleCsvUpload() {
    const fileInput = document.getElementById('csvFile');
    const file = fileInput.files[0];
    
    if (!file) {
        alert('Please select a CSV file');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const csv = e.target.result;
            const products = parseCSV(csv);
            
            if (products.length === 0) {
                alert('No valid products found in CSV');
                return;
            }
            
            state.products = products;
            saveProductsToStorage();
            displayProducts(state.products);
            const loadingSpinner = document.getElementById('loadingSpinner');
            loadingSpinner.style.display = 'none';
            fileInput.value = '';
            alert(`Successfully loaded ${products.length} products!`);
            document.getElementById('settingsModal').classList.remove('show');
        } catch (error) {
            alert('Error parsing CSV: ' + error.message);
        }
    };
    reader.readAsText(file);
}

function parseCSV(csv) {
    const lines = csv.trim().split('\n');
    if (lines.length < 2) return [];
    
    const products = [];
    
    // Skip first line (header) or find header
    let startIndex = 0;
    const firstLine = lines[0].toLowerCase();
    if (firstLine.includes('quantity') || firstLine.includes('name')) {
        startIndex = 1;
    }
    
    for (let i = startIndex; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]);
        
        if (values.length < 5 || !values[1] || !values[4]) continue;
        
        const quantity = parseInt(values[0]) || 0;
        const name = values[1].trim();
        const description = values[2]?.trim() || '';
        const uom = values[3]?.trim() || 'UNIT';
        const price = parseFloat(values[4].replace(/[₱P\s,]/g, '')) || 0;
        
        if (!name || price === 0) continue;
        
        const category = determineCategoryFromName(name, description);
        
        products.push({
            id: `${name}-${Date.now()}-${Math.random()}`,
            name: name,
            price: price,
            stock: quantity,
            category: category,
            description: description,
            uom: uom,
            emoji: getEmojiForCategory(category)
        });
    }
    
    return products;
}

function parseCSVLine(line) {
    const values = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        
        if (char === '"') {
            inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
            values.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    values.push(current);
    
    return values;
}

function handleAddProduct() {
    const name = document.getElementById('productName').value.trim();
    const price = parseFloat(document.getElementById('productPrice').value);
    const stock = parseInt(document.getElementById('productStock').value);
    const description = document.getElementById('productDescription').value.trim();
    const uom = document.getElementById('productUOM').value.trim() || 'UNIT';
    const category = document.getElementById('productCategory').value;
    
    if (!name || isNaN(price) || price <= 0) {
        alert('Please fill in Product Name and valid Price');
        return;
    }
    
    if (isNaN(stock) || stock < 0) {
        alert('Please enter valid Stock Quantity');
        return;
    }
    
    const product = {
        id: `${name}-${Date.now()}-${Math.random()}`,
        name: name,
        price: price,
        stock: stock,
        category: category,
        description: description,
        uom: uom,
        emoji: getEmojiForCategory(category)
    };
    
    state.products.push(product);
    saveProductsToStorage();
    displayProducts(state.products);
    
    // Clear form
    document.getElementById('productName').value = '';
    document.getElementById('productPrice').value = '';
    document.getElementById('productStock').value = '';
    document.getElementById('productDescription').value = '';
    document.getElementById('productUOM').value = 'UNIT';
    document.getElementById('productCategory').value = 'General';
    
    alert('Product added successfully!');
}

function displayProductsList() {
    const list = document.getElementById('productsList');
    
    if (state.products.length === 0) {
        list.innerHTML = '<p class="empty-message">No products yet. Add products or upload CSV.</p>';
        return;
    }
    
    list.innerHTML = state.products.map((product, index) => `
        <div class="product-list-item">
            <div class="product-list-info">
                <div><strong>${product.emoji} ${product.name}</strong></div>
                <div style="font-size: 12px; color: #666;">
                    ${product.category} • ₱${product.price.toFixed(2)} • Stock: ${product.stock} ${product.uom}
                </div>
            </div>
            <button class="btn-secondary" onclick="deleteProduct(${index})" style="padding: 5px 10px; font-size: 12px;">Delete</button>
        </div>
    `).join('');
    
    populateProductSelect();
}

function deleteProduct(index) {
    if (confirm('Delete this product?')) {
        state.products.splice(index, 1);
        saveProductsToStorage();
        displayProducts(state.products);
        displayProductsList();
        populateProductSelect();
    }
}

function clearAllProducts() {
    if (confirm('Are you sure you want to delete ALL products?')) {
        state.products = [];
        state.cart = [];
        saveProductsToStorage();
        displayProducts([]);
        displayProductsList();
        populateProductSelect();
        updateCartDisplay();
        alert('All products cleared!');
    }
}

function exportProductsAsCSV() {
    if (state.products.length === 0) {
        alert('No products to export');
        return;
    }
    
    let csv = 'QUANTITY,NAME,DESCRIPTION,UOM,PRICE\n';
    
    state.products.forEach(product => {
        const description = product.description.replace(/,/g, ';');
        csv += `${product.stock},"${product.name}","${description}","${product.uom}",${product.price}\n`;
    });
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pharmacy-products-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
}

function downloadInventoryAsGoogleSheet() {
    if (state.products.length === 0) {
        alert('No products to download');
        return;
    }
    
    // Calculate quantities sold from cart
    const quantitiesSold = {};
    state.cart.forEach(item => {
        quantitiesSold[item.id] = (quantitiesSold[item.id] || 0) + item.quantity;
    });
    
    let csv = 'QUANTITY,NAME,DESCRIPTION,UOM,PRICE,SOLD,REMAINING\n';
    
    state.products.forEach(product => {
        const description = product.description.replace(/,/g, ';');
        const sold = quantitiesSold[product.id] || 0;
        const remaining = product.stock - sold;
        csv += `${product.stock},"${product.name}","${description}","${product.uom}",${product.price},${sold},${remaining}\n`;
    });
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pharmacy-inventory-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    alert('Inventory downloaded with updated quantities!');
}

function saveProductsToStorage() {
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(state.products));
}

function loadProductsFromStorage() {
    const stored = localStorage.getItem(CONFIG.storageKey);
    if (stored) {
        try {
            state.products = JSON.parse(stored);
        } catch (error) {
            console.error('Error loading products from storage:', error);
            state.products = [];
        }
    }
}

function determineCategoryFromName(name, description) {
    const text = (name + ' ' + description).toLowerCase();
    
    if (text.includes('promo') || text.includes('pack')) return 'Promotion';
    if (text.includes('bp') || text.includes('blood')) return 'Medical';
    if (text.includes('colostomy') || text.includes('bag')) return 'Medical Supplies';
    if (text.includes('gel') || text.includes('oral')) return 'Medication';
    if (text.includes('nebulizer') || text.includes('machine')) return 'Equipment';
    if (text.includes('vial') || text.includes('ampule')) return 'Injectables';
    
    return 'General';
}

function getEmojiForCategory(category) {
    const emojiMap = {
        'medication': '💊',
        'vitamins': '🧬',
        'supplements': '💪',
        'skincare': '🧴',
        'first aid': '🩹',
        'general': '🏥',
        'beauty': '💄',
        'health': '❤️',
        'medical': '🏥',
        'medical supplies': '🩺',
        'equipment': '🔧',
        'injectables': '💉',
        'promotion': '🎉'
    };
    
    return emojiMap[category.toLowerCase()] || '📦';
}

// ==================== Sample Data (Fallback) ====================

function loadSampleProducts() {
    state.products = [
        { id: 1, name: 'Paracetamol 500mg', price: 250, stock: 50, category: 'Medication', emoji: '💊' },
        { id: 2, name: 'Ibuprofen 200mg', price: 300, stock: 40, category: 'Medication', emoji: '💊' },
        { id: 3, name: 'Aspirin 100mg', price: 150, stock: 60, category: 'Medication', emoji: '💊' },
        { id: 4, name: 'Vitamin C 1000mg', price: 500, stock: 30, category: 'Vitamins', emoji: '🧬' },
        { id: 5, name: 'Vitamin D 2000IU', price: 450, stock: 25, category: 'Vitamins', emoji: '🧬' },
        { id: 6, name: 'Multivitamin', price: 600, stock: 20, category: 'Vitamins', emoji: '🧬' },
        { id: 7, name: 'Protein Powder', price: 2500, stock: 15, category: 'Supplements', emoji: '💪' },
        { id: 8, name: 'Whey Protein', price: 3000, stock: 10, category: 'Supplements', emoji: '💪' },
        { id: 9, name: 'Skincare Cream', price: 1500, stock: 35, category: 'Skincare', emoji: '🧴' },
        { id: 10, name: 'Face Wash', price: 800, stock: 45, category: 'Skincare', emoji: '🧴' },
        { id: 11, name: 'First Aid Kit', price: 2000, stock: 8, category: 'First Aid', emoji: '🩹' },
        { id: 12, name: 'Cough Syrup', price: 400, stock: 33, category: 'Medication', emoji: '💊' }
    ];
}

// ==================== Product Display ====================

function displayProducts(products) {
    const container = document.getElementById('productsContainer');
    container.innerHTML = '';
    
    if (products.length === 0) {
        container.innerHTML = '<p class="empty-message">No products found</p>';
        return;
    }
    
    products.forEach(product => {
        const card = createProductCard(product);
        container.appendChild(card);
    });
}

function createProductCard(product) {
    const card = document.createElement('div');
    card.className = 'product-card';
    
    const stockClass = product.stock <= 10 ? 'low-stock' : '';
    const disabled = product.stock === 0;
    
    // Handle both emoji and uploaded images
    let imageHTML = '';
    if (product.image && product.image.startsWith('data:')) {
        imageHTML = `<img src="${product.image}" class="product-image-file" alt="${product.name}">`;
    } else {
        imageHTML = `<div class="product-image">${product.emoji || '📦'}</div>`;
    }
    
    card.innerHTML = `
        ${imageHTML}
        <div class="product-name">${product.name}</div>
        ${product.description ? `<div class="product-description">${product.description}</div>` : ''}
        <div class="product-price">₱${product.price.toLocaleString()}</div>
        <div class="product-stock">Stock: ${product.stock} ${product.uom || 'UNIT'}</div>
        <button class="add-to-cart-btn" ${disabled ? 'disabled' : ''} onclick="addToCart('${product.id}')">
            ${disabled ? 'Out of Stock' : 'Add to Cart'}
        </button>
    `;
    
    return card;
}

function filterProducts() {
    const searchTerm = document.getElementById('searchBox').value.toLowerCase();
    const filtered = state.products.filter(p => 
        p.name.toLowerCase().includes(searchTerm) ||
        p.category.toLowerCase().includes(searchTerm) ||
        (p.id && p.id.toString().includes(searchTerm))
    );
    displayProducts(filtered);
}

// ==================== Cart Management ====================

function addToCart(productId) {
    const product = state.products.find(p => p.id == productId);
    if (!product || product.stock === 0) return;
    
    const existingItem = state.cart.find(item => item.id === product.id);
    
    if (existingItem) {
        if (existingItem.quantity < product.stock) {
            existingItem.quantity++;
        }
    } else {
        state.cart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            quantity: 1,
            stock: product.stock,
            emoji: product.emoji
        });
    }
    
    updateCartDisplay();
}

function updateCartDisplay() {
    const cartItemsContainer = document.getElementById('cartItems');
    
    if (state.cart.length === 0) {
        cartItemsContainer.innerHTML = '<p class="empty-message">Cart is empty</p>';
        calculateTotals();
        return;
    }
    
    cartItemsContainer.innerHTML = state.cart.map((item, index) => `
        <div class="cart-item" data-item-index="${index}">
            <div class="cart-item-header">
                <span class="cart-item-name">${item.emoji} ${item.name}</span>
                <span class="cart-item-price">₱${item.price.toLocaleString()}</span>
            </div>
            <div class="cart-item-details">
                <div class="cart-item-qty">
                    <button class="qty-btn" onclick="decreaseQty('${item.id}')">−</button>
                    <input type="number" class="qty-input" value="${item.quantity}" 
                           onchange="setQty('${item.id}', this.value)" min="1" max="${item.stock}">
                    <button class="qty-btn" onclick="increaseQty('${item.id}')">+</button>
                </div>
                <button class="remove-btn" onclick="removeFromCart('${item.id}')">✕ Remove</button>
            </div>
            <div class="cart-item-total">Total: ₱${(item.price * item.quantity).toLocaleString()}</div>
        </div>
    `).join('');
    
    calculateTotals();
}

function increaseQty(productId) {
    const item = state.cart.find(i => i.id === productId);
    if (item && item.quantity < item.stock) {
        item.quantity++;
        updateCartDisplay();
    }
}

function decreaseQty(productId) {
    const item = state.cart.find(i => i.id === productId);
    if (item && item.quantity > 1) {
        item.quantity--;
        updateCartDisplay();
    }
}

function setQty(productId, quantity) {
    const item = state.cart.find(i => i.id === productId);
    if (item) {
        quantity = parseInt(quantity) || 1;
        item.quantity = Math.max(1, Math.min(quantity, item.stock));
        updateCartDisplay();
    }
}

function removeFromCart(productId) {
    state.cart = state.cart.filter(item => item.id !== productId);
    updateCartDisplay();
}

function clearCart() {
    if (state.cart.length > 0 && confirm('Are you sure you want to clear the cart?')) {
        state.cart = [];
        updateCartDisplay();
        resetPayment();
    }
}

// ==================== Calculations ====================

function calculateTotals() {
    const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const taxRate = parseFloat(document.getElementById('taxRate').value) || 0;
    const taxAmount = (subtotal * taxRate) / 100;
    const total = subtotal + taxAmount;
    
    document.getElementById('subtotal').textContent = `₱${subtotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    document.getElementById('taxAmount').textContent = `₱${taxAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    document.getElementById('total').textContent = `₱${total.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    
    calculateChange();
    return { subtotal, taxAmount, total };
}

function calculateChange() {
    const totalAmount = parseFloat(document.getElementById('total').textContent.replace('₱', '').replace(/,/g, '')) || 0;
    const amountPaid = parseFloat(document.getElementById('amountPaid').value) || 0;
    const change = Math.max(0, amountPaid - totalAmount);
    
    document.getElementById('change').textContent = `₱${change.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
}

function resetPayment() {
    document.getElementById('taxRate').value = 0;
    document.getElementById('amountPaid').value = '';
    document.getElementById('paymentMethod').value = 'cash';
    calculateTotals();
}

// ==================== Transaction ====================

function completeSale() {
    if (state.cart.length === 0) {
        alert('Cart is empty');
        return;
    }
    
    const total = parseFloat(document.getElementById('total').textContent.replace('₱', '').replace(/,/g, '')) || 0;
    const amountPaid = parseFloat(document.getElementById('amountPaid').value) || 0;
    
    if (amountPaid < total) {
        alert('Amount paid is less than total');
        return;
    }
    
    const customerName = document.getElementById('customerName').value.trim() || 'Walk-in Customer';
    
    // Update stock for each item sold
    state.cart.forEach(cartItem => {
        const product = state.products.find(p => p.id === cartItem.id);
        if (product) {
            product.stock = Math.max(0, product.stock - cartItem.quantity);
        }
    });
    
    // Save updated stock to storage
    saveProductsToStorage();
    displayProducts(state.products);
    
    state.currentTransaction = {
        id: generateTransactionId(),
        date: new Date(),
        customerName: customerName,
        items: [...state.cart],
        subtotal: parseFloat(document.getElementById('subtotal').textContent.replace('₱', '').replace(/,/g, '')),
        tax: parseFloat(document.getElementById('taxAmount').textContent.replace('₱', '').replace(/,/g, '')),
        total: total,
        amountPaid: amountPaid,
        change: parseFloat(document.getElementById('change').textContent.replace('₱', '').replace(/,/g, '')),
        paymentMethod: document.getElementById('paymentMethod').value
    };
    
    alert('Sale completed successfully!');
    
    // Open receipt modal
    openReceiptModal();
    
    // Reset for next transaction
    setTimeout(() => {
        clearCart();
        document.getElementById('customerName').value = '';
        document.getElementById('paymentMethod').value = 'cash';
    }, 500);
}

function generateTransactionId() {
    return 'TXN-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
}

// ==================== Receipt ====================

function openReceiptModal() {
    if (!state.currentTransaction && state.cart.length === 0) {
        alert('Nothing to print');
        return;
    }
    
    const transaction = state.currentTransaction || createTempTransaction();
    generateReceipt(transaction);
    document.getElementById('receiptModal').classList.add('show');
}

function createTempTransaction() {
    return {
        id: generateTransactionId(),
        date: new Date(),
        items: state.cart,
        subtotal: parseFloat(document.getElementById('subtotal').textContent.replace('₱', '').replace(/,/g, '')),
        tax: parseFloat(document.getElementById('taxAmount').textContent.replace('₱', '').replace(/,/g, '')),
        total: parseFloat(document.getElementById('total').textContent.replace('₱', '').replace(/,/g, '')),
        amountPaid: parseFloat(document.getElementById('amountPaid').value) || 0,
        change: 0,
        paymentMethod: document.getElementById('paymentMethod').value
    };
}

function generateReceipt(transaction) {
    const receiptContent = document.getElementById('receiptContent');
    const customerName = document.getElementById('customerName').value.trim() || 'Walk-in Customer';
    
    const itemsHTML = transaction.items.map(item => `
        <div class="receipt-item">
            <span class="receipt-item-name">${item.name}</span>
            <span class="receipt-item-qty">x${item.quantity}</span>
            <span class="receipt-item-price">₱${(item.price * item.quantity).toLocaleString()}</span>
        </div>
    `).join('');
    
    const receiptHTML = `
        <div class="receipt-header">
            <div class="receipt-title">Mishejanzetine Pharmacy</div>
            <div class="receipt-subtitle">Receipt</div>
        </div>
        
        <div class="receipt-customer">
            <div><strong>Customer:</strong> ${customerName}</div>
        </div>
        
        <div class="receipt-items">
            <div class="receipt-item" style="border-bottom: 1px solid #000; font-weight: bold; margin-bottom: 5px;">
                <span class="receipt-item-name">Item</span>
                <span class="receipt-item-qty">Qty</span>
                <span class="receipt-item-price">Price</span>
            </div>
            ${itemsHTML}
        </div>
        
        <div class="receipt-summary">
            <div class="receipt-line">
                <span>Subtotal:</span>
                <span>₱${transaction.subtotal.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
            </div>
            <div class="receipt-line">
                <span>Tax:</span>
                <span>₱${transaction.tax.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
            </div>
            <div class="receipt-line receipt-total">
                <span>Total:</span>
                <span>₱${transaction.total.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
            </div>
            <div class="receipt-line">
                <span>Amount Paid:</span>
                <span>₱${transaction.amountPaid.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
            </div>
            <div class="receipt-line">
                <span>Change:</span>
                <span>₱${transaction.change.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
            </div>
            <div class="receipt-line">
                <span>Payment Method:</span>
                <span>${transaction.paymentMethod.toUpperCase()}</span>
            </div>
        </div>
        
        <div class="receipt-footer">
            <div>Transaction ID: ${transaction.id}</div>
            <div>Date: ${transaction.date.toLocaleString()}</div>
            <div style="margin-top: 10px;">Thank you for your purchase!</div>
        </div>
    `;
    
    receiptContent.innerHTML = receiptHTML;
}

function closeReceiptModal() {
    document.getElementById('receiptModal').classList.remove('show');
}

function printReceipt() {
    const receiptContent = document.getElementById('receiptContent').innerHTML;
    const printArea = document.getElementById('printArea');
    
    printArea.innerHTML = `
        <div style="font-family: 'Courier New', monospace; padding: 20px; max-width: 400px;">
            ${receiptContent}
        </div>
    `;
    
    window.print();
}

// ==================== Modal Management ====================

document.addEventListener('click', (e) => {
    // Close modal when clicking on the backdrop (outside the content)
    if (e.target.classList.contains('modal') && e.target.classList.contains('show')) {
        e.target.classList.remove('show');
    }
});

// ==================== Settings Management ====================

function handleProductSelect() {
    const select = document.getElementById('editProductSelect');
    const container = document.querySelector('.edit-product-container');
    const selectedIndex = select.value;
    
    if (selectedIndex === '') {
        container.style.display = 'none';
        return;
    }
    
    const product = state.products[selectedIndex];
    if (product) {
        document.getElementById('editStockQuantity').value = product.stock;
        
        // Display current image (emoji or uploaded image)
        const preview = document.getElementById('imagePreview');
        if (product.image && product.image.startsWith('data:')) {
            // It's an uploaded image
            preview.innerHTML = `<img src="${product.image}" style="max-width: 100%; max-height: 100%; object-fit: contain;">`;
        } else {
            // It's an emoji
            preview.textContent = product.emoji;
        }
        
        container.style.display = 'block';
    }
}

function setProductEmoji(emoji) {
    const preview = document.getElementById('imagePreview');
    preview.textContent = emoji;
    // Store the emoji in a hidden field for update
    document.getElementById('uploadProductImage').dataset.selectedEmoji = emoji;
    document.getElementById('uploadProductImage').value = '';
}

function handleImageUpload() {
    const fileInput = document.getElementById('uploadProductImage');
    const file = fileInput.files[0];
    
    if (!file) {
        return null;
    }
    
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = function(e) {
            const preview = document.getElementById('imagePreview');
            preview.innerHTML = `<img src="${e.target.result}" style="max-width: 100%; max-height: 100%; object-fit: contain;">`;
            resolve(e.target.result);
        };
        reader.readAsDataURL(file);
    });
}

function handleUpdateStock() {
    const select = document.getElementById('editProductSelect');
    const selectedIndex = select.value;
    
    if (selectedIndex === '') {
        alert('Please select a product');
        return;
    }
    
    const product = state.products[selectedIndex];
    const newStock = parseInt(document.getElementById('editStockQuantity').value);
    const fileInput = document.getElementById('uploadProductImage');
    
    if (isNaN(newStock) || newStock < 0) {
        alert('Please enter a valid stock quantity');
        return;
    }
    
    product.stock = newStock;
    
    // Handle image update
    if (fileInput.files.length > 0) {
        const file = fileInput.files[0];
        const reader = new FileReader();
        reader.onload = function(e) {
            product.image = e.target.result;
            // Remove the data URL emoji indicator if it was emoji before
            if (!product.image.startsWith('data:')) {
                product.emoji = product.image;
            }
            saveProductsToStorage();
            displayProducts(state.products);
            displayProductsList();
            populateProductSelect();
            
            // Reset form
            select.value = '';
            document.querySelector('.edit-product-container').style.display = 'none';
            fileInput.value = '';
            
            alert('Product updated successfully!');
        };
        reader.readAsDataURL(file);
    } else {
        // Use emoji or keep current
        const preview = document.getElementById('imagePreview');
        const emojiFromDataset = fileInput.dataset.selectedEmoji;
        
        if (emojiFromDataset) {
            product.emoji = emojiFromDataset;
            product.image = null;
        }
        
        saveProductsToStorage();
        displayProducts(state.products);
        displayProductsList();
        populateProductSelect();
        
        // Reset form
        select.value = '';
        document.querySelector('.edit-product-container').style.display = 'none';
        fileInput.value = '';
        fileInput.removeAttribute('data-selected-emoji');
        
        alert('Product updated successfully!');
    }
}

function populateProductSelect() {
    const select = document.getElementById('editProductSelect');
    select.innerHTML = '<option value="">Choose a product...</option>';
    
    state.products.forEach((product, index) => {
        const option = document.createElement('option');
        option.value = index;
        option.textContent = `${product.emoji} ${product.name} (Stock: ${product.stock})`;
        select.appendChild(option);
    });
}

function showSettingsModal() {
    document.getElementById('settingsModal').classList.add('show');
    switchTab({ target: document.querySelector('[data-tab="csv-upload"]') });
    populateProductSelect();
}

// ==================== Utilities ====================

function updateDate() {
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('currentDate').textContent = now.toLocaleDateString('en-US', options);
}

// Export transaction data (for future backend integration)
function exportTransactionData(transaction) {
    return {
        transactionId: transaction.id,
        date: transaction.date.toISOString(),
        items: transaction.items.map(item => ({
            productId: item.id,
            name: item.name,
            quantity: item.quantity,
            unitPrice: item.price,
            totalPrice: item.price * item.quantity
        })),
        subtotal: transaction.subtotal,
        tax: transaction.tax,
        total: transaction.total,
        amountPaid: transaction.amountPaid,
        change: transaction.change,
        paymentMethod: transaction.paymentMethod
    };
}
