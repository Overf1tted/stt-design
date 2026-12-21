(() => {
  const view = document.querySelector('.map-view');
  const widget = view.querySelector('iframe');
  const compact = matchMedia('(max-width: 960px), (pointer: coarse)');

  // Some browsers give cross-origin frames a smaller viewport than their CSS box.
  // Measure an isolated local frame instead of guessing from devicePixelRatio.
  function checkFrame() {
    const probe = document.createElement('iframe');
    probe.sandbox = 'allow-scripts';
    probe.tabIndex = -1;
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:fixed;inset:0;width:288px;height:24px;border:0;visibility:hidden;pointer-events:none';
    probe.srcdoc = '<script>function report(){if(innerWidth)parent.postMessage(innerWidth,"*")}setTimeout(report,180);setTimeout(report,650)<\/script>';
    function finish() {
      clearTimeout(timer);
      window.removeEventListener('message', measure);
      probe.remove();
    }
    function measure(event) {
      if (event.source !== probe.contentWindow || !Number.isFinite(event.data) || event.data <= 0) return;
      const mismatch = Math.abs(probe.clientWidth - event.data) > 1;
      finish();
      if (mismatch) usePreview();
    }
    const timer = setTimeout(finish, 2500);
    window.addEventListener('message', measure);
    document.body.append(probe);
  }

  // Yandex's static constructor uses the original office marker and zoom.
  function usePreview() {
    const url = new URL('https://api-maps.yandex.ru/services/constructor/1.0/static/');
    url.searchParams.set('um', new URL(widget.src).searchParams.get('um'));
    url.searchParams.set('lang', 'ru_RU');
    const link = view.nextElementSibling.cloneNode(false);
    link.tabIndex = -1;
    const image = new Image();
    image.alt = 'Открыть на Яндекс Картах — Мытищи, улица Колонцова, 5';
    image.loading = 'lazy';
    const label = document.createElement('span');
    label.textContent = 'ул. Колонцова, 5';
    label.setAttribute('aria-hidden', 'true');
    image.onload = () => { link.className = 'ready'; };
    image.onerror = () => {
      link.className = 'unavailable';
      if (compact.matches) view.classList.add('no-preview');
    };
    link.append(image, label);

    function render() {
      if (!compact.matches) {
        view.classList.remove('no-preview');
        if (!widget.isConnected) view.replaceChildren(widget);
        return;
      }
      const {clientWidth: w, clientHeight: h} = view;
      if (!w || !h) return;
      const scale = Math.min(1.35, 650 / w, 450 / h);
      url.searchParams.set('width', Math.round(w * scale));
      url.searchParams.set('height', Math.round(h * scale));
      if (!link.isConnected) view.replaceChildren(link);
      if (image.src !== url.href) {
        link.className = '';
        image.src = url;
      }
    }
    let timer;
    new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(render, 120);
    }).observe(view);
    compact.addEventListener('change', render);
    render();
  }
  if (compact.matches) checkFrame();
  else compact.addEventListener('change', checkFrame, {once: true});
})();
