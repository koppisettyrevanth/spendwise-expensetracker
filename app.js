"use strict";

(() => {
  const STORAGE_KEY = "pennytrail.expenses.v1";
  const categories = {
    food: { label: "Food & drink", color: "#80a98a", background: "#eef5ef", icon: "☕" },
    transport: { label: "Transport", color: "#8e9aca", background: "#f0f1f8", icon: "↗" },
    home: { label: "Home & bills", color: "#c89a70", background: "#f8f1eb", icon: "⌂" },
    shopping: { label: "Shopping", color: "#c78496", background: "#f8eef1", icon: "◇" },
    health: { label: "Health", color: "#78aaa6", background: "#edf5f4", icon: "+" },
    fun: { label: "Fun", color: "#a18bbb", background: "#f3f0f7", icon: "✦" },
    other: { label: "Other", color: "#9da69e", background: "#f1f3f1", icon: "•" }
  };
  const byId = (id) => document.getElementById(id);
  const form = byId("expense-form");
  const descriptionInput = byId("description");
  const amountInput = byId("amount");
  const categoryInput = byId("category");
  const dateInput = byId("date");
  const formMessage = byId("form-message");
  const toast = byId("toast");
  let expenses = [];
  let storageAvailable = true;
  let toastTimer;

  const localDateString = (date = new Date()) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const safeRead = (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      storageAvailable = false;
      return null;
    }
  };

  const safeWrite = (key, value) => {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (error) {
      storageAvailable = false;
      showFormMessage("Your browser couldn't save this change. Check available storage or privacy settings.", true);
      return false;
    }
  };

  const loadData = () => {
    const storedExpenses = safeRead(STORAGE_KEY);
    if (storedExpenses) {
      try {
        const parsed = JSON.parse(storedExpenses);
        if (!Array.isArray(parsed)) throw new TypeError("Saved expenses are not a list.");
        expenses = parsed.filter((expense) =>
          expense && typeof expense.id === "string" &&
          typeof expense.description === "string" && expense.description.trim() &&
          Number.isSafeInteger(expense.amountCents) && expense.amountCents > 0 &&
          Object.prototype.hasOwnProperty.call(categories, expense.category) &&
          isValidDate(expense.date)
        );
        if (expenses.length !== parsed.length) {
          showFormMessage("Some saved entries were invalid and could not be displayed.", true);
        }
      } catch (error) {
        expenses = [];
        showFormMessage("Saved expense data couldn't be read. New entries can still be added.", true);
      }
    }
  };

  const isValidDate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00`);
    return !Number.isNaN(date.getTime()) && localDateString(date) === value;
  };

  const formatMoney = (amountCents) => new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amountCents / 100);

  const formatDate = (value) => new Intl.DateTimeFormat(undefined, {
    month: "short", day: "numeric", year: "numeric"
  }).format(new Date(`${value}T00:00:00`));

  const showFormMessage = (message, isError = false) => {
    formMessage.textContent = message;
    formMessage.classList.toggle("error", isError);
  };

  const showToast = (message) => {
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2400);
  };

  const total = (list) => list.reduce((sum, expense) => sum + expense.amountCents, 0);

  const renderSummary = () => {
    const now = new Date();
    const thisMonth = expenses.filter((expense) => {
      const date = new Date(`${expense.date}T00:00:00`);
      return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    });
    byId("total-spent").textContent = formatMoney(total(expenses));
    byId("month-spent").textContent = formatMoney(total(thisMonth));
    byId("entry-count").textContent = String(expenses.length);
    byId("month-foot").textContent = `${new Intl.DateTimeFormat(undefined, { month: "long" }).format(now)} spending so far`;
    byId("breakdown-total").textContent = formatMoney(total(expenses));
  };

  const renderTransactions = () => {
    const list = byId("transaction-list");
    const message = byId("list-message");
    const query = byId("search").value.trim().toLocaleLowerCase();
    const visible = [...expenses]
      .filter((expense) => {
        const category = categories[expense.category].label.toLocaleLowerCase();
        return expense.description.toLocaleLowerCase().includes(query) || category.includes(query);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, 8);

    list.replaceChildren();
    if (visible.length === 0) {
      message.hidden = false;
      message.textContent = expenses.length === 0
        ? "No expenses yet. Add your first one below and your spending will show up here."
        : "No matching expenses. Try another search.";
      return;
    }
    message.hidden = true;
    visible.forEach((expense) => {
      const category = categories[expense.category];
      const row = document.createElement("div");
      row.className = "transaction-row";

      const description = document.createElement("div");
      description.className = "transaction-description";
      const icon = document.createElement("span");
      icon.className = "transaction-icon";
      icon.style.backgroundColor = category.background;
      icon.style.color = category.color;
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = category.icon;
      const title = document.createElement("span");
      title.className = "transaction-title";
      title.textContent = expense.description;
      description.append(icon, title);

      const categoryCell = document.createElement("span");
      categoryCell.className = "transaction-category";
      const dot = document.createElement("span");
      dot.className = "category-dot";
      dot.style.backgroundColor = category.color;
      dot.setAttribute("aria-hidden", "true");
      categoryCell.append(dot, document.createTextNode(category.label));

      const dateCell = document.createElement("time");
      dateCell.className = "transaction-date";
      dateCell.dateTime = expense.date;
      dateCell.textContent = formatDate(expense.date);

      const amountCell = document.createElement("span");
      amountCell.className = "transaction-amount";
      amountCell.textContent = `−${formatMoney(expense.amountCents)}`;

      const deleteButton = document.createElement("button");
      deleteButton.className = "delete-button";
      deleteButton.type = "button";
      deleteButton.dataset.expenseId = expense.id;
      deleteButton.setAttribute("aria-label", `Delete ${expense.description}, ${formatMoney(expense.amountCents)}`);
      deleteButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 13h11l1-13M9 7V4h6v3"/></svg>';

      row.append(description, categoryCell, dateCell, amountCell, deleteButton);
      list.append(row);
    });
  };

  const renderBreakdown = () => {
    const container = byId("category-breakdown");
    container.replaceChildren();
    if (expenses.length === 0) {
      const empty = document.createElement("p");
      empty.className = "breakdown-empty";
      empty.textContent = "Your category breakdown will appear here once you add an expense.";
      container.append(empty);
      return;
    }
    const sums = expenses.reduce((result, expense) => {
      result[expense.category] += expense.amountCents;
      return result;
    }, Object.fromEntries(Object.keys(categories).map((key) => [key, 0])));
    const ordered = Object.keys(categories)
      .filter((key) => sums[key] > 0)
      .sort((a, b) => sums[b] - sums[a]);

    ordered.forEach((key) => {
      const category = categories[key];
      const row = document.createElement("div");
      row.className = "category-row";
      const meta = document.createElement("div");
      meta.className = "category-meta";
      const name = document.createElement("span");
      name.className = "category-name";
      const dot = document.createElement("span");
      dot.className = "category-dot";
      dot.style.backgroundColor = category.color;
      dot.setAttribute("aria-hidden", "true");
      name.append(dot, document.createTextNode(category.label));
      const amount = document.createElement("span");
      amount.className = "category-amount";
      amount.textContent = formatMoney(sums[key]);
      meta.append(name, amount);
      const track = document.createElement("div");
      track.className = "progress-track";
      track.setAttribute("role", "img");
      const percentage = total(expenses) === 0 ? 0 : (sums[key] / total(expenses)) * 100;
      track.setAttribute("aria-label", `${category.label}: ${percentage.toFixed(1)}% of spending`);
      const fill = document.createElement("div");
      fill.className = "progress-fill";
      fill.style.width = `${percentage}%`;
      fill.style.backgroundColor = category.color;
      track.append(fill);
      row.append(meta, track);
      container.append(row);
    });
  };

  const render = () => {
    renderSummary();
    renderTransactions();
    renderBreakdown();
  };

  const validate = () => {
    let valid = true;
    const description = descriptionInput.value.trim();
    const amountText = amountInput.value.trim();
    const amount = Number(amountText);
    const date = dateInput.value;
    const descriptionField = descriptionInput.closest(".form-field");
    const amountField = amountInput.closest(".form-field");
    const dateField = dateInput.closest(".form-field");
    const errors = {
      description: description ? "" : "Add a short description.",
      amount: !amountText ? "Enter an amount." : (!/^\d+(?:\.\d{1,2})?$/.test(amountText) ? "Use up to two decimal places." : (!Number.isFinite(amount) || amount <= 0 ? "Amount must be greater than zero." : (amount > 999999999 ? "Amount is too large." : ""))),
      date: !isValidDate(date) ? "Choose a valid date." : ""
    };

    [["description", descriptionField], ["amount", amountField], ["date", dateField]].forEach(([name, field]) => {
      const error = byId(`${name}-error`);
      error.textContent = errors[name];
      field.classList.toggle("invalid", Boolean(errors[name]));
      if (errors[name]) valid = false;
    });
    return valid ? { description, amountCents: Math.round(amount * 100), date } : null;
  };

  const saveExpenses = () => safeWrite(STORAGE_KEY, JSON.stringify(expenses));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = validate();
    if (!value) {
      showFormMessage("Check the highlighted fields and try again.", true);
      return;
    }
    const expense = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      description: value.description,
      amountCents: value.amountCents,
      category: categoryInput.value,
      date: value.date,
      createdAt: Date.now()
    };
    expenses.push(expense);
    if (!saveExpenses()) {
      expenses.pop();
      return;
    }
    form.reset();
    dateInput.value = localDateString();
    document.querySelectorAll(".form-field.invalid").forEach((field) => field.classList.remove("invalid"));
    document.querySelectorAll(".field-error").forEach((field) => { field.textContent = ""; });
    showFormMessage("");
    render();
    showToast("Expense added");
    descriptionInput.focus();
  });

  byId("transaction-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-expense-id]");
    if (!button) return;
    const index = expenses.findIndex((expense) => expense.id === button.dataset.expenseId);
    if (index < 0) return;
    const [removed] = expenses.splice(index, 1);
    if (!saveExpenses()) {
      expenses.splice(index, 0, removed);
      render();
      return;
    }
    render();
    showToast("Expense deleted");
  });

  byId("search").addEventListener("input", renderTransactions);
  const today = new Date();
  dateInput.value = localDateString(today);
  byId("current-date").textContent = new Intl.DateTimeFormat(undefined, {
    month: "short", day: "numeric", year: "numeric"
  }).format(today);
  byId("today-label").textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long", month: "long", day: "numeric"
  }).format(today).toLocaleUpperCase();
  loadData();
  if (!storageAvailable) showFormMessage("Browser storage is unavailable. Changes may not be saved.", true);
  render();
})();
