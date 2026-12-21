// Static showcase only. Files never leave the picker. No live credentials or API.
(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const page = document.body.dataset.demo;
  const params = new URLSearchParams(location.search);
  const prefix = "stt-cabinet-demo-v1";
  const state = {profile:{}, objects:[], orders:[]};
  try { Object.assign(state, JSON.parse(sessionStorage.getItem(prefix))); } catch {}
  function orderVolume({quantity, unit, machines}) {
    const forms = {
      смена: {few:"смены", many:"смен"},
      час: {few:"часа", many:"часов"},
      рейс: {few:"рейса", many:"рейсов"},
      услуга: {few:"услуги", many:"услуг"}
    }[unit];
    const number = Number(quantity.replace(",", "."));
    const plural = Number.isInteger(number) ? new Intl.PluralRules("ru").select(number) : "few";
    const prefix = Number(machines) > 1 ? machines + " маш. × " : "";
    return prefix + quantity.replace(".", ",") + " " + (forms?.[plural] || unit);
  }
  function commit() {
    try {
      sessionStorage.setItem(prefix, JSON.stringify(state));
      return true;
    } catch {
      notify("Хранилище вкладки недоступно. Изменения не сохранены.", "error");
      return false;
    }
  }
  function notify(message, kind = "ok") {
    const box = $(".notice") || document.createElement("p");
    box.className = "notice " + kind;
    box.setAttribute("role", "status");
    box.textContent = message;
    $("main").prepend(box);
    box.scrollIntoView({block:"nearest"});
  }
  function writeRows(container, rows) {
    container.replaceChildren();
    for (const [key, value] of rows) {
      if (!value) continue;
      const row = document.createElement("div");
      const title = document.createElement("dt");
      const info = document.createElement("dd");
      title.textContent = key;
      info.textContent = value;
      row.append(title, info);
      container.append(row);
    }
  }
  function fill(form, fields) {
    for (const input of form.elements) {
      if (!input.name || !Object.hasOwn(fields,input.name) || input.type === "file") continue;
      if (input.type === "checkbox") input.checked = [].concat(fields[input.name]).includes(input.value);
      else input.value = fields[input.name];
    }
  }
  function capture(form, handle) {
    form.addEventListener("submit", e => {
      e.preventDefault();
      handle(new FormData(form));
    });
  }
  const form = $("main form");
  if ($(".identity") && state.profile.name) $(".identity strong").textContent = state.profile.name;
  if (page === "index") {
    fill(form, state.profile);
    capture(form, data => {
      state.profile = Object.fromEntries(data);
      if (commit()) {
        $(".identity strong").textContent = state.profile.name;
        notify("Профиль сохранён в этой вкладке.");
      }
    });
  }
  if (page === "objects") {
    const facts = document.createElement("dl");
    facts.className = "facts";
    form.before(facts);
    function render() { writeRows(facts, state.objects.map(item => [item.name,[item.address,item.coordinates].filter(Boolean).join(" · ")])); }
    render();
    capture(form, data => {
      const item = Object.fromEntries(data);
      state.objects = state.objects.filter(entry => entry.name !== item.name);
      state.objects.push(item);
      if (commit()) {
        render();
        form.reset();
        notify("Объект сохранён. Его можно выбрать в новой заявке.");
      }
    });
  }
  const selected = state.orders.find(item => item.id === params.get("demo"));
  if (page === "orders") {
    const queue = $(".queue");
    const sample = $(".order-row");
    sample.dataset.address = "Мытищи, тестовая площадка";
    for (const item of state.orders) {
      const row = sample.cloneNode(true);
      const link = "example.html?demo=" + encodeURIComponent(item.id);
      row.dataset.address = [item.fields.address,item.fields.load_address,item.fields.unload_address].join(" ");
      $(".item-title strong",row).textContent = item.title;
      $(".item-title small",row).textContent = item.id + " · " + item.date;
      $(".metric",row).lastChild.textContent = orderVolume(item.fields);
      $(".tile use",row).setAttribute("href","static/icons.svg#" + item.icon);
      $(".more summary",row).ariaLabel = "Действия по заявке " + item.id;
      for (const a of row.querySelectorAll("a")) {
        a.href = a.hash ? link + a.hash : a.href.includes("repeat.html") ? "request.html?demo="+encodeURIComponent(item.id) : link;
      }
      $(".queue-labels",queue).after(row);
    }
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Таких заявок нет. Измените запрос или выберите другой статус.";
    empty.hidden = true;
    queue.after(empty);
    const filter = () => {
      const {q,status} = form.elements;
      const term = q.value.trim().toLowerCase();
      for (const row of queue.querySelectorAll(".order-row")) {
        const text = $(".item-title",row).textContent + " " + row.dataset.address;
        row.hidden = !text.toLowerCase().includes(term) || (status.value && !$(".state",row).classList.contains(status.value));
      }
      queue.hidden = !$(".order-row:not([hidden])",queue);
      empty.hidden = !queue.hidden;
    };
    capture(form, filter);
    form.addEventListener("input",filter);
    filter();
  }
  if (page === "example" && params.has("demo")) {
    if (!selected) { location.replace("orders.html"); return; }
    $("h1").textContent = selected.title;
    $(".intro p").textContent = [selected.id,selected.date,orderVolume(selected.fields)].join(" · ");
    writeRows($(".facts"),selected.rows);
    $(".timeline").textContent = "Создана тестовая заявка в этой вкладке.";
    $(".work-layout .button.secondary").href = "request.html?demo=" + encodeURIComponent(selected.id);
    const print = document.createElement("button");
    print.className = "secondary";
    print.textContent = "Печать или PDF";
    print.onclick = () => window.print();
    $(".document-list").replaceWith(print);
    notify("Демонстрация. Заявка и вложения не отправлены диспетчеру.");
  }
  if (page !== "request" && page !== "repeat") return;
  if (page === "request") fill(form,state.profile);
  if (selected) fill(form,selected.fields);
  if (params.has("offer")) fill(form,Object.fromEntries(["offer","unit","quantity","machines"]
    .filter(key => params.has(key)).map(key => [key,params.get(key)])));
  if (state.objects.length) {
    const label = document.createElement("label");
    label.dataset.for = "rent repair work landscape goods";
    label.textContent = "Сохранённый объект";
    const select = document.createElement("select");
    select.dataset.object = "";
    select.add(new Option("Ввести данные вручную",""));
    for (const entry of state.objects) {
      const option = new Option(entry.name,entry.name);
      Object.assign(option.dataset,{address:entry.address, coordinates:entry.coordinates});
      select.add(option);
    }
    label.append(select);
    form.elements.address.closest(".fields").before(label);
  }
  capture(form, data => {
    const fields = {};
    const rows = [];
    let title = "";
    const channels = {phone:"Звонок",whatsapp:"WhatsApp",telegram:"Telegram",max:"MAX",email:"Email"};
    for (const key of new Set(data.keys())) {
      if (key === "consent") continue;
      if (key === "files") {
        const names = data.getAll(key).map(file=>file.name).filter(Boolean);
        if (names.length) rows.push(["Вложения",names.join(", ")]);
        continue;
      }
      if (key === "options" || key === "channels") {
        fields[key] = data.getAll(key);
        rows.push([key === "options" ? "Навеска" : "Способы ответа",fields[key].map(v=>channels[v] || v).join(", ")]);
        continue;
      }
      const input = form.elements.namedItem(key);
      fields[key] = data.get(key);
      const value = input.selectedOptions?.[0]?.textContent || input.value;
      if (key === "offer") title = value;
      const label = input.closest("label").cloneNode(true);
      label.querySelectorAll(".selection,input,select,textarea,.required,button").forEach(node=>node.remove());
      if (value) rows.push([label.textContent.trim(),value]);
    }
    if (fields.end_date && fields.desired_date && fields.end_date < fields.desired_date) {
      notify("Окончание не может быть раньше начала.", "error");
      return;
    }
    const dialog = document.createElement("dialog");
    dialog.className = "stt-draft";
    dialog.setAttribute("aria-labelledby","preview-title");
    dialog.innerHTML = '<div class="draft-head"><h2 id="preview-title">Черновик заявки</h2><button type="button" autofocus>Изменить</button></div><dl></dl><p class="draft-note">Это демонстрация. Заявка появится в этой вкладке. Письма и файлы не отправляются.</p><div class="draft-actions"><button data-print>Печать или PDF</button><button data-send>Создать тестовую заявку</button></div>';
    writeRows($("dl",dialog),rows);
    $(".draft-head button",dialog).onclick = () => dialog.close();
    $("[data-print]",dialog).onclick = () => window.print();
    $("[data-send]",dialog).onclick = () => {
      const id = "ДЕМО-" + String(state.orders.length+1).padStart(4,"0");
      const icon = ({goods:"package",repair:"wrench",landscape:"trees",work:"shovel",transport:"truck"})[form.elements.offer.selectedOptions[0].dataset.direction] || "digger";
      state.orders.push({title,fields,id,icon,rows,date:new Date().toLocaleDateString("ru-RU")});
      if (commit()) location.assign("example.html?demo="+encodeURIComponent(id));
      else {state.orders.pop(); dialog.close();}
    };
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  });
})();
