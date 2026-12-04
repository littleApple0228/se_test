let draftItems = [];

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function syncCategoryTabs(category) {
  const tabs = document.querySelectorAll("#category-tabs .category-tab");
  tabs.forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.category === category);
  });
}

async function loadProducts() {
  const categorySelect = document.getElementById("category-select");
  const keywordInput = document.getElementById("keyword-input");
  const category = categorySelect.value;
  const keyword = keywordInput.value.trim();

  syncCategoryTabs(category);

  const params = new URLSearchParams();
  params.set("active_only", "true");
  if (category && category !== "全部") {
    params.set("category", category);
  }
  if (keyword) {
    params.set("keyword", keyword);
  }

  const grid = document.getElementById("product-grid");
  const countEl = document.getElementById("catalog-count");
  grid.innerHTML = '<div class="catalog-state">載入產品資料中...</div>';

  try {
    const res = await fetch(`${API_BASE}/api/products?${params.toString()}`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const products = await res.json();

    if (countEl) {
      countEl.textContent = String(products.length);
    }

    if (!products.length) {
      grid.innerHTML = '<div class="catalog-state">找不到符合條件的產品，請嘗試調整分類或關鍵字。</div>';
      return;
    }

    const useLeadCard = products.length >= 2;

    grid.innerHTML = products
      .map((p, index) => {
        const isLead = useLeadCard && index === 0;
        const safeId = escapeHtml(p.id);
        const safeName = escapeHtml(p.name);
        const safeCategory = escapeHtml(p.category);
        const safeSpecs = escapeHtml(p.specs);
        const safeImage = escapeHtml(p.image_url);
        const priceNum = Number(p.price) || 0;

        return `
        <article class="product-card ${isLead ? "product-card--lead" : ""}">
          <div class="product-media">
            <span class="product-sku-tag">${safeId}</span>
            <img src="${safeImage}" alt="${safeName}" loading="${index === 0 ? "eager" : "lazy"}" />
          </div>
          <div class="product-body">
            <div class="product-category">${safeCategory}</div>
            <h3 class="product-title">${safeName}</h3>
            <p class="product-specs">${safeSpecs}</p>
            <div class="product-footer">
              <div class="price-text"><span class="price-currency">NT$</span>${priceNum.toLocaleString()}</div>
              <div class="product-actions">
                <button
                  type="button"
                  class="btn-draft"
                  data-id="${safeId}"
                  data-name="${safeName}"
                  data-price="${priceNum}"
                >加入暫存清單</button>
                <a class="btn-inquiry-link" href="/inquiry.html?product=${encodeURIComponent(p.id)}">
                  <button type="button" class="btn-inquiry">立即詢價</button>
                </a>
              </div>
            </div>
          </div>
        </article>
      `;
      })
      .join("");
  } catch (err) {
    if (countEl) {
      countEl.textContent = "0";
    }
    grid.innerHTML = `<div class="catalog-state catalog-state--error">載入產品失敗：${escapeHtml(err.message)}</div>`;
  }
}

function addToDraft(id, name, price) {
  draftItems.push({ id, name, price: Number(price) || 0 });
  renderDraftList();
}

function removeFromDraft(index) {
  draftItems.splice(index, 1);
  renderDraftList();
}

function renderDraftList() {
  const ul = document.getElementById("draft-list");
  const countBadge = document.getElementById("draft-count");
  const subtotalEl = document.getElementById("draft-subtotal");
  const ctaEl = document.getElementById("draft-inquiry-cta");

  if (countBadge) {
    countBadge.textContent = `${draftItems.length} 項`;
  }

  const subtotal = draftItems.reduce((sum, item) => sum + item.price, 0);
  if (subtotalEl) {
    subtotalEl.textContent = `NT$ ${subtotal.toLocaleString()}`;
  }

  if (!draftItems.length) {
    ul.innerHTML = '<li class="muted">尚未加入任何產品</li>';
    if (ctaEl) {
      ctaEl.classList.add("is-disabled");
      ctaEl.setAttribute("href", "/inquiry.html");
    }
    return;
  }

  if (ctaEl) {
    ctaEl.classList.remove("is-disabled");
    ctaEl.setAttribute("href", `/inquiry.html?product=${encodeURIComponent(draftItems[0].id)}`);
  }

  ul.innerHTML = draftItems
    .map(
      (item, idx) => `
      <li class="draft-item">
        <div class="draft-item-info">
          <span class="draft-item-sku">#${idx + 1} · ${escapeHtml(item.id)}</span>
          <span class="draft-item-name">${escapeHtml(item.name)}</span>
          <span class="draft-item-price">NT$ ${item.price.toLocaleString()}</span>
        </div>
        <button type="button" class="draft-remove-btn" data-remove-idx="${idx}" aria-label="移除 ${escapeHtml(item.name)}">&times;</button>
      </li>
    `
    )
    .join("");
}

document.addEventListener("DOMContentLoaded", () => {
  renderUserPanel();
  loadProducts();

  const categorySelect = document.getElementById("category-select");
  const keywordInput = document.getElementById("keyword-input");

  document.getElementById("btn-search").addEventListener("click", loadProducts);
  categorySelect.addEventListener("change", loadProducts);

  keywordInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      loadProducts();
    }
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    categorySelect.value = "全部";
    keywordInput.value = "";
    loadProducts();
  });

  document.getElementById("category-tabs").addEventListener("click", (e) => {
    const tab = e.target.closest(".category-tab");
    if (!tab) return;
    categorySelect.value = tab.dataset.category;
    loadProducts();
  });

  document.getElementById("product-grid").addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-draft");
    if (!btn) return;
    addToDraft(btn.dataset.id, btn.dataset.name, Number(btn.dataset.price));
  });

  document.getElementById("draft-list").addEventListener("click", (e) => {
    const btn = e.target.closest(".draft-remove-btn");
    if (!btn) return;
    removeFromDraft(Number(btn.dataset.removeIdx));
  });
});
