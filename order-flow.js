/* Standalone preview. No application, callback or lookup data is sent to a server. */
(() => {
  'use strict';
  const panel = document.querySelector('.flow-panel');
  if (!panel) return;
  const rent = panel.dataset.orderKind === 'rent';
  const title = panel.dataset.orderTitle;
  const rate = Number(panel.dataset.orderRate);
  const maximum = rent ? 365 : 999;
  const money = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
  const plurals = new Intl.PluralRules('ru-RU');
  const quantityLabel = value => value + ' ' + (rent ? ({one:'смена',few:'смены',many:'смен',other:'смены'}[plurals.select(value)]) : 'шт.');
  const quantityInputs = [...document.querySelectorAll('[data-order-quantity]')];
  const checkoutLink = document.querySelector('[data-start-request]');
  const checkoutURL = rent ? new URL(checkoutLink.href) : null;
  let count = 1;
  const requestForm = document.querySelector('.review-request');
  const requestSuccess = document.querySelector('[data-request-success]');
  const invoiceDialog = document.querySelector('.invoice-dialog');
  const customerForm = invoiceDialog.querySelector('form');
  let customer = null;
  let invoiceTrigger = null;
  const profile = document.querySelector('[data-demo-profile]');
  const demoCompany = {inn: '7701000019', name: 'ООО «Пример заказа»', address: 'г. Москва, ул. Примерная, д. 1 (тестовые данные)'};
  const today = new Date();
  const isoToday = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
  for (const input of requestForm.querySelectorAll('[type=date]')) input.min = isoToday;
  document.querySelector('[data-summary-title]').textContent = title;

  function update() {
    for (const input of quantityInputs) {
      if (document.activeElement !== input) input.value = count;
      const stepper = input.closest('.flow-stepper');
      stepper.querySelector('[data-count-step="-1"]').disabled = count <= 1;
      stepper.querySelector('[data-count-step="1"]').disabled = count >= maximum;
    }
    for (const total of document.querySelectorAll('[data-order-total]')) total.textContent = money(rate * count);
    if (checkoutURL) {
      checkoutURL.searchParams.set('shifts', String(count));
      checkoutLink.href = checkoutURL.href;
    }
    if (customer && !invoiceDialog.querySelector('.invoice-result').hidden) renderInvoice();
  }
  function commitQuantity(input) {
    if (!input.validity.valid || !Number.isSafeInteger(input.valueAsNumber)) {
      document.querySelector('[data-quantity-error]').textContent = 'Введите целое количество от 1 до ' + maximum + '.';
      return false;
    }
    count = input.valueAsNumber;
    document.querySelector('[data-quantity-error]').textContent = '';
    update();
    return true;
  }
  for (const input of quantityInputs) {
    input.addEventListener('input', () => commitQuantity(input));
    input.addEventListener('change', () => commitQuantity(input));
    for (const step of input.closest('.flow-stepper').querySelectorAll('[data-count-step]')) {
      step.addEventListener('click', () => {
        input.value = Math.min(maximum, Math.max(1, count + Number(step.dataset.countStep)));
        commitQuantity(input);
      });
    }
  }
  update();

  checkoutLink.addEventListener('click', event => {
    const input = quantityInputs[0];
    if (!commitQuantity(input)) {
      event.preventDefault();
      event.stopPropagation();
      input.reportValidity();
      return;
    }
    if (checkoutURL) return;
    requestForm.hidden = false;
    requestSuccess.hidden = true;
    quantityInputs[1].value = count;
    requestForm.elements.namedItem('name').focus({preventScroll: true});
  });

  const deliveryInput = requestForm.elements.namedItem('address');
  for (const radio of requestForm.querySelectorAll('[name=delivery]')) {
    radio.addEventListener('change', () => {
      const delivering = requestForm.elements.namedItem('delivery').value === 'Доставка';
      deliveryInput.required = delivering;
      deliveryInput.closest('label').hidden = !delivering;
      deliveryInput.disabled = !delivering;
    });
  }
  if (!rent) deliveryInput.disabled = true;

  for (const form of document.querySelectorAll('[data-demo-form]')) {
    maskPhone(form.elements.namedItem('phone'));
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (form.dataset.demoForm === 'callback') {
        const channel = form.elements.namedItem('callback-channel').value;
        form.querySelector('output').textContent = 'Запрос на связь через «' + channel + '» подготовлен. В макете он не отправляется.';
        return;
      }
      if (!commitQuantity(quantityInputs[1])) return;
      const data = new FormData(form);
      const receipt = requestSuccess.querySelector('dl');
      receipt.replaceChildren();
      const rows = [['Заказ', title], ['Количество', quantityLabel(count)], ['Стоимость', money(rate * count)], ['Контакт', data.get('name') + ', ' + data.get('phone')], ['Связь', data.get('request-channel')]];
      if (data.get('address')) rows.push([rent ? 'Объект' : 'Доставка', data.get('address')]);
      if (data.get('date')) rows.push(['Дата подачи', data.get('date').split('-').reverse().join('.') + (data.get('time') ? ', ' + data.get('time') : '')]);
      for (const [key, value] of rows) {
        const row = document.createElement('div');
        const term = document.createElement('dt');
        const detail = document.createElement('dd');
        term.textContent = key;
        detail.textContent = value;
        row.append(term, detail);
        receipt.append(row);
      }
      requestForm.hidden = true;
      requestSuccess.hidden = false;
      requestSuccess.tabIndex = -1;
      requestSuccess.focus({preventScroll: true});
      requestSuccess.scrollIntoView({block: 'nearest'});
    });
  }
  document.querySelector('[data-edit-request]').addEventListener('click', () => {
    requestForm.hidden = false;
    requestSuccess.hidden = true;
    requestForm.elements.namedItem('name').focus({preventScroll: true});
  });
  document.querySelector('[data-back-order]').addEventListener('click', () => panel.scrollIntoView({block: 'center'}));

  const inn = customerForm.elements.namedItem('inn');
  const company = customerForm.elements.namedItem('company');
  const address = customerForm.elements.namedItem('companyAddress');
  const customerFields = customerForm.querySelector('.invoice-customer-fields');
  const lookupStatus = customerForm.querySelector('[data-lookup-status]');
  const lookupButton = customerForm.querySelector('[type=submit]');
  const editor = invoiceDialog.querySelector('.invoice-editor');
  const result = invoiceDialog.querySelector('.invoice-result');
  const invoiceStatus = invoiceDialog.querySelector('[data-invoice-status]');
  profile.addEventListener('change', () => {
    customerForm.reset();
    inn.setCustomValidity('');
    customer = null;
    lookupStatus.textContent = '';
    customerFields.hidden = true;
    company.disabled = address.disabled = true;
  });

  function setCustomerFields(value) {
    company.value = value?.name || '';
    address.value = value?.address || '';
    customerFields.hidden = false;
    company.disabled = address.disabled = false;
    lookupButton.textContent = 'Обновить реквизиты';
  }
  function validInn() {
    inn.setCustomValidity(/^\d{10}$|^\d{12}$/.test(inn.value) ? '' : 'Введите ИНН из 10 или 12 цифр.');
    return inn.reportValidity();
  }
  inn.addEventListener('input', () => {
    inn.value = inn.value.replace(/\D/g, '').slice(0, 12);
    inn.setCustomValidity('');
    lookupStatus.textContent = '';
    customerFields.hidden = true;
    company.disabled = address.disabled = true;
    customer = null;
    lookupButton.textContent = 'Найти реквизиты';
  });
  document.querySelector('[data-sample-inn]').addEventListener('click', () => {
    inn.value = demoCompany.inn;
    inn.dispatchEvent(new Event('input'));
    customerForm.requestSubmit();
  });
  customerForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!validInn()) return;
    if (inn.value === demoCompany.inn) {
      setCustomerFields(demoCompany);
      lookupStatus.textContent = 'Подставлены тестовые реквизиты. Проверьте данные ниже.';
    } else {
      setCustomerFields(null);
      lookupStatus.textContent = 'Для этого ИНН в макете нет данных. Введите наименование и адрес вручную.';
      company.focus();
    }
  });
  document.querySelector('[data-preview-invoice]').addEventListener('click', () => {
    if (!validInn() || !company.reportValidity() || !address.reportValidity()) return;
    customer = {inn: inn.value, name: company.value.trim(), address: address.value.trim()};
    if (!customer.name || !customer.address) return;
    renderInvoice();
    editor.hidden = true;
    result.hidden = false;
    invoiceDialog.scrollTop = 0;
    document.querySelector('[data-save-invoice]').focus({preventScroll: true});
  });
  const escape = value => String(value).replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]));
  function renderInvoice() {
    const date = today.toLocaleDateString('ru-RU');
    const note = rent ? 'Стоимость подачи техники в образец не включена и согласуется по адресу объекта.' : 'Доставка в образец не включена. Наличие товара и условия получения подтверждает менеджер.';
    document.querySelector('[data-invoice-paper]').innerHTML = `<p class="invoice-sample">Образец для согласования. Не предназначен для оплаты.</p>
      <h3>Счёт № ПР-001 от ${date}</h3><dl><div><dt>Поставщик</dt><dd>СТТ-Сервис<br>Демонстрационные реквизиты. Банковские данные не заполнены.</dd></div><div><dt>Заказчик</dt><dd>${escape(customer.name)}<br>ИНН ${escape(customer.inn)}<br>${escape(customer.address)}</dd></div></dl>
      <table><thead><tr><th>Наименование</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead><tbody><tr><td>${escape(title)}</td><td>${quantityLabel(count)}</td><td>${money(rate)}</td><td>${money(rate * count)}</td></tr></tbody></table>
      <p class="invoice-total">Итого: ${money(rate * count)}</p><p class="invoice-footnote">${note} Это демонстрационный документ, а не основание для оплаты.</p>`;
    invoiceStatus.textContent = '';
  }
  function openInvoice(event) {
    if (!commitQuantity(quantityInputs[0])) {
      quantityInputs[0].reportValidity();
      return;
    }
    invoiceTrigger = event.currentTarget;
    editor.hidden = false;
    result.hidden = true;
    invoiceStatus.textContent = '';
    customerForm.querySelector('[data-profile-note]').hidden = profile.value !== 'company';
    if (profile.value === 'company') {
      inn.value = demoCompany.inn;
      inn.setCustomValidity('');
      setCustomerFields(demoCompany);
      lookupStatus.textContent = 'Проверьте реквизиты из тестового профиля.';
    } else if (!inn.value) {
      customerFields.hidden = true;
      company.disabled = address.disabled = true;
    }
    invoiceDialog.showModal();
    invoiceDialog.scrollTop = 0;
  }
  document.querySelector('[data-open-invoice]').addEventListener('click', openInvoice);
  document.querySelector('[data-close-invoice]').addEventListener('click', () => invoiceDialog.close());
  invoiceDialog.addEventListener('close', () => invoiceTrigger?.focus({preventScroll: true}));
  invoiceDialog.addEventListener('click', event => {
    const bounds = invoiceDialog.getBoundingClientRect();
    if (event.target === invoiceDialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) invoiceDialog.close();
  });
  document.querySelector('[data-change-invoice]').addEventListener('click', () => {
    editor.hidden = false;
    result.hidden = true;
    company.focus({preventScroll: true});
    invoiceDialog.scrollTop = 0;
  });
  function invoiceFile() {
    const css = 'body{font:15px/1.5 Arial,sans-serif;color:#25251e;max-width:800px;margin:40px auto;padding:20px}h3{font-size:26px}dl>div{display:grid;grid-template-columns:100px 1fr;gap:14px;margin:16px 0}dd{margin:0}table{width:100%;border-collapse:collapse;margin:24px 0}th,td{border:1px solid #bbb;padding:10px;text-align:left}.invoice-sample{background:#fff3cf;padding:12px}.invoice-total{text-align:right;font-size:22px;font-weight:bold}.invoice-footnote{font-size:12px}@media print{body{margin:0}@page{size:A4;margin:16mm}}';
    const html = '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Образец счёта СТТ-Сервис</title><style>' + css + '</style><body>' + document.querySelector('[data-invoice-paper]').innerHTML + '</body></html>';
    return new File([html], 'СТТ-Сервис_образец_счёта.html', {type: 'text/html'});
  }
  function download(file) {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  document.querySelector('[data-save-invoice]').addEventListener('click', () => {
    download(invoiceFile());
    invoiceStatus.textContent = 'Образец сохранён в HTML. Его можно открыть и сохранить в PDF через печать.';
  });
  document.querySelector('[data-print-invoice]').addEventListener('click', () => window.print());
  document.querySelector('[data-share-invoice]').addEventListener('click', async () => {
    const file = invoiceFile();
    try {
      if (navigator.canShare?.({files: [file]})) {
        await navigator.share({files: [file], title: 'Образец счёта СТТ-Сервис'});
        invoiceStatus.textContent = 'Файл передан в меню отправки.';
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(document.querySelector('[data-invoice-paper]').innerText);
        invoiceStatus.textContent = 'Текст счёта скопирован. Вставьте его в сообщение или сохраните файл для отправки.';
      } else {
        download(file);
        invoiceStatus.textContent = 'Счёт сохранён файлом. Прикрепите его к сообщению.';
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        download(file);
        invoiceStatus.textContent = 'Откройте сохранённый файл, чтобы отправить счёт.';
      }
    }
  });
})();
