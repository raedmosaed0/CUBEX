/** Sidebar: navigation, sliding highlight, icon rail, drawer and engine status. */
import { $, h, icon } from './ui.js';
import { store } from './store.js';

const ENGINE = {
  ready: ['Solver ready', 'Runs on this device'],
  error: ['Solver unavailable', 'Reload to try again'],
};

export function initSidebar(groups) {
  const app = $('.app'), sidebar = $('#sidebar'), nav = $('#nav'), thumb = $('.nav-thumb', nav);
  const workspace = $('.workspace'), menu = $('#menu'), toggle = $('#rail-toggle'), closer = $('#drawer-close');
  const tip = h('div', { class: 'nav-tip', 'aria-hidden': true });
  document.body.append(tip);
  menu.append(icon('menu'));
  const toggleLabel = h('span', { class: 'side-label' }, 'Collapse sidebar');
  toggle.append(icon('panel'), toggleLabel);
  closer.append(icon('close'));

  // Must match the breakpoints in styles.css.
  const phone = matchMedia('(max-width: 680px)');
  const tablet = matchMedia('(min-width: 681px) and (max-width: 1100px)');
  let open = false; // drawer (phone) or expanded overlay (tablet)
  const isRail = () => !phone.matches && (tablet.matches ? !open : !!store.settings.sidebarCollapsed);

  groups.forEach(([title, items], n) => {
    const headingId = title && `nav-group-${n}`;
    nav.append(h('div', { class: `nav-group${n === groups.length - 1 ? ' end' : ''}`, role: title && 'group', 'aria-labelledby': headingId },
      title && h('p', { class: 'nav-heading', id: headingId }, title),
      items.map(([id, label, ic]) => h('a', { href: `#${id}`, 'data-route': id },
        h('span', { class: 'nav-icon' }, icon(ic)), h('span', { class: 'nav-label' }, label)))));
  });
  const links = [...nav.querySelectorAll('a')];
  const active = () => links.find((a) => a.getAttribute('aria-current') === 'page');

  /** Slide the highlight behind the current link. */
  function place() {
    const a = active();
    if (!a || !a.offsetHeight) return;
    thumb.style.height = `${a.offsetHeight}px`;
    thumb.style.transform = `translateY(${a.offsetTop}px)`;
    // Animate only after the first placement.
    if (!thumb.classList.contains('live')) requestAnimationFrame(() => thumb.classList.add('live'));
  }
  const sizes = new ResizeObserver(place);
  [nav, ...nav.querySelectorAll('.nav-group')].forEach((el) => sizes.observe(el));

  const hideTip = () => tip.classList.remove('show');
  function showTip(el, text) {
    if (!isRail()) return;
    const box = el.getBoundingClientRect();
    tip.textContent = text;
    tip.style.top = `${box.top + box.height / 2}px`;
    tip.style.left = `${sidebar.getBoundingClientRect().right + 8}px`;
    tip.classList.add('show');
  }
  const engine = $('#engine');
  const tipped = [...links.map((a) => [a, () => a.textContent]),
    [toggle, () => 'Expand sidebar'], [engine, () => $('strong', engine).textContent]];
  for (const [el, text] of tipped) {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') showTip(el, text()); });
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) showTip(el, text()); });
    el.addEventListener('pointerleave', hideTip);
    el.addEventListener('blur', hideTip);
  }
  nav.addEventListener('scroll', hideTip);

  function render() {
    const rail = isRail(), modal = open && (phone.matches || tablet.matches);
    app.classList.toggle('rail', rail);
    app.classList.toggle('open', modal);
    workspace.inert = modal;
    menu.setAttribute('aria-expanded', String(modal));
    const label = rail ? 'Expand sidebar' : 'Collapse sidebar';
    toggle.setAttribute('aria-label', label);
    toggleLabel.textContent = label;
    toggle.setAttribute('aria-expanded', String(!rail));
    hideTip();
  }

  function setOpen(value) {
    if (open === value) return;
    open = value;
    const opener = phone.matches ? menu : toggle;
    render();
    if (value) (active() ?? links[0]).focus({ preventScroll: true });
    else if (sidebar.contains(document.activeElement) || document.activeElement === document.body) opener.focus({ preventScroll: true });
  }

  menu.addEventListener('click', () => setOpen(true));
  closer.addEventListener('click', () => setOpen(false));
  $('.scrim').addEventListener('click', () => setOpen(false));
  toggle.addEventListener('click', () => {
    if (tablet.matches) return setOpen(!open);
    store.data.settings.sidebarCollapsed = !store.settings.sidebarCollapsed;
    store.save();
    app.classList.add('animate');
    render();
  });
  sidebar.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });

  // While the drawer is open, view shortcuts (timer, cube turns) must not fire behind it.
  for (const type of ['keydown', 'keyup']) {
    window.addEventListener(type, (e) => {
      if (!app.classList.contains('open')) return;
      e.stopPropagation();
      if (type === 'keydown' && e.key === 'Escape') setOpen(false);
    }, true);
  }
  for (const query of [phone, tablet]) query.addEventListener('change', () => { open = false; app.classList.remove('animate'); render(); });
  render();

  return {
    setActive(id) {
      for (const a of links) a.setAttribute('aria-current', a.dataset.route === id ? 'page' : 'false');
      setOpen(false);
      place();
      active()?.scrollIntoView({ block: 'nearest' });
    },
    setEngine(state) {
      const [title, detail] = ENGINE[state];
      engine.dataset.state = state;
      $('strong', engine).textContent = title;
      $('small', engine).textContent = detail;
    },
  };
}
