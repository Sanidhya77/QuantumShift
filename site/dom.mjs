// Small helpers. Every value from a request reaches the page as text, never as HTML.
export const $ = (selector, root = document) => root.querySelector(selector);

export function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter(child => child !== null && child !== undefined));
  return node;
}

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'ico');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', '#' + name);
  svg.append(use);
  return svg;
}

export const results = { pass: ['ok', 'Passed'], fail: ['no', 'Failed'], unproven: ['un', 'Not proven'] };
export const verdicts = { READY: ['ok', 'Ready'], NOT_READY: ['no', 'Not ready'], NOT_PROVEN: ['un', 'Not proven'] };

export function mark([name, word], className) {
  return el('span', className + ' ' + name, icon(name), word);
}

// A row of buttons where one is chosen.
export function choices(host, labels, pick) {
  const buttons = labels.map((label, i) => {
    const button = el('button', '', label);
    button.type = 'button';
    button.addEventListener('click', () => choose(i));
    return button;
  });
  const choose = i => {
    buttons.forEach((button, k) => button.setAttribute('aria-pressed', String(k === i)));
    pick(i);
  };
  host.replaceChildren(...buttons);
  return choose;
}

export function saveFile(name, type, text) {
  const link = el('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
