const reader = document.querySelector('.reader');
const title = reader.querySelector('h2');
const body = reader.querySelector('p');

document.querySelectorAll('[data-story]').forEach(link => {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        typeof reader.showModal !== 'function') return;
    const article = document.getElementById(link.dataset.story);
    if (!article) return;
    event.preventDefault();
    title.textContent = article.querySelector('h2').textContent;
    body.textContent = article.querySelector('p').textContent;
    reader.showModal();
  });
});

reader.addEventListener('click', event => {
  if (event.target === reader) reader.close();
});
