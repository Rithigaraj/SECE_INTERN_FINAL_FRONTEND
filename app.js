const API_BASE = "https://sece-intern-final.onrender.com";
const TOKEN_KEY = "northstar_token";
const SAVED_KEY = "northstar_saved";

const state = {
  token: localStorage.getItem(TOKEN_KEY),
  user: null,
  products: [],
  saved: new Set(JSON.parse(localStorage.getItem(SAVED_KEY) || "[]")),
  view: "shop",
  query: "",
};

const elements = {
  grid: document.querySelector("#productGrid"),
  empty: document.querySelector("#emptyState"),
  emptyTitle: document.querySelector("#emptyTitle"),
  emptyMessage: document.querySelector("#emptyMessage"),
  status: document.querySelector("#statusBanner"),
  search: document.querySelector("#searchInput"),
  limit: document.querySelector("#limitSelect"),
  pageTitle: document.querySelector("#pageTitle"),
  pageEyebrow: document.querySelector("#pageEyebrow"),
  authOverlay: document.querySelector("#authOverlay"),
  authForm: document.querySelector("#authForm"),
  authError: document.querySelector("#authError"),
  authTitle: document.querySelector("#authTitle"),
  authSubtitle: document.querySelector("#authSubtitle"),
  authSubmit: document.querySelector("#authSubmit"),
  productOverlay: document.querySelector("#productOverlay"),
  productForm: document.querySelector("#productForm"),
  productError: document.querySelector("#productError"),
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function decodeToken(token) {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

function isSellerOrAdmin() {
  return state.user?.role === "seller" || state.user?.role === "admin";
}

function formatPrice(price) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(Number(price));
}

function setLoading() {
  elements.empty.hidden = true;
  elements.grid.innerHTML = Array.from({ length: 8 }, () => '<div class="loading-card"></div>').join("");
}

function showStatus(message, isError = false) {
  elements.status.textContent = message;
  elements.status.style.borderColor = isError ? "#ddb1ac" : "";
  elements.status.style.background = isError ? "#fff0ee" : "";
  elements.status.style.color = isError ? "#91352f" : "";
  elements.status.hidden = false;
  window.clearTimeout(showStatus.timer);
  showStatus.timer = window.setTimeout(() => { elements.status.hidden = true; }, 5000);
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await response.json() : {};
  if (!response.ok) {
    const message = data.errors?.[0]?.message || data.errors?.[0]?.issue || data.msg || "Something went wrong";
    throw new Error(message);
  }
  return data;
}

async function loadProducts() {
  if (!state.token) {
    elements.grid.innerHTML = "";
    elements.empty.hidden = false;
    elements.emptyTitle.textContent = "Sign in to explore";
    elements.emptyMessage.textContent = "Your catalog will appear after you sign in.";
    return;
  }

  setLoading();
  try {
    const products = await api(`/products?maxlimit=${elements.limit.value}`);
    state.products = Array.isArray(products) ? products : [];
    renderProducts();
  } catch (error) {
    elements.grid.innerHTML = "";
    elements.empty.hidden = false;
    elements.emptyTitle.textContent = "Could not load products";
    elements.emptyMessage.textContent = error.message;
  }
}

function filteredProducts() {
  let products = state.products;
  if (state.view === "saved") {
    products = products.filter((product) => state.saved.has(product._id));
  }
  if (state.query) {
    const query = state.query.toLowerCase();
    products = products.filter((product) =>
      product.title.toLowerCase().includes(query)
    );
  }
  return products;
}

function canManageProduct(product) {
  if (!state.user) return false;
  if (state.user.role === "admin") return true;
  return state.user.role === "seller" && product.sellerId === state.user.sub;
}

function renderProducts() {
  const products = filteredProducts();
  elements.empty.hidden = products.length > 0;
  elements.grid.hidden = products.length === 0;

  if (products.length === 0) {
    elements.emptyTitle.textContent = state.view === "saved" ? "Nothing saved yet" : "No products found";
    elements.emptyMessage.textContent = state.view === "saved"
      ? "Save products to find them quickly here."
      : "Try another search or refresh the catalog.";
  }

  elements.grid.innerHTML = products.map((product) => {
    const isSaved = state.saved.has(product._id);
    const actions = canManageProduct(product)
      ? `<div class="card-actions">
          <button class="card-action" type="button" data-edit="${escapeHtml(product._id)}">Edit</button>
          <button class="card-action danger" type="button" data-delete="${escapeHtml(product._id)}">Delete</button>
        </div>`
      : "";

    return `
      <article class="product-card">
        <div class="product-image-wrap">
          <img class="product-image" src="${escapeHtml(product.image)}" alt="${escapeHtml(product.title)}" loading="lazy"
            onerror="this.onerror=null;this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22600%22 height=%22480%22%3E%3Crect width=%22600%22 height=%22480%22 fill=%22%23eceee7%22/%3E%3Ctext x=%22300%22 y=%22240%22 text-anchor=%22middle%22 fill=%22%23979d91%22 font-family=%22Arial%22 font-size=%2224%22%3EImage unavailable%3C/text%3E%3C/svg%3E'" />
          <button class="save-button ${isSaved ? "saved" : ""}" type="button" data-save="${escapeHtml(product._id)}" aria-label="${isSaved ? "Remove from saved" : "Save product"}">
            <svg viewBox="0 0 24 24"><path d="M6.5 3.5h11v17L12 17l-5.5 3.5v-17Z"/></svg>
          </button>
        </div>
        <div class="product-info">
          <div class="product-title-row">
            <h3 class="product-title" title="${escapeHtml(product.title)}">${escapeHtml(product.title)}</h3>
            <span class="product-price">${formatPrice(product.price)}</span>
          </div>
          <p class="product-meta">${escapeHtml(product.createdAt ? new Date(product.createdAt).toLocaleDateString() : "Marketplace listing")}</p>
          ${actions}
        </div>
      </article>`;
  }).join("");
}

function updateSessionUI() {
  const payload = state.token ? decodeToken(state.token) : null;
  state.user = payload;

  document.querySelectorAll(".seller-only").forEach((element) => {
    element.hidden = !isSellerOrAdmin();
  });

  const accountName = document.querySelector("#accountName");
  const accountRole = document.querySelector("#accountRole");
  const accountAvatar = document.querySelector("#accountAvatar");
  const topAuthButton = document.querySelector("#topAuthButton");

  if (state.user) {
    const name = state.user.useremail ? state.user.useremail.split("@")[0] : "Member";
    accountName.textContent = name;
    accountRole.textContent = state.user.role || "Member";
    accountAvatar.textContent = name.charAt(0).toUpperCase();
    topAuthButton.textContent = "Sign out";
  } else {
    accountName.textContent = "Guest";
    accountRole.textContent = "Sign in to shop";
    accountAvatar.textContent = "G";
    topAuthButton.textContent = "Sign in";
  }
}

function openAuth(mode = "login") {
  setAuthMode(mode);
  elements.authOverlay.hidden = false;
  document.querySelector("#email").focus();
}

function setAuthMode(mode) {
  document.querySelectorAll(".auth-tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.authMode === mode);
  });
  document.querySelectorAll(".register-field").forEach((field) => {
    field.hidden = mode !== "register";
  });
  elements.authTitle.textContent = mode === "register" ? "Create your account" : "Welcome back";
  elements.authSubtitle.textContent = mode === "register"
    ? "Join Northstar as a buyer or seller."
    : "Sign in to browse and manage products.";
  elements.authSubmit.textContent = mode === "register" ? "Create account" : "Sign in";
  elements.authError.hidden = true;
  elements.authForm.dataset.mode = mode;
}

async function handleAuth(event) {
  event.preventDefault();
  const mode = elements.authForm.dataset.mode || "login";
  const data = Object.fromEntries(new FormData(elements.authForm));
  elements.authError.hidden = true;
  elements.authSubmit.disabled = true;
  elements.authSubmit.textContent = mode === "register" ? "Creating..." : "Signing in...";

  try {
    if (mode === "register") {
      await api("/api/register", { method: "POST", body: JSON.stringify(data) });
      showStatus("Account created. Sign in to continue.");
      setAuthMode("login");
    } else {
      const result = await api("/api/login", {
        method: "POST",
        body: JSON.stringify({ email: data.email, password: data.password }),
      });
      state.token = result.token;
      localStorage.setItem(TOKEN_KEY, state.token);
      elements.authOverlay.hidden = true;
      elements.authForm.reset();
      updateSessionUI();
      showStatus("Signed in successfully.");
      await loadProducts();
    }
  } catch (error) {
    elements.authError.textContent = error.message;
    elements.authError.hidden = false;
  } finally {
    elements.authSubmit.disabled = false;
    elements.authSubmit.textContent = mode === "register" ? "Create account" : "Sign in";
  }
}

function openProductModal(product = null) {
  elements.productError.hidden = true;
  elements.productForm.reset();
  document.querySelector("#productId").value = product?._id || "";
  document.querySelector("#productModalTitle").textContent = product ? "Edit product" : "Add product";
  document.querySelector("#productTitle").value = product?.title || "";
  document.querySelector("#productPrice").value = product?.price ?? "";
  document.querySelector("#productImage").value = product?.image || "";
  document.querySelector("#productSubmit").textContent = product ? "Save changes" : "Publish product";
  elements.productOverlay.hidden = false;
  document.querySelector("#productTitle").focus();
}

async function handleProductSubmit(event) {
  event.preventDefault();
  const id = document.querySelector("#productId").value;
  const body = {
    title: document.querySelector("#productTitle").value.trim(),
    price: Number(document.querySelector("#productPrice").value),
    image: document.querySelector("#productImage").value.trim(),
  };
  elements.productError.hidden = true;
  document.querySelector("#productSubmit").disabled = true;

  try {
    await api(id ? `/product/${id}` : "/products", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(body),
    });
    elements.productOverlay.hidden = true;
    showStatus(id ? "Product updated." : "Product published.");
    await loadProducts();
  } catch (error) {
    elements.productError.textContent = error.message;
    elements.productError.hidden = false;
  } finally {
    document.querySelector("#productSubmit").disabled = false;
  }
}

async function deleteProduct(id) {
  if (!window.confirm("Delete this product?")) return;
  try {
    await api(`/product/${id}`, { method: "DELETE" });
    showStatus("Product deleted.");
    await loadProducts();
  } catch (error) {
    showStatus(error.message, true);
  }
}

function setView(view) {
  state.view = view;
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.view === view);
  });
  document.querySelector(".sidebar").classList.remove("open");

  if (view === "saved") {
    elements.pageEyebrow.textContent = "Your collection";
    elements.pageTitle.textContent = "Saved products";
  } else if (view === "sell") {
    elements.pageEyebrow.textContent = "Seller workspace";
    elements.pageTitle.textContent = "Manage products";
  } else {
    elements.pageEyebrow.textContent = "Curated collection";
    elements.pageTitle.textContent = "Discover products";
  }
  renderProducts();
}

document.querySelectorAll(".nav-item").forEach((item) => {
  item.addEventListener("click", () => setView(item.dataset.view));
});

document.querySelectorAll(".auth-tab").forEach((tab) => {
  tab.addEventListener("click", () => setAuthMode(tab.dataset.authMode));
});

document.querySelectorAll("[data-close-modal]").forEach((button) => {
  button.addEventListener("click", () => {
    elements.authOverlay.hidden = true;
    elements.productOverlay.hidden = true;
  });
});

document.querySelectorAll(".overlay").forEach((overlay) => {
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) overlay.hidden = true;
  });
});

document.querySelector("#topAuthButton").addEventListener("click", () => {
  if (state.token) {
    state.token = null;
    state.user = null;
    localStorage.removeItem(TOKEN_KEY);
    updateSessionUI();
    state.products = [];
    setView("shop");
    showStatus("Signed out.");
  } else {
    openAuth();
  }
});

document.querySelector("#accountButton").addEventListener("click", () => {
  if (!state.token) openAuth();
});

document.querySelector("#addProductButton").addEventListener("click", () => openProductModal());
document.querySelector("#refreshButton").addEventListener("click", loadProducts);
document.querySelector("#menuButton").addEventListener("click", () => {
  document.querySelector(".sidebar").classList.toggle("open");
});

elements.search.addEventListener("input", (event) => {
  state.query = event.target.value.trim();
  renderProducts();
});

elements.limit.addEventListener("change", loadProducts);
elements.authForm.addEventListener("submit", handleAuth);
elements.productForm.addEventListener("submit", handleProductSubmit);

elements.grid.addEventListener("click", (event) => {
  const saveButton = event.target.closest("[data-save]");
  if (saveButton) {
    const id = saveButton.dataset.save;
    if (state.saved.has(id)) state.saved.delete(id);
    else state.saved.add(id);
    localStorage.setItem(SAVED_KEY, JSON.stringify([...state.saved]));
    renderProducts();
    return;
  }
  const editButton = event.target.closest("[data-edit]");
  if (editButton) {
    const product = state.products.find((item) => item._id === editButton.dataset.edit);
    if (product) openProductModal(product);
    return;
  }
  const deleteButton = event.target.closest("[data-delete]");
  if (deleteButton) deleteProduct(deleteButton.dataset.delete);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    elements.authOverlay.hidden = true;
    elements.productOverlay.hidden = true;
  }
});

updateSessionUI();
loadProducts();
