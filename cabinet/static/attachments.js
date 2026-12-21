"use strict";

// Keep the real multipart input in sync, so preview retries send the same files.
function setupAttachments(root) {
  const picker = root.querySelector("input");
  const zone = root.querySelector(".dropzone");
  const browse = root.querySelector("[data-browse]");
  const list = root.querySelector(".file-list");
  const message = root.querySelector("[role=status]");
  const template = root.querySelector("template");
  let chosen = Array.from(picker.files);
  function render() {
    list.replaceChildren();
    for (const file of chosen) {
      const item = template.content.cloneNode(true);
      item.querySelector("span").textContent = file.name;
      item.querySelector("small").textContent = file.size < 1048576
        ? Math.ceil(file.size / 1024) + " КБ"
        : (file.size / 1048576).toFixed(1).replace(".", ",") + " МБ";
      const remove = item.querySelector("button");
      remove.setAttribute("aria-label", "Убрать " + file.name);
      remove.onclick = () => {
        const index = chosen.indexOf(file);
        chosen.splice(index, 1);
        message.textContent = "";
        sync();
        (list.children[Math.min(index, chosen.length - 1)]?.querySelector("button") || browse).focus();
      };
      list.append(item);
    }
    browse.textContent = chosen.length ? "Добавить файлы" : "Выбрать файлы";
    browse.disabled = chosen.length >= 5;
  }
  function sync() {
    const buffer = new DataTransfer();
    for (const file of chosen) buffer.items.add(file);
    picker.files = buffer.files;
    render();
  }
  function add(files) {
    const warnings = new Set();
    for (const file of files) {
      if (!/\.(pdf|png|jpe?g)$/i.test(file.name)) warnings.add("Подходят только PDF, JPEG и PNG.");
      else if (!file.size) warnings.add("Пустые файлы не добавлены.");
      else if (file.size > 4 * 1024 * 1024) warnings.add("Файлы больше 4 МБ не добавлены.");
      else if (chosen.some(f => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified))
        warnings.add("Повторяющиеся файлы пропущены.");
      else if (chosen.length >= 5) warnings.add("Можно приложить до 5 файлов. Лишние файлы не добавлены.");
      else chosen.push(file);
    }
    message.textContent = [...warnings].join(" ");
    sync();
  }
  // On older mobile browsers keep their native selection behavior.
  try { sync(); } catch { return; }
  picker.hidden = true;
  zone.querySelector(".drop-copy").hidden = false;
  browse.addEventListener("click", () => picker.click());
  picker.addEventListener("change", () => add([...picker.files]));
  picker.form.addEventListener("reset", () => {
    chosen = [];
    message.textContent = "";
    render();
  });
  for (const name of ["dragenter", "dragover"]) {
    zone.addEventListener(name, event => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      zone.classList.add("dragging");
    });
  }
  zone.addEventListener("dragleave", event => {
    if (!zone.contains(event.relatedTarget)) zone.classList.remove("dragging");
  });
  zone.addEventListener("drop", event => {
    event.preventDefault();
    zone.classList.remove("dragging");
    add([...event.dataTransfer.files]);
  });
}
document.querySelectorAll("[data-attachments]").forEach(setupAttachments);
