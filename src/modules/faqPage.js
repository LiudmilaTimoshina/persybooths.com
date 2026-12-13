// Static FAQ pilot only. CMS articles own their separate JSON-LD lifecycle.
export function syncFaqPage() {
  const uk = location.hostname === 'persybooths-uk.webflow.io';
  if (!uk && location.hostname !== 'persybooths-com-a171e119102a6875fb6aff4.webflow.io') return;
  const route = /^\/(?:(de|fr|nl)\/)?(faq|knowledge-base)\/?$/.exec(location.pathname);
  if (!route || (uk && route[1])) return;
  const scope = route[2] === 'faq' ? '.section_faq-list' : '.section_knowledge-faq';
  const triggers = document.querySelectorAll(scope + ' [data-accordion="trigger"]');
  if (!triggers.length) return;

  // Read detached copies so collapsed answers still count and the live DOM stays intact.
  function read(node) {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('script,style,[hidden],.w-condition-invisible').forEach(n => n.remove());
    copy.querySelectorAll('p,br,li,div,h3,h4').forEach(n => n.after(' '));
    return copy.textContent.replace(/[\u200b\ufeff\u00ad]/g,'').replace(/\s+/g,' ').trim();
  }
  const mainEntity = [];
  for (const trigger of triggers) {
    const button = trigger.querySelector('h3 [data-pb-faq-button]');
    const panel = button && document.getElementById(button.getAttribute('aria-controls'));
    if (!panel || !trigger.closest('[data-accordion="accordion-item"]')?.contains(panel)) return;
    if (trigger.closest('.hide,.w-condition-invisible,[hidden]')) continue;
    const name = read(button), text = read(panel);
    if (!name || !text) return;
    mainEntity.push({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}});
  }
  if (!mainEntity.length) return;
  // Preserve the UK graph, IDs and all unrelated scripts. Abort on ambiguous ownership.
  let target;
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    if (!script.textContent.includes('FAQPage')) continue;
    let data;
    try { data = JSON.parse(script.textContent); } catch { return; }
    for (const entity of [data?.['@graph'] || data].flat()) {
      if (entity?.['@type'] !== 'FAQPage') continue;
      if (target) return;
      target = {script, data, entity};
    }
    if (!target) return;
  }
  const script = target?.script || document.createElement('script');
  const entity = target?.entity || {'@context':'https://schema.org','@type':'FAQPage'};
  entity.mainEntity = mainEntity;
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(target?.data || entity).replace(/</g,'\\u003c');
  script.id ||= 'pb-static-faq-jsonld';
  if (!target) document.head.append(script);
}
