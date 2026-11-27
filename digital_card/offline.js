/* Local quote only. No uploads, requests, tracking or personal-data storage. */
(() => {
  'use strict';
  const $id = id => document.getElementById(id);
  const quote = $id('card-quote');
  if (!quote) return;
  const order = $id('card-order-form');
  const controls = {paper:$id('quote-paper'),format:$id('quote-format'),sides:$id('quote-sides'),quantity:$id('quote-quantity'),finish:$id('quote-finish'),time:$id('quote-time')};
  const setText = (id, text) => { if ($id(id).textContent !== text) $id(id).textContent = text; };
  let submitted = false, selectedFiles = [];
  const errorNodes = new Map();

  function sectionState(id, active, requiredIds = []) {
    const section = $id(id);
    section.hidden = !active;
    if (section.tagName === 'FIELDSET') section.disabled = !active;
    section.querySelectorAll('input,select,textarea,button').forEach(field => {
      field.disabled = !active;
      if (field.type !== 'button') field.required = active && requiredIds.includes(field.id);
    });
  }

  function moscowMinute() {
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(part=>[part.type,part.value]));
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  }

  function syncFields() {
    sectionState('quote-custom-size', controls.format.value === 'custom', ['quote-width','quote-height']);
    sectionState('quote-custom-quantity', controls.quantity.value === 'custom', ['quote-quantity-custom']);
    sectionState('quote-finish-fields', controls.finish.value === 'special', ['quote-finish-details']);
    sectionState('order-deadline-fields', controls.time.value === 'urgent');
    $id('order-deadline').min = moscowMinute();
    sectionState('order-address-fields', $id('order-receipt').value === 'delivery', ['order-address']);
    const mode = $id('order-artwork').value;
    order.querySelector('.card-artwork-file > label').textContent = mode === 'design' ? 'Логотип или пример' : 'Макет визитки';
    order.querySelector('.drawing-file-dropzone > span').textContent = mode === 'design' ? 'Прикрепить материалы' : 'Прикрепить макеты';
    order.querySelector('label[for="order-file-link"]').textContent = mode === 'design' ? 'Или ссылка на материалы' : 'Или ссылка на макет';
    order.querySelector('label[for="order-comment"]').textContent = mode === 'design' ? 'Задание дизайнеру' : 'Комментарий';
    $id('order-comment').placeholder = mode === 'design' ? 'Текст визитки, контакты, пожелания к дизайну или правки в существующем макете' : 'Пожелания к заказу или вопрос менеджеру';
  }

  function fileError() {
    const invalid = selectedFiles.find(file => !/\.(pdf|ai|cdr|indd|psd|jpe?g|png|tiff?|zip)$/i.test(file.name));
    if (invalid) return `Файл «${invalid.name}»: выберите PDF, графический исходник, изображение или ZIP.`;
    if (selectedFiles.reduce((n,file) => n + file.size,0) > 20*1024*1024) return 'Общий размер файлов больше 20 МБ. Удалите лишние файлы или укажите ссылку на облако.';
    return '';
  }

  function fileSize(bytes) {
    const format=value=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(value);
    return bytes < 1024 ? `${bytes} Б` : bytes < 1024*1024 ? `${format(bytes/1024)} КБ` : `${format(bytes/1024/1024)} МБ`;
  }

  function renderFiles() {
    const transfer = new DataTransfer();
    selectedFiles.forEach(file => transfer.items.add(file));
    $id('order-file').files = transfer.files;
    const list = $id('order-file-list');
    list.replaceChildren();list.hidden = !selectedFiles.length;
    selectedFiles.forEach((file,index) => {
      const item = document.createElement('li'), name = document.createElement('span'), button = document.createElement('button');
      name.textContent = `${file.name} (${fileSize(file.size)})`;
      button.type = 'button';button.className = 'card-file-remove';button.dataset.removeFile = String(index);button.textContent = 'Удалить';button.setAttribute('aria-label','Удалить файл '+file.name);
      item.append(name,button);list.append(item);
    });
    const bytes = selectedFiles.reduce((n,file) => n + file.size,0);
    setText('file-status',selectedFiles.length ? `Выбрано файлов: ${selectedFiles.length}. Всего ${fileSize(bytes)}.` : '');
    showFieldError($id('order-file'),fileError());
  }

  function acceptFiles(files, replace = false) {
    if (replace) selectedFiles = [];
    for (const file of files) if (!selectedFiles.some(existing => existing.name === file.name && existing.size === file.size && existing.lastModified === file.lastModified && existing.type === file.type)) selectedFiles.push(file);
    renderFiles();refresh();
  }

  function showFieldError(field,message) {
    let node = errorNodes.get(field.id) || $id(field.id+'-error');
    if (!node && message) {
      node = document.createElement('span');node.id = field.id+'-error';node.className = 'card-field-error';node.setAttribute('aria-live','polite');
      const anchor = field.type === 'file' ? field.closest('.drawing-file-picker') : field.type === 'checkbox' ? field.closest('label') : field;
      anchor.insertAdjacentElement('afterend',node);
    }
    if (node) {
      errorNodes.set(field.id,node);
      const described = new Set((field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));described.add(node.id);field.setAttribute('aria-describedby',[...described].join(' '));
      if (node.textContent !== message) node.textContent = message;
    }
    field.setAttribute('aria-invalid',String(!!message));
  }

  function collectErrors() {
    const errors = [], add = (id,message) => errors.push({field:$id(id),message});
    const number = (id,label,integer) => { const field=$id(id), value=Number(field.value);if (!field.value || !Number.isFinite(value) || value < 1 || (integer && !Number.isInteger(value)) || field.validity.stepMismatch) add(id,label); };
    if (controls.format.value === 'custom') { number('quote-width','Укажите ширину в миллиметрах, не меньше 1.',false);number('quote-height','Укажите высоту в миллиметрах, не меньше 1.',false); }
    if (controls.quantity.value === 'custom') number('quote-quantity-custom','Укажите тираж целым числом, не меньше 1.',true);
    if (controls.finish.value === 'special' && !$id('quote-finish-details').value.trim()) add('quote-finish-details','Укажите, какая отделка нужна.');
    const deadline=$id('order-deadline');
    if (!deadline.disabled && (deadline.validity.badInput || (deadline.value && (!deadline.validity.valid || new Date(deadline.value+'+03:00').getTime() < Date.now()-60000)))) add('order-deadline','Укажите будущие дату и время по Москве. Возможность изготовления подтвердит менеджер.');
    if ($id('order-receipt').value === 'delivery' && !$id('order-address').value.trim()) add('order-address','Укажите район или адрес доставки.');
    if (fileError()) add('order-file',fileError());
    const link=$id('order-file-link');
    if (link.value) { let valid=false;try {valid=['http:','https:'].includes(new URL(link.value).protocol);}catch{}if (!valid) add('order-file-link','Укажите полную ссылку на макет, начиная с https://.'); }
    const digits=$id('order-phone').value.replace(/\D/g,'');
    if (digits.length < 10 || digits.length > 15) add('order-phone','Укажите телефон: от 10 до 15 цифр.');
    if (!$id('order-email').validity.valid) add('order-email','Укажите email в формате name@example.ru или оставьте поле пустым.');
    if (!$id('order-consent').checked) add('order-consent','Подтвердите согласие на обработку данных для расчёта заказа.');
    errors.sort((a,b) => a.field.compareDocumentPosition(b.field) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    return errors;
  }

  function validate(focus = false) {
    const errors=collectErrors(), messages=new Map(errors.map(error=>[error.field.id,error.message]));
    for (const [id] of errorNodes) if ($id(id)) showFieldError($id(id),messages.get(id)||'');
    for (const error of errors) showFieldError(error.field,error.message);
    setText('order-status',errors[0]?.message || '');
    if (focus && errors.length) {
      const field=errors[0].field;
      (field.type === 'file' ? field.closest('.drawing-file-picker') : field).scrollIntoView({block:'center',behavior:'auto'});
      field.focus({preventScroll:true});
    }
    return !errors.length;
  }

  function refresh() {
    syncFields();
    if (submitted) validate();
    else if ($id('order-status').textContent) setText('order-status','');
  }

  refresh();
  order.addEventListener('input',onEdit);order.addEventListener('change',onEdit);
  function onEdit(event) {
    if (event.target.type === 'file') return;
    refresh();
  }
  $id('order-file').addEventListener('change',event=>acceptFiles([...event.target.files],!event.target.files.length));
  const dropzone=order.querySelector('.drawing-file-dropzone');
  dropzone.addEventListener('dragover',event=>event.preventDefault());
  dropzone.addEventListener('drop',event=>{event.preventDefault();acceptFiles([...event.dataTransfer.files]);});
  order.addEventListener('click',event=>{
    const removeFile=event.target.closest('[data-remove-file]');
    if (removeFile) { selectedFiles.splice(Number(removeFile.dataset.removeFile),1);renderFiles();refresh();$id('order-file').focus(); }
  });
  order.addEventListener('submit',event=>{
    event.preventDefault();event.stopImmediatePropagation();submitted=true;syncFields();
    if (validate(true)) { setText('order-status','Поля проверены. Заявка не отправлена: это локальная копия. Свяжитесь с типографией по телефону +7 (916) 623-21-92.');$id('order-status').focus(); }
  },true);

  document.addEventListener('click',event=>{
    const pick=event.target.closest('.card-price-pick');
    if (pick) {
      controls.paper.value=pick.dataset.paper;
      controls.quantity.value=pick.dataset.quantity;controls.sides.value=pick.dataset.sides;controls.format.value='standard';controls.finish.value='none';controls.time.value='normal';$id('quote-rounding').checked=false;
      refresh();$id('order').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});controls.paper.focus({preventScroll:true});
    }
    const trigger=event.target.closest('[data-inline-order], [data-open-modal="DigitalPrint"]');
    if (trigger) {
      if (trigger.hasAttribute('data-urgent-order')) controls.time.value='urgent';
      if (trigger.dataset.artworkMode) $id('order-artwork').value=trigger.dataset.artworkMode;
      refresh();setText('order-status','');
      if (trigger.hasAttribute('data-open-modal')) {event.preventDefault();window.bootstrap.Modal.getOrCreateInstance($id('DigitalPrint'),{backdrop:false}).show();}
      else {event.preventDefault();const destination=trigger.dataset.artworkMode==='design'?$id('order-comment'):order;destination.scrollIntoView({block:'start',behavior:'smooth'});}
    }
  },true);
  $id('DigitalPrint').addEventListener('shown.bs.modal',()=>document.querySelector('#DigitalPrint button')?.focus());
  const quick=$id('quick-order-form');
  quick.addEventListener('submit',event=>{
    event.preventDefault();
    quick.classList.remove('init');
    const phone=quick.querySelector('input[type=tel]'),response=quick.querySelector('.wpcf7-response-output');
    const digits=phone.value.replace(/\D/g,'');const valid=digits.length>=10&&digits.length<=15;
    response.textContent=valid?'Заявка заполнена. В автономной версии её нельзя отправить на сервер.':'Введите номер телефона полностью.';
    response.className='wpcf7-response-output '+(valid?'offline-success':'offline-error');
    phone.setAttribute('aria-invalid',String(!valid));if(!valid)phone.focus();
  });
  if(window.Fancybox)window.Fancybox.bind('[data-fancybox="card-examples"]',{infinite:false});
  const sticky=document.querySelector('[data-drawing-sticky-actions]');
  const hero=document.querySelector('.drawing-hero');
  const updateSticky=()=>sticky?.classList.toggle('is-visible',hero.getBoundingClientRect().bottom<0);
  window.addEventListener('scroll',updateSticky,{passive:true});window.addEventListener('resize',updateSticky);updateSticky();
  const nav=document.querySelector('#navbarNavDarkDropdown');
  nav?.addEventListener('shown.bs.collapse',()=>nav.querySelector('.collapse')?.classList.add('show'));
  nav?.addEventListener('hidden.bs.collapse',()=>nav.querySelector('.collapse')?.classList.remove('show'));
  document.querySelectorAll('.dropdown-submenu .dropdown-toggle').forEach(toggle=>{
    toggle.addEventListener('click',event=>{
      if(toggle.classList.contains('has-submenu'))event.preventDefault();
      event.stopPropagation();
      if(innerWidth>767)return;
      const submenu=toggle.closest('.dropdown-submenu'),menu=submenu.querySelector('.dropdown-menu'),open=!submenu.classList.contains('show');
      document.querySelectorAll('.dropdown-submenu.show').forEach(other=>{other.classList.remove('show');other.querySelector('.dropdown-menu').style.display='none';});
      submenu.classList.toggle('show',open);menu.style.display=open?'block':'none';
    });
  });
  document.querySelectorAll('.dropdown').forEach(dropdown=>dropdown.addEventListener('hidden.bs.dropdown',()=>{
    dropdown.querySelectorAll('.dropdown-submenu').forEach(submenu=>{submenu.classList.remove('show');const menu=submenu.querySelector('.dropdown-menu');if(menu)menu.style.display='none';});
  }));
})();
