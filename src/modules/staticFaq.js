// Keep CMS, native disclosures, navigation and autoplay on their own paths.
export function pilotList(list) {
  const { hostname, pathname } = location;
  const uk = hostname === 'persybooths-uk.webflow.io';
  if (!uk && hostname !== 'persybooths-com-a171e119102a6875fb6aff4.webflow.io') return false;
  if (/^\/gb(?:\/|$)/.test(pathname) || list.matches('[data-accordion-autoplay],[data-schema-faq]')) return false;
  const shared = list.matches([
    '.section_knowledge-faq .product-faq_list',
    '.section_faq-list .faq-list_questions-col',
    '.section_leasing-faq .leasing-faq_list',
    '.section_renting-faq .renting-faq_list',
    '.section_comparison-faq .product-faq_list',
    '.section_keyword-faq .keyword-faq_list',
  ].join(','));
  // The UK product detail pages already own their keyboard and ARIA state.
  const catalog = uk && pathname === '/products' && list.matches('.section_products-faq .product-faq_list');
  const product = !uk && list.matches('.section_product-faq2 .product-faq_list');
  if (!shared && !catalog && !product) return false;
  if (list.hasAttribute('data-pb-faq-ready')) return true;
  if (list.querySelector('[data-accordion="instance"],details,[data-cms-faq-control]')) return false;
  // Validate the entire list before changing a single item.
  const splits = [];
  for (const item of list.querySelectorAll('[data-accordion="accordion-item"]')) {
    const triggers = [...item.querySelectorAll('[data-accordion="trigger"]')];
    if (!triggers.length || triggers.length !== item.querySelectorAll('[data-accordion="expand-wrap"]').length) return false;
    for (const trigger of triggers) {
      const panel = (triggers.length === 1 ? item : trigger).querySelector('[data-accordion="expand-wrap"]');
      const h = trigger.querySelector('h3');
      if (!trigger.matches('div,a[href="#"]') || !panel || !h || panel.contains(h) ||
          h.querySelector('a,button') || (!catalog && trigger.matches('[role="button"],[aria-controls]'))) return false;
    }
    // COM Leasing and FAQ each group two complete questions in one item.
    if (triggers.length > 1) {
      if (!list.matches('.leasing-faq_list,.faq-list_questions-col') || triggers.length !== item.children.length ||
          triggers.some(t => t.parentElement !== item)) return false;
      splits.push([item, triggers.slice(1)]);
    }
  }
  for (const [item, extra] of splits) {
    let previous = item;
    for (const trigger of extra) {
      const next = document.createElement('div');
      next.className = item.className;
      next.dataset.accordion = 'accordion-item';
      next.append(trigger);
      previous.after(next);
      previous = next;
    }
  }
  return true;
}

let serial = 0;
function uniqueId(node) {
  if (node.id && document.querySelectorAll('#' + CSS.escape(node.id)).length === 1) return node.id;
  do { node.id = 'pb-static-faq-' + (++serial); } while (document.querySelectorAll('#' + node.id).length > 1);
  return node.id;
}

export function prepareQuestion(trigger, panel) {
  const heading = trigger?.querySelector('h3');
  if (!heading || !panel || panel.contains(heading) || heading.querySelector('button,a')) return;
  // A legacy link can wrap both the title and the answer. Preserve the layout
  // and attributes without nesting interactive elements or linking to "#".
  if (trigger.matches('a')) {
    if (trigger.getAttribute('href') !== '#') return;
    const wrapper = document.createElement('div');
    for (const {name, value} of trigger.attributes) {
      if (!['href','role','aria-controls','aria-expanded','tabindex','id'].includes(name)) wrapper.setAttribute(name,value);
    }
    const id = trigger.id;
    wrapper.append(...trigger.childNodes);
    trigger.replaceWith(wrapper);
    trigger = wrapper;
    if (id) heading.dataset.pbQuestionId = id;
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('data-pb-faq-button','');
  if (heading.dataset.pbQuestionId) button.id = heading.dataset.pbQuestionId;
  button.append(...heading.childNodes);
  heading.append(button);
  button.setAttribute('aria-controls',uniqueId(panel));
  panel.setAttribute('aria-labelledby',uniqueId(button));
  if (!document.getElementById('pb-static-faq-style')) {
    const style = document.createElement('style');
    style.id = 'pb-static-faq-style';
    style.textContent = 'h3 > button[data-pb-faq-button]{all:unset;display:block;width:100%;cursor:pointer;color:inherit;font:inherit;text-align:inherit}h3 > button[data-pb-faq-button]:focus-visible{outline:2px solid currentColor;outline-offset:3px}';
    document.head.append(style);
  }
  // Native keyboard activation bubbles through the same click path as the plus.
  button.addEventListener('keydown', e => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
  });
  const sync = open => {
    if (!open && panel.contains(document.activeElement)) button.focus({preventScroll:true});
    button.setAttribute('aria-expanded',String(open));
    panel.inert = !open;
    panel.setAttribute('aria-hidden',String(!open));
  };
  sync(false);
  return {trigger,sync};
}
