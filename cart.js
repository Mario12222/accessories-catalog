console.log("SHOPORA: بدأ تشغيل السكربت");
const PHONE = "972522858479";
const API_URL = "https://accessories-store-api.accessoriesstore.workers.dev";
const TOKEN_KEY = "accessories_customer_token";
const CART_KEY = "accessories_cart_v1";

let productsData = [];
let cart = [];

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

function loadSavedCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY) || "[]");

    if (Array.isArray(saved)) {
      cart = saved.filter(item =>
        Number.isSafeInteger(Number(item.product_id)) &&
        Number(item.product_id) > 0 &&
        Number.isSafeInteger(Number(item.quantity)) &&
        Number(item.quantity) >= 1 &&
        Number(item.quantity) <= 99
      ).map(item => ({
        product_id: Number(item.product_id),
        quantity: Number(item.quantity)
      }));
    }
  } catch (error) {
    cart = [];
  }
}

async function apiRequest(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (getToken()) {
    headers.Authorization = "Bearer " + getToken();
  }

  const result = await fetch(API_URL + path, {
    ...options,
    headers
  });

  const data = await result.json();

  if (!result.ok || data.success === false) {
    throw new Error(data.error || "حدث خطأ في الاتصال");
  }

  return data;
}

function renderCart() {
  const cartItems = document.getElementById("cartItems");
  const cartCount = document.getElementById("cartCount");
  const cartTotal = document.getElementById("cartTotal");
  const checkoutBtn = document.getElementById("checkoutBtn");

  let total = 0;
  let count = 0;
  let html = "";

  cart.forEach(item => {
    const product = productsData.find(
      p => Number(p.id) === item.product_id
    );

    if (!product) {
      html += `
        <div class="cart-item">
          <div class="cart-item-info">
            <strong>منتج غير موجود</strong>
            <small>قد يكون المنتج قد حُذف من المتجر.</small>
          </div>
          <button class="cart-remove"
            data-cart-remove="${item.product_id}">
            حذف
          </button>
        </div>
      `;
      return;
    }

    const price = Number(product.price);
    const available = product.status === "available";
    const subtotal = price * item.quantity;

    count += item.quantity;

    if (Number.isFinite(price)) {
      total += subtotal;
    }

    html += `
      <div class="cart-item">
        <div class="cart-item-info">
          <strong>${escapeHTML(product.name)}</strong>
          <small>
            ${escapeHTML(product.price)} ₪ × ${item.quantity}
            ${!available ? " | غير متوفر حالياً" : ""}
          </small>
        </div>

        <div class="cart-controls">
          ${
            available
            ? `
              <button data-cart-minus="${item.product_id}">−</button>
              <strong>${item.quantity}</strong>
              <button data-cart-plus="${item.product_id}"
                ${item.quantity >= 99 ? "disabled" : ""}>+</button>
            `
            : ""
          }

          <button class="cart-remove"
            data-cart-remove="${item.product_id}">
            حذف
          </button>
        </div>
      </div>
    `;
  });

  cartItems.innerHTML = html ||
    '<div class="cart-empty">السلة فارغة حالياً. تصفح المنتجات وأضف ما يعجبك.</div>';

  cartCount.textContent = `${count} منتجات`;
  cartTotal.textContent = `${total.toFixed(2)} ₪`;

  const hasUnavailable = cart.some(item => {
    const product = productsData.find(
      p => Number(p.id) === item.product_id
    );

    return !product || product.status !== "available";
  });

  checkoutBtn.disabled = cart.length === 0 || hasUnavailable;
}

document.getElementById("cartItems").addEventListener("click", event => {
  const plus = event.target.closest("[data-cart-plus]");
  const minus = event.target.closest("[data-cart-minus]");
  const remove = event.target.closest("[data-cart-remove]");

  if (plus) {
    const id = Number(plus.dataset.cartPlus);
    const item = cart.find(p => p.product_id === id);

    if (item && item.quantity < 99) {
      item.quantity++;
    }
  }

  if (minus) {
    const id = Number(minus.dataset.cartMinus);
    const item = cart.find(p => p.product_id === id);

    if (item) {
      item.quantity--;

      if (item.quantity <= 0) {
        cart = cart.filter(p => p.product_id !== id);
      }
    }
  }

  if (remove) {
    const id = Number(remove.dataset.cartRemove);
    cart = cart.filter(p => p.product_id !== id);
  }

  saveCart();
  renderCart();
});

async function loadProducts() {
  console.log("بدأ تحميل المنتجات");

  try {
    const response = await fetch(API_URL + "/api/products");

    console.log("حالة استجابة المنتجات:", response.status);

    const data = await response.json();

    console.log("بيانات المنتجات:", data);

    productsData = data.products || [];

    renderCart();

  } catch (error) {
    console.error("خطأ تحميل المنتجات:", error);

    document.getElementById("cartItems").innerHTML =
      '<div class="cart-empty">تعذر تحميل المنتجات. حاول تحديث الصفحة.</div>';
  }
}
document.querySelectorAll(".pickup-btn").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".pickup-btn").forEach(btn => {
      btn.classList.remove("selected");
    });

    button.classList.add("selected");
  });
});
document.getElementById("checkoutBtn").addEventListener("click", async event => {
  const messageBox = document.getElementById("cartMessage");
  messageBox.textContent = "";
const pickupLocation = document.querySelector(".pickup-btn.selected")?.dataset.location || "";
if (!pickupLocation) {
  messageBox.textContent = "يرجى اختيار مكان الاستلام قبل إتمام الطلب.";
  document.querySelector(".pickup-buttons").scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  return;
}
  if (!getToken()) {
    messageBox.textContent = "يجب تسجيل الدخول أولاً لإتمام الطلب.";
    return;
  }

  if (cart.length === 0) return;

  const items = cart.map(item => ({
    product_id: item.product_id,
    quantity: item.quantity
  }));

  const button = event.currentTarget;
  const originalText = button.textContent;

  const whatsappWindow = window.open("about:blank", "_blank");

  button.disabled = true;
  button.textContent = "جارٍ تسجيل الطلب...";

  try {
    const customerData = await apiRequest("/api/auth/me");
    const customer = customerData.customer;

    const result = await apiRequest("/api/orders", {
      method: "POST",
      body: JSON.stringify({ items })
    });
const pickupMessage = pickupLocation === "طرعان"
  ? "أرغب باستلام طلبي من طرعان."
  : "أرغب باستلام طلبي من كفر كنا.";
   const message =
  `مرحباً، أريد تأكيد طلبي رقم ${result.order_id}.\n\n` +
  result.items.map(item =>
    `• ${item.product_name}\n` +
    `الكمية: ${item.quantity}\n` +
    `سعر القطعة: ${item.price} شيكل\n` +
    `المجموع: ${(item.price * item.quantity).toFixed(2)} شيكل`
  ).join("\n\n") +
  `\n\nالمجموع الكلي: ${Number(result.total_amount).toFixed(2)} شيكل` +
  `\n\nمكان الاستلام: ${pickupLocation}` +
  `\n${pickupMessage}` +
  `\n\nالاسم: ${customer.name || ""}` +
  `\nالهاتف: ${customer.phone || ""}`;
    const whatsappUrl =
      "https://wa.me/" + PHONE +
      "?text=" + encodeURIComponent(message);

    cart = [];
    saveCart();
    renderCart();

    if (whatsappWindow) {
      whatsappWindow.location.href = whatsappUrl;
    } else {
      window.location.href = whatsappUrl;
    }

    alert("تم تسجيل طلبك بنجاح!");

  } catch (error) {
    if (whatsappWindow) {
      whatsappWindow.close();
    }

    messageBox.textContent = error.message;

  } finally {
    button.textContent = originalText;
    renderCart();
  }
});


loadSavedCart();
loadProducts();
