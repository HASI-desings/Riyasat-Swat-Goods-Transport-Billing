// Keyboard/focus helpers for long forms.
//
// Every navigable control carries `data-field="<name>"`. Order on screen
// = DOM order, so Enter always moves to whatever is visually next, even
// when the layout switches between one and two columns.

function fieldsIn(container) {
  return Array.from(container.querySelectorAll('[data-field]')).filter(
    (el) => !el.disabled && el.offsetParent !== null
  );
}

/**
 * onKeyDown handler: Enter moves focus to the next field.
 * `canLeave(fieldName)` returns false (and shows its own error) to keep
 * focus on a required field that's still empty/invalid.
 * `onLast()` runs when Enter is pressed on the last field.
 */
export function handleEnterToNext(e, { container, canLeave, onLast }) {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
  const target = e.target;
  const field = target?.dataset?.field;
  if (!field || target.tagName === 'TEXTAREA') return;
  // Let a button (e.g. the date picker trigger) do its own Enter action.
  if (target.tagName === 'BUTTON') return;

  e.preventDefault();
  if (canLeave && !canLeave(field)) return;

  const list = fieldsIn(container);
  const idx = list.indexOf(target);
  const next = list[idx + 1];
  if (next) {
    next.focus();
    next.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  } else {
    onLast?.();
  }
}

/** Smooth-scroll to the first field (in screen order) that has an error, and focus it. */
export function focusFirstInvalid(container, errors) {
  if (!container) return;
  const first = fieldsIn(container).find((el) => errors[el.dataset.field]);
  if (!first) return;
  first.scrollIntoView({ behavior: 'smooth', block: 'center' });
  // Focus after the scroll starts; preventScroll keeps it smooth.
  setTimeout(() => first.focus({ preventScroll: true }), 280);
}
