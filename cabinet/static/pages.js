// Static showcase only. Files never leave the picker. No live credentials or API.
(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const page = document.body.dataset.demo;
  const staff = document.body.dataset.role==="dispatcher";
  const detailURL = staff ? "dispatcher-order.html" : "example.html";
  const statuses = JSON.parse(document.body.dataset.statuses || "{}");
  const params = new URLSearchParams(location.search);
  const prefix = "stt-cabinet-demo-v1";
  const state = {profile:{}, staffProfile:{}, objects:[], orders:[], sample:{}};
  window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
  try { Object.assign(state, JSON.parse(sessionStorage.getItem(prefix))); } catch {}
  if (document.body.dataset.resources) state.resources ||= JSON.parse(document.body.dataset.resources);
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
  function showProgress(root, order) {
    const status = order.status || "new";
    const badge = $(".state",root);
    badge.className = "state " + status;
    badge.textContent = statuses[status];
    if (order.price != null) {
      const target = $(".total",root) || $(".metric + .metric",root).lastChild;
      target.textContent = order.price.toLocaleString("ru-RU") + " ₽";
    }
  }

  function resourceName(r) {
    return [r.name,r.reference].filter(Boolean).join(" · ");
  }
  function resourcesPage() {
    const card = $(".resource");
    const list = card.parentElement;
    const add = $('[name=action][value=add]').form;
    const render = () => {
      list.replaceChildren();
      for (const item of state.resources) {
        const row = card.cloneNode(true);
        $("h2",row).textContent = item.name;
        $("p",row).textContent = [item.kind==="vehicle" ? "Машина" : "Оператор",item.reference].filter(Boolean).join(" · ");
        const control = $("form",row);
        if (item.issue) {
          const text = document.createElement("p");
          text.className = "notice error";
          text.textContent = item.issue;
          $("label",control).replaceWith(text);
          $("button",control).textContent = "Вернуть в работу";
        }
        capture(control, data => {
          item.issue = item.issue ? "" : data.get("issue");
          if (commit()) render();
        });
        list.append(row);
      }
    };
    render();
    capture(add, data => {
      state.resources.unshift({id:state.resources.length+1,kind:data.get("kind"),name:data.get("name"),reference:data.get("reference")});
      if (commit()) {
        add.reset();
        render();
        notify("Запись добавлена в тестовый справочник.");
      }
    });
  }

  // The two previews share only this tab's test orders. No server identity is created.
  function orderPage(order) {
    const status = order.status || "new";
    const actions = $(".total-panel").parentElement;
    const details = [];
    showProgress($("main"),order);
    if (order.terms) details.push(["Условия",order.terms],["Доставка",order.delivery.toLocaleString("ru-RU")+" ₽"]);
    if (order.assignment) details.push(["Техника",order.assignment.vehicle],["Оператор",order.assignment.operator]);
    if (order.reason) details.push(["Причина отмены",order.reason]);
    if (details.length) {
      const facts = document.createElement("dl");
      facts.className = "facts";
      writeRows(facts,details);
      $(".total-panel").append(facts);
    }
    for (const note of order.history || []) {
      const li = document.createElement("li");
      li.textContent = note;
      $(".timeline").prepend(li);
    }
    function save(next, note) {
      order.status = next;
      (order.history ||= []).push(note || statuses[next]);
      if (commit()) location.reload();
    }
    if (!staff) {
      if (status === "review" && order.terms) {
        const accept = document.createElement("button");
        accept.textContent = "Согласовать условия";
        accept.onclick = () => save("agreed","Заказчик согласовал условия");
        $(".total-panel").after(accept);
      }
      return;
    }

    const terms = $('[name=action][value=terms]').form;
    terms.hidden = !["new","review","agreed"].includes(status);
    if (order.terms) fill(terms,{amount:order.amount,delivery:order.delivery,terms:order.terms,confirmation:status==="agreed"?"yes":""});
    capture(terms,data => {
      const money = key => Number(data.get(key).trim().replace(/\s/g,"").replace(",","."));
      const amount = money("amount"), delivery = money("delivery");
      if (!(amount>0 && delivery>=0 && Number.isFinite(amount+delivery))) {
        notify("Проверьте стоимость и доставку.","error");
        return;
      }
      Object.assign(order,{amount,delivery,price:Math.round((amount+delivery)*100)/100,terms:data.get("terms")});
      save(data.has("confirmation")?"agreed":"review",data.has("confirmation")?"Условия согласованы":"Условия ожидают согласования");
    });

    const change = $('[name=action][value=status]').form;
    const next = JSON.parse(document.body.dataset.transitions)[status].filter(code=>!["assigned","agreed"].includes(code));
    change.hidden = next.length===0;
    const target = change.elements.target;
    target.replaceChildren(...next.map(code => new Option(statuses[code],code)));
    const reason = document.createElement("label");
    reason.innerHTML = 'Причина отмены<textarea name="reason" rows="2" maxlength="500"></textarea>';
    $("button",change).before(reason);
    const toggle = () => {
      reason.hidden = target.value!=="cancelled";
      change.elements.reason.required = !reason.hidden;
    };
    target.addEventListener("change",toggle);
    toggle();
    capture(change,data => {
      if (target.value==="cancelled") order.reason = data.get("reason");
      if (target.value==="review") delete order.assignment;
      save(target.value);
    });
    if (["agreed","assigned"].includes(status)) {
      const assign = document.createElement("form");
      assign.className = "panel stack";
      assign.innerHTML = '<h2>Назначить технику</h2><label>Машина<select name="vehicle" required></select></label><label>Оператор<select name="operator" required></select></label><button>Сохранить назначение</button>';
      for (const select of assign.querySelectorAll("select")) {
        select.add(new Option("Выберите",""));
        for (const resource of state.resources) {
          if (resource.kind !== select.name || resource.issue) continue;
          const name = resourceName(resource);
          select.add(new Option(name,resource.id,false,order.assignment?.[select.name]===name));
        }
      }
      change.before(assign);
      capture(assign,() => {
        order.assignment = Object.fromEntries([...assign.querySelectorAll("select")].map(s=>[s.name,s.selectedOptions[0].label]));
        save("assigned","Назначены техника и оператор");
      });
    }
  }

  function addOrder(data) {
    const id = "ДЕМО-" + String(state.orders.length+1).padStart(4,"0");
    state.orders.push({...data,id,staffOnly:staff,date:new Date().toLocaleDateString("ru-RU")});
    if (commit()) location.assign(detailURL+"?demo="+encodeURIComponent(id));
    else state.orders.pop();
  }

  const form = $("main form");
  const profileKey = staff ? "staffProfile" : "profile";
  if (page === "resources") resourcesPage();
  if (page === "callback") {
    capture(form,data=>{
      const phone = data.get("phone");
      const names = {phone:"Звонок",telegram:"Telegram",whatsapp:"WhatsApp",max:"MAX"};
      const channels = data.getAll("channels").map(k=>names[k]).join(", ");
      addOrder({title:"Обратный звонок",icon:"phone",fields:{phone,quantity:"1",unit:"услуга"},rows:[["Телефон",phone],["Способы ответа",channels]]});
    });
  }
  if ($(".identity") && state[profileKey].name) $(".identity strong").textContent = state[profileKey].name;
  if (page === "index") {
    fill(form, state[profileKey]);
    capture(form, data => {
      state[profileKey] = Object.fromEntries(data);
      if (commit()) {
        $(".identity strong").textContent = state[profileKey].name;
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
  const selected = state.orders.find(item => item.id === params.get("demo") && (staff || !item.staffOnly));
  if (page === "orders") {
    const queue = $(".queue");
    const sample = $(".order-row");
    sample.dataset.address = "Мытищи, тестовая площадка";
    sample.dataset.phone = "+79000000000";
    const template = sample.cloneNode(true);
    showProgress(sample,state.sample);
    for (const item of state.orders) {
      if (item.staffOnly && !staff) continue;
      const row = template.cloneNode(true);
      const link = detailURL+"?demo=" + encodeURIComponent(item.id);
      row.dataset.phone = item.fields.phone || "";
      row.dataset.address = [item.fields.address,item.fields.load_address,item.fields.unload_address].join(" ");
      $(".item-title strong",row).textContent = item.title;
      $(".item-title small",row).textContent = item.id + " · " + item.date;
      $(".metric",row).lastChild.textContent = orderVolume(item.fields);
      $(".tile use",row).setAttribute("href","static/icons.svg#" + item.icon);
      $(".more summary",row).ariaLabel = "Действия по заявке " + item.id;
      for (const a of row.querySelectorAll("a")) {
        a.href = a.hash ? link + a.hash : a.href.includes("repeat.html") ? "request.html?demo="+encodeURIComponent(item.id) : link;
      }
      showProgress(row,item);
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
        const digits = term.replace(/\D/g,"");
        const byPhone = staff && /^[+()0-9 .-]+$/.test(term) && digits && row.dataset.phone.replace(/\D/g,"").includes(digits);
        row.hidden = (!byPhone && !text.toLowerCase().includes(term)) || (status.value && !$(".state",row).classList.contains(status.value));
      }
      queue.hidden = !$(".order-row:not([hidden])",queue);
      empty.hidden = !queue.hidden;
    };
    capture(form, filter);
    form.addEventListener("input",filter);
    filter();
  }
  if (page === "example" && params.has("demo")) {
    if (!selected) { location.replace(staff?"dispatcher.html":"orders.html"); return; }
    $("h1").textContent = selected.title;
    $(".intro p").textContent = [selected.id,selected.date,orderVolume(selected.fields)].join(" · ");
    writeRows($(".facts"),selected.rows);
    $(".timeline").textContent = "Создана тестовая заявка в этой вкладке.";
    if (!staff) $(".work-layout .button.secondary").href = "request.html?demo=" + encodeURIComponent(selected.id);
    const print = document.createElement("button");
    print.className = "secondary";
    print.textContent = "Печать или PDF";
    print.onclick = () => window.print();
    $(".document-list").replaceWith(print);
    notify("Тестовая заявка. Письма и вложения не отправлялись.");
  }
  if (page === "example") orderPage(selected || state.sample);
  if (page !== "request" && page !== "repeat") return;
  if (!staff && page === "request") fill(form,state.profile);
  if (selected) fill(form,selected.fields);
  if (params.has("offer")) fill(form,Object.fromEntries(["offer","unit","quantity","machines"]
    .filter(key => params.has(key)).map(key => [key,params.get(key)])));
  if (!staff && state.objects.length) {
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
      const icon = ({goods:"package",repair:"wrench",landscape:"trees",work:"shovel",transport:"truck"})[form.elements.offer.selectedOptions[0].dataset.direction] || "digger";
      dialog.close();
      addOrder({title,fields,icon,rows});
    };
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  });
})();
