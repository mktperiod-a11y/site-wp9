'use strict';
const button = document.querySelector('[data-destination]');
if (button) {
  const go = () => {
    const url = new URL(atob(button.dataset.destination.split('').reverse().join('')));
    if (url.protocol === 'https:') window.location.replace(url.href);
  };
  button.addEventListener('click', go);
  go();
}
