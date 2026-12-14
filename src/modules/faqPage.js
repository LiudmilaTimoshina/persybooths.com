// Match both the route and its FAQ section. Article and CMS templates own their schema.
export function syncFaqPage() {
  const uk = ['persybooths-uk.webflow.io','www.persybooths.co.uk','persybooths.co.uk'].includes(location.hostname);
  if (!uk && !['persybooths-com-a171e119102a6875fb6aff4.webflow.io','www.persybooths.com','persybooths.com'].includes(location.hostname)) return;
  const path = location.pathname.replace(/\/$/, '').replace(uk ? /^\// : /^\/(?:(?:de|fr|nl)\/)?/, '');
  const product = /^products\/persy-(one|two|work|four)$/.test(path);
  let scope;
  if (product) scope = '.section_product-faq2';
  else if (uk && path === 'products') scope = '.section_products-faq';
  else if (path === 'faq') scope = '.section_faq-list';
  else if (path === 'knowledge-base') scope = '.section_knowledge-faq';
  else if (path === 'leasing-about') scope = '.section_leasing-faq';
  else if (path === 'renting') scope = '.section_renting-faq';
  else if (/^best-(framery|room)-alternative$/.test(path)) scope = '.section_comparison-faq';
  else if (/^competitors\/[\w-]+$/.test(path)) scope = '.section_mutelabs-faq,.section_meavo-faq,.section_bureau-faq,.section_uk-faq';
  else if (/^(locations|cities)\/[\w-]+$/.test(path)) scope = '.section_uk-faq';
  else if (/^(organization\/[\w-]+|(study|library|classroom)-pods)$/.test(path)) scope = '.section_roles-faq';
  else if (/^tools\/(office-noise|booth-roi|office-pod-size)-calculator$/.test(path)) scope = '.section_office-noise-faq,.section_calc-faq';
  else return;
  const sections = document.querySelectorAll(scope);
  if (sections.length !== 1 || document.getElementById('faq-schema-jsonld')) return;
  const triggers = sections[0].querySelectorAll('[data-accordion="trigger"],details > summary');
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
    if (trigger.closest('.hide,.w-condition-invisible,[hidden],.hide-all')) continue;
    // Read native disclosures and legacy accordions without taking over their controls.
    const heading = trigger.querySelector('h3');
    const item = trigger.closest('[data-accordion="accordion-item"],details');
    if (!item || !heading) return;
    const button = heading.querySelector('[data-pb-faq-button]');
    const panel = trigger.matches('summary') ? trigger.nextElementSibling :
      button ? document.getElementById(button.getAttribute('aria-controls')) :
      trigger.querySelector('[data-accordion="expand-wrap"]') || item.querySelector('[data-accordion="expand-wrap"]');
    if (!panel || !item.contains(panel) || panel.contains(heading)) return;
    const name = read(heading), text = read(panel);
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
