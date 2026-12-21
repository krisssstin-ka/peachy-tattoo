(() => {
  const dialog = document.querySelector('#artist-quiz');
  const form = dialog.querySelector('form');
  const steps = [...form.querySelectorAll('[data-step]')];
  const back = form.querySelector('[data-back]');
  const next = form.querySelector('[type=submit]');
  const progress = dialog.querySelector('progress');
  const counter = dialog.querySelector('.quiz-step-label');
  const result = dialog.querySelector('.quiz-result');
  const resultList = result.querySelector('dl');
  const otherZone = form.querySelector('#other-zone');
  const otherInput = otherZone.querySelector('input');
  const labels = {
    zone: 'Зона', style: 'Стиль', size: 'Размер', music: 'Музыка', drink: 'Напиток',
    conversation: 'Общение', notes: 'Идея и пожелания', name: 'Имя', phone: 'Телефон'
  };
  let current = 0;
  let summary = [];

  function showStep(index) {
    current = index;
    steps.forEach((step, i) => { step.hidden = i !== index; });
    back.hidden = index === 0;
    next.textContent = index === steps.length - 1 ? 'Собрать анкету' : 'Далее →';
    progress.value = Math.min(index + 1, progress.max);
    counter.textContent = index < progress.max ? (index + 1) + ' из 4' : 'Контакты';
    dialog.scrollTop = 0;
    steps[index].querySelector('legend').focus({preventScroll: true});
  }

  form.addEventListener('change', event => {
    if (event.target.name !== 'zone') return;
    const isOther = event.target.value === 'Другая зона';
    otherZone.hidden = !isOther;
    otherInput.disabled = !isOther;
  });
  back.addEventListener('click', () => showStep(current - 1));

  form.addEventListener('submit', event => {
    event.preventDefault();
    const invalid = [...steps[current].querySelectorAll('input, textarea')].find(field => !field.checkValidity());
    if (invalid) {
      invalid.reportValidity();
      return;
    }
    if (current < steps.length - 1) {
      showStep(current + 1);
      return;
    }

    const values = new FormData(form);
    summary = Object.entries(labels).flatMap(([key, label]) => {
      const value = (key === 'zone' && values.get('otherZone') || values.get(key) || '').trim();
      return value ? [[label, value]] : [];
    });
    resultList.replaceChildren(...summary.flatMap(([label, value]) => {
      const term = document.createElement('dt');
      const definition = document.createElement('dd');
      term.textContent = label;
      definition.textContent = value;
      return [term, definition];
    }));
    form.hidden = true;
    result.hidden = false;
    counter.textContent = 'Итог';
    dialog.scrollTop = 0;
    result.querySelector('h3').focus({preventScroll: true});
  });

  result.querySelector('[data-edit]').addEventListener('click', () => {
    result.hidden = true;
    form.hidden = false;
    showStep(steps.length - 1);
  });
  result.querySelector('[data-download]').addEventListener('click', () => {
    const copy = ['Анкета Peachy.tattoo', ...summary.map(([label, value]) => label + ': ' + value)].join('\n');
    const url = URL.createObjectURL(new Blob([copy], {type: 'text/plain;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'peachy-tattoo-anketa.txt';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
})();
