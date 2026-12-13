// Static FAQ pilot only. CMS articles own their separate JSON-LD lifecycle.
export function syncFaqPage() {
  const uk = location.hostname === 'persybooths-uk.webflow.io';
  if (!uk && location.hostname !== 'persybooths-com-a171e119102a6875fb6aff4.webflow.io') return;
  const route = /^\/(?:(de|fr|nl)\/)?(faq|knowledge-base|products\/persy-(?:one|two|work|four))\/?$/.exec(location.pathname);
  if (!route) return;
  const product = route[2].startsWith('products/');
  if (uk && (route[1] || product)) return;
  const scope = product ? '.section_product-faq2' :
    route[2] === 'faq' ? '.section_faq-list' : '.section_knowledge-faq';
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
  // Keep localized graphs and their IDs. English product pages embed a legacy FAQ.
  let target;
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    if (!script.textContent.includes('FAQPage')) continue;
    let data;
    try { data = JSON.parse(script.textContent); } catch { return; }
    const nested = product && data?.['@type'] === 'Product' && data.faqPage?.['@type'] === 'FAQPage';
    const entities = nested ? [data.faqPage] : [data?.['@graph'] || data].flat();
    for (const entity of entities) {
      if (entity?.['@type'] !== 'FAQPage') continue;
      if (target) return;
      target = {script, data, entity, nested};
    }
    if (!target) return;
  }
  const encode = data => JSON.stringify(data).replace(/</g,'\\u003c');
  if (target?.nested) {
    // Promote FAQPage to its own JSON-LD script without changing Product or offers.
    const {faqPage, ...details} = target.data;
    const standalone = {'@context':details['@context'], ...faqPage};
    target.script.textContent = encode(details);
    target = {data:standalone, entity:standalone};
  }
  const script = target?.script || document.createElement('script');
  const entity = target?.entity || {'@context':'https://schema.org','@type':'FAQPage'};
  entity.mainEntity = mainEntity;
  script.type = 'application/ld+json';
  script.textContent = encode(target?.data || entity);
  script.id ||= 'pb-static-faq-jsonld';
  if (!target?.script) document.head.append(script);
}
