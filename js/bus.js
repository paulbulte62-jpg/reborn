// Demande de rafraîchissement de la vue courante, différée tant qu'un champ de
// saisie a le focus (évite de perdre le champ suivant pendant une saisie rapide).
let renderer = null;
let pending = false;

export function setRenderer(fn) {
  renderer = fn;
}

function isEditing() {
  const a = document.activeElement;
  return !!a && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName);
}

export function requestRender() {
  if (isEditing() || document.querySelector('.overlay')) {
    pending = true;
    return;
  }
  pending = false;
  renderer?.({ keepScroll: true });
}

export function flushRender() {
  if (pending) requestRender();
}

document.addEventListener('focusout', () => {
  setTimeout(() => { if (pending) requestRender(); }, 120);
});
