let allProducts = [];
const productsById = new Map();

document.addEventListener('DOMContentLoaded', async () => {
    await loadCatalogProducts();

    document.getElementById('search-input')?.addEventListener('input', applyFilters);
    document.getElementById('category-select')?.addEventListener('change', applyFilters);
    document.getElementById('sort-select')?.addEventListener('change', applyFilters);
});

async function loadCatalogProducts() {
    const container = document.getElementById('catalog-list');
    if (!container) return;

    try {
        const res = await fetch('/api/products');
        if (!res.ok) {
            throw new Error(`Error HTTP ${res.status}`);
        }

        const data = await res.json();
        allProducts = Array.isArray(data) ? data : [];
        indexProducts(allProducts);
        renderProducts(allProducts);
    } catch (error) {
        console.error('Error al cargar productos:', error);
        container.innerHTML = `<p style="color: var(--color-danger);">Error al conectar con el servidor.</p>`;
    }
}

function indexProducts(products) {
    productsById.clear();
    for (const product of products) {
        if (product && product.id !== undefined) {
            productsById.set(String(product.id), product);
        }
    }
}

function applyFilters() {
    const search = (document.getElementById('search-input')?.value ?? '').toLowerCase().trim();
    const category = document.getElementById('category-select')?.value ?? '';
    const sort = document.getElementById('sort-select')?.value ?? '';

    const filtered = allProducts.filter((p) => {
        const name = (p.name ?? '').toLowerCase();
        const description = (p.description ?? '').toLowerCase();
        const matchesSearch = name.includes(search) || description.includes(search);
        const matchesCategory = category === '' || p.category === category;
        return matchesSearch && matchesCategory;
    });

    const sorted = [...filtered];

    if (sort === 'price-asc') {
        sorted.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sort === 'price-desc') {
        sorted.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sort === 'name') {
        sorted.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'es'));
    }

    renderProducts(sorted);
}

function handleAddToCart(productId) {
    const product = productsById.get(String(productId));
    if (product && typeof addToCart === 'function') {
        addToCart(product);
    }
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderProducts(list) {
    const container = document.getElementById('catalog-list');
    if (!container) return;

    if (!Array.isArray(list) || list.length === 0) {
        container.innerHTML = `<p style="color: var(--color-muted); grid-column: 1 / -1; text-align: center; padding: 2rem;">No encontramos productos que coincidan con tu búsqueda.</p>`;
        return;
    }

    container.innerHTML = list.map((product) => {
        const safeName = escapeHtml(product.name);
        const safeCategory = escapeHtml(product.category);
        const safeDescription = escapeHtml(product.description);
        const safeImg = escapeHtml(product.urlImg);
        const fallbackImg = `https://placehold.co/600x400/1e1e1e/f5b800?text=${encodeURIComponent(product.name ?? 'Producto')}`;
        const safeFallbackImg = escapeHtml(fallbackImg);

        const oldPriceHtml = product.oldPrice
            ? `<span class="price-old">$${escapeHtml(product.oldPrice)}</span>`
            : '';

        return `
            <article class="product-card">
                <div class="product-img-wrapper">
                    <span class="product-category-badge">${safeCategory}</span>
                    <img
                        src="${safeImg}"
                        alt="${safeName}"
                        onerror="this.onerror=null; this.src=&quot;${safeFallbackImg}&quot;;"
                    >
                </div>
                <div class="product-body">
                    <h3 class="product-title">${safeName}</h3>
                    <p class="product-desc">${safeDescription}</p>
                    <div class="product-footer">
                        <div class="price-group">
                            ${oldPriceHtml}
                            <span class="price-current">$${escapeHtml(product.price)}</span>
                        </div>
                        <button type="button" class="btn-add" onclick="handleAddToCart('${escapeHtml(product.id)}')">
                            + Agregar
                        </button>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}