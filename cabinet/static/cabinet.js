"use strict";

function replaceOptions(select, entries, placeholder, previous) {
  select.replaceChildren(...(placeholder ? [new Option(placeholder, "")] : []), ...entries.map(value => new Option(value, value)));
  if (entries.includes(previous)) select.value = previous;
}

function catalogFilters(form) {
  const offer = form.querySelector("[data-offer]");
  const filters = form.querySelector("[data-catalog-filters]");
  if (!offer || !filters) return;
  filters.hidden = false;
  const direction = filters.querySelector("[data-direction]");
  const category = filters.querySelector("[data-category]");
  const subcategory = filters.querySelector("[data-subcategory]");
  const unit = form.querySelector("[data-unit-select]");
  const quantity = form.elements.quantity;
  const items = [...offer.options].slice(1);
  const sharing = form.querySelector("[data-service-link]");
  const linkField = sharing.querySelector("input");
  const hint = sharing.querySelector("small");
  const hintText = hint.textContent;
  function resetLink() {
    sharing.hidden = !offer.value;
    linkField.hidden = true;
    hint.textContent = hintText;
  }
  sharing.querySelector("button").addEventListener("click", async () => {
    if (!quantity.reportValidity() || !offer.reportValidity()) return;
    const parameters = new URLSearchParams({offer:offer.value, unit:unit.value, quantity:quantity.value});
    const machines = form.elements.machines;
    if (!machines.disabled) {
      if (!machines.reportValidity()) return;
      parameters.set("machines", machines.value);
    }
    const url = new URL(form.dataset.serviceUrl || "/request", location.href);
    url.search = parameters;
    try {
      await navigator.clipboard.writeText(url.href);
      hint.textContent = "Ссылка скопирована. Её можно отправить клиенту.";
    } catch {
      linkField.hidden = false;
      linkField.value = url.href;
      linkField.select();
      hint.textContent = "Скопируйте выделенную ссылку.";
    }
  });
  for (const input of [quantity, form.elements.machines, unit]) input.addEventListener("input",resetLink);
  // Keep long Russian service names readable while retaining native select pickers.
  const selectedNames = [direction, category, subcategory, offer].map(select => {
    const field = document.createElement("span");
    const title = document.createElement("span");
    field.className = "selection";
    title.className = "chosen";
    title.setAttribute("aria-hidden", "true");
    select.before(field);
    field.append(select, title);
    return () => { title.textContent = select.selectedOptions[0]?.textContent || ""; };
  });
  const initial = offer.selectedOptions[0]?.dataset;
  if (initial?.direction) {
    direction.value = initial.direction;
    refresh(initial.category, initial.subcategory);
  }
  for (const filter of [direction, category, subcategory]) {
    filter.addEventListener("change", () => refresh(filter === direction ? "" : category.value, filter === subcategory ? subcategory.value : ""));
  }
  offer.addEventListener("change", update);
  unit.addEventListener("change", applyQuantity);
  refresh(category.value, subcategory.value);

  function refresh(priorCategory, priorSubcategory) {
    const directional = items.filter(item => !direction.value || item.dataset.direction === direction.value);
    replaceOptions(category, [...new Set(directional.map(item => item.dataset.category))], "Все категории", priorCategory);
    category.closest("label").hidden = !!direction.value && category.options.length <= 2;
    const scoped = directional.filter(item => !category.value || item.dataset.category === category.value);
    replaceOptions(subcategory, [...new Set(scoped.map(item => item.dataset.subcategory))], "Все подкатегории", priorSubcategory);
    subcategory.closest("label").hidden = !!direction.value && subcategory.options.length <= 2;
    for (const item of items) {
      item.hidden = !scoped.includes(item) || !!subcategory.value && item.dataset.subcategory !== subcategory.value;
      item.disabled = item.hidden;
    }
    if (offer.selectedOptions[0]?.disabled) offer.value = "";
    update();
  }
  function update() {
    selectedNames.forEach(render => render());
    const selected = offer.selectedOptions[0]?.dataset;
    const type = selected?.direction || "";
    const choices = type === "rent" ? ["смена", "час"] : [selected?.unit || "услуга"];
    replaceOptions(unit, choices, "", unit.value);
    for (const node of form.querySelectorAll("[data-for]")) {
      node.hidden = !node.dataset.for.split(" ").includes(type);
      for (const input of node.querySelectorAll("input,textarea,select")) input.disabled = node.hidden;
    }
    resetLink();
    applyQuantity();
  }
  function applyQuantity() {
    const title = form.querySelector("[data-quantity-label]");
    title.textContent = unit.value === "смена" ? "Смен на одну машину" : unit.value === "час" ? "Часов на одну машину" : "Количество";
    const discrete = ["шт.", "смена"].includes(unit.value);
    quantity.step = discrete ? "1" : "0.001";
    quantity.min = quantity.step;
  }
}

for (const form of document.querySelectorAll("[data-request]")) catalogFilters(form);
for (const select of document.querySelectorAll("[data-party]")) {
  const update = () => {
    const fields = select.form.querySelector("[data-company]");
    fields.hidden = select.value === "person";
    for (const input of fields.querySelectorAll("input")) {
      const hideKpp = input.name === "kpp" && select.value === "ip";
      input.disabled = fields.hidden || hideKpp;
      if (input.name === "kpp") input.closest("label").hidden = hideKpp;
      if (["inn","organization"].includes(input.name)) input.required = !fields.hidden;
    }
  };
  select.addEventListener("change", update);
  update();
}
for (const button of document.querySelectorAll("[data-lookup]")) {
  button.addEventListener("click", async () => {
    const form = button.form;
    const status = form.querySelector("[data-lookup-result]");
    button.disabled = true;
    status.textContent = "Ищем реквизиты…";
    try {
      const response = await fetch("/lookup", {
        method: "POST",
        headers: {"Content-Type": "application/json", "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]').content},
        body: JSON.stringify({inn: form.elements.inn.value.trim()})
      });
      const result = await response.json();
      if (result.company) {
        for (const [key, value] of Object.entries(result.company)) {
          if (form.elements[key]) form.elements[key].value = value;
        }
        status.textContent = "Реквизиты заполнены. Проверьте их перед отправкой.";
      } else status.textContent = result.message || "Введите реквизиты вручную.";
    } catch {
      status.textContent = "Поиск сейчас недоступен. Можно ввести реквизиты вручную.";
    } finally {
      button.disabled = false;
    }
  });
}

const preview = document.querySelector("[data-invoice-preview]");
if (preview) {
  preview.showModal();
  preview.querySelector("[data-dialog-close]").addEventListener("click", () => preview.close());
  preview.querySelector("[data-print]").addEventListener("click", () => window.print());
  preview.querySelector("[data-share]").addEventListener("click", async () => {
    const status = preview.querySelector("[data-share-result]");
    try {
      const form = new FormData(document.querySelector("#invoice"));
      form.set("operation", "pdf");
      const response = await fetch("/invoice", {method: "POST", body: form});
      if (!response.ok || !response.headers.get("Content-Type")?.includes("application/pdf")) throw new Error("PDF");
      const file = new File([await response.blob()], "stt-invoice-preview.pdf", {type: "application/pdf"});
      if (navigator.canShare?.({files: [file]})) {
        await navigator.share({files: [file], title: "Предварительный расчёт"});
      } else {
        const anchor = document.createElement("a");
        anchor.href = URL.createObjectURL(file);
        anchor.download = file.name;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
        status.textContent = "PDF скачан. Его можно отправить как файл.";
      }
    } catch (error) {
      if (error.name !== "AbortError") status.textContent = "Воспользуйтесь кнопкой «Сохранить PDF».";
    }
  });
}

const map = document.querySelector("[data-map]");
if (map) {
  document.querySelector("[data-map-trigger]").addEventListener("click", () => {
    map.querySelector("iframe").src = "/map";
    map.showModal();
  });
  map.querySelector("[data-map-dismiss]").addEventListener("click", () => map.close());
  window.addEventListener("message", event => {
    if (event.origin === location.origin && event.source === map.querySelector("iframe").contentWindow &&
        typeof event.data?.coordinates === "string" && /^-?\d+\.\d+, -?\d+\.\d+$/.test(event.data.coordinates)) {
      document.querySelector('input[name="coordinates"]').value = event.data.coordinates;
      map.close();
    }
  });
}

const invoiceOffer = document.querySelector("[data-invoice-offer]");
if (invoiceOffer) {
  const unit = invoiceOffer.form.querySelector("[data-invoice-unit]");
  const update = () => {
    const selected = invoiceOffer.selectedOptions[0]?.dataset;
    const items = selected?.direction === "rent" ? ["смена", "час"] : [selected?.unit].filter(Boolean);
    replaceOptions(unit, items, items.length ? "" : "По каталогу", unit.value || selected?.unit);
  };
  invoiceOffer.addEventListener("change", update);
  update();
}

for (const selection of document.querySelectorAll("[data-object]")) {
  selection.addEventListener("change", () => {
    if (!selection.value) return;
    const item = selection.selectedOptions[0];
    selection.form.elements.address.value = item.dataset.address || "";
    selection.form.elements.coordinates.value = item.dataset.coordinates || "";
  });
}

for (const form of document.querySelectorAll("[data-request]")) {
  const choices = [...form.querySelectorAll("[name=channels]")];
  const validate = () => choices[0].setCustomValidity(choices.some(box => box.checked) ? "" : "Выберите способ связи.");
  choices.forEach(box => box.addEventListener("change", validate));
  validate();
  if (!form.querySelector("[data-catalog-filters]")) continue;
  const submit = form.querySelector("button[type=submit]");
  const status = form.querySelector("[data-status]");
  submit.disabled = false;
  if (form.dataset.serviceUrl) continue;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled) return;
    status.hidden = true;
    submit.disabled = true;
    const original = submit.textContent;
    submit.textContent = "Готовим черновик…";
    try {
      if (!window.STTRequest) throw new Error("Обновите страницу для просмотра заявки.");
      const snapshot = new FormData(form);
      const fields = new FormData(form);
      fields.delete("files");
      const draft = await STTRequest.post("/request/preview", fields);
      STTRequest.show(draft, () => STTRequest.post("/request", snapshot), result => {
        if (result.url) { location.assign(result.url); return; }
        const panel = document.createElement("section");
        panel.className = "panel stack";
        panel.tabIndex = -1;
        panel.innerHTML = '<h2></h2><p>Диспетчер уточнит условия. Копия заявки поставлена в очередь на отправку по email.</p><a href="/request">Оформить ещё одну заявку</a>';
        panel.querySelector("h2").textContent = "Заявка № " + result.number + " принята";
        form.replaceWith(panel);
        panel.focus();
      });
    } catch (error) {
      status.textContent = error.message;
      status.hidden = false;
      status.scrollIntoView({block:"center"});
    } finally {
      submit.disabled = false;
      submit.textContent = original;
    }
  });
}

// Restore the static mark between plays, including in low-power browsers.
const mark = document.querySelector(".mark video");
if (mark) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let started = false;
  function play() {
    if (motion.matches || document.hidden || !mark.paused) return;
    if (!mark.hasAttribute("src")) mark.src = mark.dataset.src;
    mark.muted = true;
    mark.currentTime = 0;
    mark.play().catch(() => mark.classList.remove("playing"));
  }
  mark.addEventListener("playing", () => {
    started = true;
    mark.classList.add("playing");
  });
  for (const eventName of ["ended", "error", "pause"]) {
    mark.addEventListener(eventName, () => mark.classList.remove("playing"));
  }
  mark.closest(".brand").addEventListener("pointerenter", e => {
    if (e.pointerType === "mouse") play();
  });
  motion.addEventListener("change", () => { if (motion.matches) mark.pause(); });
  document.addEventListener("visibilitychange", () => { if (!started) play(); });
  play();
}

const menu = document.querySelector(".bar .menu");
const navigation = document.querySelector("#cabinet-menu");
if (menu) {
  menu.addEventListener("click", () => {
    menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true"));
  });
  matchMedia("(max-width: 960px)").addEventListener("change", () => menu.setAttribute("aria-expanded", "false"));
}
function closeMenus(target, escape) {
  if (menu?.getAttribute("aria-expanded") === "true" && !navigation.contains(target) && !menu.contains(target)) {
    menu.setAttribute("aria-expanded", "false");
    if (escape) menu.focus();
  }
  for (const details of document.querySelectorAll(".more[open]")) {
    if (details.contains(target)) continue;
    details.open = false;
    if (escape) details.querySelector("summary").focus();
  }
}
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeMenus(null, true);
});
for (const name of ["click","focusin"]) document.addEventListener(name, e => closeMenus(e.target, false));
