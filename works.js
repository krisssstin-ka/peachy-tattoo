const gallery = document.querySelector('#gallery');
const additional = document.querySelector('#more-works');
const more = document.querySelector('.more');
const filters = [...document.querySelectorAll('[data-filter]')];
const cards = [...document.querySelectorAll('.work')];
const editorials = gallery.querySelectorAll('.editorial');
const status = document.querySelector('#results');
const preview = document.querySelector('.preview');

function selectFilter(filter) {
  const isAll = filter.dataset.filter === 'all';
  filters.forEach(button => button.setAttribute('aria-pressed', String(button === filter)));
  gallery.classList.toggle('filtered', !isAll);
  editorials.forEach(image => { image.hidden = !isAll; });
  cards.forEach(card => { card.hidden = !isAll && card.dataset.kind !== filter.dataset.filter; });
  const expanded = more.getAttribute('aria-expanded') === 'true';
  additional.hidden = isAll ? !expanded : ![...additional.children].some(card => !card.hidden);
  more.hidden = !isAll;
  status.textContent = 'Работ в подборке: ' + cards.filter(card =>
    !card.hidden && !card.closest('[hidden]')
  ).length;
}

filters.forEach(filter => filter.addEventListener('click', () => selectFilter(filter)));

more.addEventListener('click', () => {
  additional.hidden = !additional.hidden;
  more.setAttribute('aria-expanded', String(!additional.hidden));
  more.textContent = additional.hidden ? 'смотреть еще' : 'свернуть';
  if (!additional.hidden) additional.querySelector('button').focus();
});

document.querySelectorAll('.artwork').forEach(button => {
  button.addEventListener('click', () => {
    const source = button.querySelector('img');
    const image = preview.querySelector('img');
    image.src = source.currentSrc || source.src;
    image.alt = source.alt;
    preview.querySelector('#preview-title').textContent = source.alt;
    preview.showModal();
  });
});
preview.addEventListener('click', event => {
  if (event.target === preview) preview.close();
});
