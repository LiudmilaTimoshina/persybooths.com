import { gsap } from "gsap";

const sectionSelector = ".section_article-faq";
const listSelector = '[data-accordion="instance"][data-schema-faq="list"]';
const itemSelector = '[data-accordion="accordion-item"][data-schema-faq="item"]';
const panelSelector = '[data-accordion="expand-wrap"]';
const controlSelector = ".product-faq_accordion_title-wrap";
const hiddenSelector = ".w-condition-invisible";
let initialized = false;
const isArticlePage = () => ["6801d6dc5d6eee6b305b8328", "6a5891347e19c1c1d0f7ea45"].includes(document.documentElement.dataset.wfPage);

export function isArticleFaq(node) {
	return isArticlePage() &&
		Boolean(node.closest(listSelector)?.closest(sectionSelector));
}

export function initArticleFaq() {
	if (initialized || !isArticlePage()) return;
	initialized = true;

	const entries = new Map();
	const activeByList = new Map();
	let nextPanelId = 0;

	function render(entry, open, animate) {
		const { item, control, panel, list } = entry;
		item.classList.toggle("is-open", open);
		control.setAttribute("aria-expanded", String(open));
		if (!open && panel.contains(document.activeElement)) {
			control.focus({ preventScroll: true });
		}
		panel.inert = !open;

		entry.tween?.kill();
		entry.tween = null;
		const height = open ? "auto" : 0;
		if (!animate) {
			gsap.set(panel, { height });
			return;
		}
		const duration = parseInt(list.getAttribute("data-accordion-duration"), 10) || 400;
		entry.tween = gsap.to(panel, {
			height,
			duration: duration / 1000,
			ease: "power3.inOut",
			onComplete() {
				gsap.set(panel, { height });
				entry.tween = null;
			},
		});
	}

	function toggle(entry, animate = true) {
		const active = activeByList.get(entry.list);
		if (active) {
			render(active, false, animate);
			activeByList.delete(entry.list);
		}
		if (active === entry) return;

		render(entry, true, animate);
		activeByList.set(entry.list, entry);
		const items = [...entry.list.querySelectorAll(itemSelector)];
		entry.list.dispatchEvent(new CustomEvent("accordionChange", {
			detail: {
				activeIndex: items.indexOf(entry.item),
				animationDuration: parseInt(entry.list.getAttribute("data-accordion-duration"), 10) || 400,
			},
		}));
	}

	function connect(item, list, trigger, control, panel) {
		if (!panel.id || document.querySelectorAll("#" + CSS.escape(panel.id)).length !== 1) {
			let id;
			do {
				id = "cms-faq-answer-" + (++nextPanelId);
			} while (document.getElementById(id));
			panel.id = id;
		}
		control.setAttribute("data-cms-faq-control", "");
		control.setAttribute("role", "button");
		control.tabIndex = 0;
		control.setAttribute("aria-controls", panel.id);

		const listeners = new AbortController();
		const entry = { item, list, trigger, control, panel, listeners, tween: null };
		entries.set(item, entry);
		render(entry, false, false);

		trigger.addEventListener("click", event => {
			if (panel.contains(event.target) || event.defaultPrevented) return;
			event.preventDefault();
			toggle(entry);
		}, { signal: listeners.signal });
		control.addEventListener("keydown", event => {
			if (event.defaultPrevented || (event.key !== "Enter" && event.key !== " ")) return;
			// The template's delegated fallback respects defaultPrevented.
			event.preventDefault();
			if (!event.repeat) toggle(entry);
		}, { signal: listeners.signal });

		if (item.getAttribute("data-accordion-open")) toggle(entry, false);
	}

	function disconnect(entry) {
		entry.listeners.abort();
		entry.tween?.kill();
		if (activeByList.get(entry.list) === entry) activeByList.delete(entry.list);
		entries.delete(entry.item);
	}

	function reconcile() {
		const current = new Map();
		const selector = sectionSelector + " " + listSelector + " " + itemSelector;
		for (const item of document.querySelectorAll(selector)) {
			if (item.closest(hiddenSelector)) continue;
			const list = item.closest(listSelector);
			const trigger = item.querySelector(':scope > [data-accordion="trigger"]');
			const control = trigger?.querySelector(controlSelector);
			const panel = trigger?.querySelector(panelSelector);
			if (control && panel) current.set(item, { list, trigger, control, panel });
		}
		for (const [item, entry] of entries) {
			const nodes = current.get(item);
			if (nodes?.list !== entry.list || nodes.trigger !== entry.trigger ||
				nodes.control !== entry.control || nodes.panel !== entry.panel) {
				disconnect(entry);
			}
		}
		for (const [item, { list, trigger, control, panel }] of current) {
			if (!entries.has(item)) connect(item, list, trigger, control, panel);
		}
	}

	function affectsFaq({ type, target, addedNodes, removedNodes, oldValue }) {
		if (type === "attributes") {
			const wasHidden = oldValue?.split(/\s+/).includes("w-condition-invisible") ?? false;
			return wasHidden !== target.matches(hiddenSelector) &&
				Boolean(target.closest(sectionSelector) || target.querySelector(sectionSelector));
		}
		return Boolean(target.closest?.(sectionSelector)) ||
			[...addedNodes, ...removedNodes].some(node =>
				node.nodeType === 1 && (node.matches(sectionSelector) || node.querySelector(sectionSelector))
			);
	}

	new MutationObserver(records => {
		if (records.some(affectsFaq)) reconcile();
	}).observe(document.body, {
		subtree: true,
		childList: true,
		attributeFilter: ["class"],
		attributeOldValue: true,
	});
	reconcile();
}
