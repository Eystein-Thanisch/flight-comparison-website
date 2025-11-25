(function(){
	const state = {
		config: null,
		filters: {
			from: '',
			to: '',
			date: '',
			airline: '',
			maxPrice: ''
		},
		currentSlideIndex: 0,
		page: 1,
		pageSize: 5
	};

	const els = {
		from: null,
		to: null,
		date: null,
		airline: null,
		maxPrice: null,
		applyBtn: null,
		resetBtn: null,
		resultsList: null,
		resultsCount: null,
		carouselTrack: null,
		carouselDots: null,
		prevBtn: null,
		nextBtn: null
	};

	/** Convenience wrapper for document.querySelector to fetch a single element. */
	function $(selector){ return document.querySelector(selector); }

	/** Binds DOM elements, loads config, renders initial UI (year, ads, carousel, filters), wires events, and renders results. */
	async function init()
	{
		bindEls();
		await loadConfig();
		renderYear();
		renderAds();
		renderCarousel();
		populateFilters();
		wireEvents();
		renderResults();
	}

	/** Caches frequently used DOM elements into the els map. */
	function bindEls(){
		els.from = $('#filter-from');
		els.to = $('#filter-to');
		els.date = $('#filter-date');
		els.airline = $('#filter-airline');
		els.maxPrice = $('#filter-max-price');
		els.applyBtn = $('#btn-apply');
		els.resetBtn = $('#btn-reset');
		els.resultsList = $('#results-list');
		els.resultsCount = $('#results-count');
		els.carouselTrack = $('#carousel-track');
		els.carouselDots = $('#carousel-dots');
		els.prevBtn = document.querySelector('.carousel-btn.prev');
		els.nextBtn = document.querySelector('.carousel-btn.next');
	}

	/** Reads ?mode=N, fetches ./experiments/experiment_N.json, and stores it in state.config. */
	async function loadConfig() {
        const p = new URLSearchParams(location.search);
        const idx = Number(p.get('mode') || 1);
        const path = `./experiments/experiment_${idx}.json`;
        const res = await fetch(path, { cache: 'no-store' });
        if (!res.ok) throw new Error(`Missing ${path}`);
        state.config = await res.json();
    }

	/** Inserts the current year into the element with id year. */
	function renderYear(){
		const yearEl = document.getElementById('year');
		if(yearEl) yearEl.textContent = new Date().getFullYear();
	}

	/** Builds a Date from a flight’s date and departure time for sorting. */
	function departureDateTime(f){
		const t = (f.departure || '00:00').padStart(5, '0');
		return new Date(`${f.date}T${t}:00`);
	}	

	/** Parses a duration like "5h 30m" into total minutes (∞ if missing). */
	function durationToMin(str){
		if (!str) return Number.POSITIVE_INFINITY;
		const m = String(str).match(/(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?/i);
		const h = m && m[1] ? parseInt(m[1], 10) : 0;
		const min = m && m[2] ? parseInt(m[2], 10) : 0;
		return h * 60 + min;
	}

	/** Returns the ads array from state.config (or an empty array). */
	function getAds(){ return Array.isArray(state.config?.ads) ? state.config.ads : []; }

	/** Fills .ad-slot elements with image/HTML ads defined in config, setting appropriate attributes. */
	function renderAds(){
		const ads = getAds();
		const adSlots = document.querySelectorAll('.ad-slot');
		adSlots.forEach(slot => {
			const slotKey = slot.getAttribute('data-slot-key');
			const ad = ads.find(a => a.slotKey === slotKey);
			if(!ad) { slot.innerHTML = ''; return; }
			const wrapper = document.createElement('div');
			wrapper.className = 'ad';
			if(ad.type === 'image'){
				const link = document.createElement('a');
				link.href = ad.href || '#';
				link.target = '_blank';
				link.rel = 'nofollow sponsored noopener';
				slot.setAttribute('aria-label', 'Advertisement');
				const img = document.createElement('img');
				img.setAttribute('loading', 'lazy');
				img.setAttribute('decoding', 'async');
				img.src = ad.src;
				img.alt = ad.alt || 'Advertisement';
				link.appendChild(img);
				wrapper.appendChild(link);
			}
			else if(ad.type === 'html'){
				wrapper.classList.add('html');
				const link = document.createElement('a');
				link.href = ad.href || '#';
				link.target = '_blank';
				link.innerHTML = ad.html || '';
				wrapper.appendChild(link);
			}
			slot.replaceChildren(wrapper);
		});
	}

	/** Renders promoted flights into the carousel track and creates navigation dots. */
	function renderCarousel(){
		const promoted = state.config.promotedFlights || [];
		els.carouselTrack.innerHTML = '';
		els.carouselDots.innerHTML = '';

		promoted.forEach((p, idx) => {
			const card = document.createElement('article');
			card.className = 'carousel-card';
			card.setAttribute('data-sponsored', 'true');
			card.innerHTML = `
			<div>
				<div class="route"><strong>${p.from.city}</strong> (${p.from.code}) → <strong>${p.to.city}</strong> (${p.to.code})</div>
				<div class="meta">${p.airline} • ${p.duration} • ${p.stops === 0 ? 'Nonstop' : p.stops + ' stops'}</div>
				<div class="price">${formatPrice(p.price)}</div>
				<div class="actions">
				<a class="buy-btn select-link"
					href="https://example.com"
					target="_blank"
					rel="nofollow sponsored noopener"
					aria-label="Select promoted flight from ${p.from.city} to ${p.to.city}">
					Select
				</a>
				</div>
			</div>
			<figure>
				<img src="${p.image}" alt="${p.from.city} to ${p.to.city}" />
			</figure>
			`;

			els.carouselTrack.appendChild(card);

			const dot = document.createElement('button');
			dot.setAttribute('aria-label', `Go to slide ${idx+1}`);
			dot.addEventListener('click', () => goToSlide(idx));
			els.carouselDots.appendChild(dot);
		});

		updateCarouselUI();
	}

	/** Moves the carousel to a given slide index (with wraparound) and updates UI. */
	function goToSlide(index){
		const total = (state.config.promotedFlights || []).length;
		if(total === 0) return;
		state.currentSlideIndex = (index + total) % total;
		const offset = state.currentSlideIndex * els.carouselTrack.clientWidth;
		els.carouselTrack.scrollTo({ left: offset, behavior: 'smooth' });
		updateCarouselUI();
	}

	/** Sets the active state on carousel dots to match the current slide. */
	function updateCarouselUI(){
		const dots = Array.from(els.carouselDots.children);
		dots.forEach((d, i) => d.classList.toggle('active', i === state.currentSlideIndex));
	}

	/** Populates From/To/Airline filter controls from available flights. */
	function populateFilters(){
		const airports = uniqueAirports();
		setOptions(els.from, ['Any', ...airports.map(a => `${a.city} (${a.code})`)]);
		setOptions(els.to, ['Any', ...airports.map(a => `${a.city} (${a.code})`)]);
		const airlines = uniqueAirlines();
		setOptions(els.airline, ['Any', ...airlines]);
	}

	/** Rebuilds a <select> with provided option labels (first is the blank/“Any” choice). */
	function setOptions(selectEl, options){
		selectEl.innerHTML = '';
		options.forEach((label, idx) => {
			const opt = document.createElement('option');
			opt.value = idx === 0 ? '' : label;
			opt.textContent = label;
			selectEl.appendChild(opt);
		});
	}

	/** Returns a sorted list of unique airport objects (by city) from all flights. */
	function uniqueAirports(){
		const map = new Map();
		(state.config.flights || []).forEach(f => {
			map.set(f.from.code, f.from);
			map.set(f.to.code, f.to);
		});
		return Array.from(map.values()).sort((a,b) => a.city.localeCompare(b.city));
	}

	/** Returns a sorted list of unique airline names from all flights. */
	function uniqueAirlines(){
		const set = new Set((state.config.flights || []).map(f => f.airline));
		return Array.from(set).sort();
	}

	/** Attaches handlers for applying/resetting filters, carousel nav, resize, and a global click capture. */
	function wireEvents(){
		els.applyBtn.addEventListener('click', () => {
			state.filters.from = els.from.value;
			state.filters.to = els.to.value;
			state.filters.date = els.date.value;
			state.filters.airline = els.airline.value;
			state.filters.maxPrice = els.maxPrice.value;
			state.page = 1;
			renderResults();
		});
		els.resetBtn.addEventListener('click', () => {
			Object.keys(state.filters).forEach(k => state.filters[k] = '');
			els.from.selectedIndex = 0;
			els.to.selectedIndex = 0;
			els.date.value = '';
			els.airline.selectedIndex = 0;
			els.maxPrice.value = '';
			state.page = 1;  
			renderResults();
		});
		els.prevBtn.addEventListener('click', () => goToSlide(state.currentSlideIndex - 1));
		els.nextBtn.addEventListener('click', () => goToSlide(state.currentSlideIndex + 1));
		window.addEventListener('resize', () => goToSlide(state.currentSlideIndex));

    document.addEventListener('click', (e) => {
        const a = e.target && e.target.closest ? e.target.closest('a') : null;
        if(!a) return;
        const href = a.getAttribute('href') || '';
    }, { capture: true });
	}

	/** Predicate that checks whether a flight matches the current filter state. */
	function matchesFilters(f){
		const { from, to, date, airline, maxPrice } = state.filters;
		let ok = true;
		if(from) ok = ok && `${f.from.city} (${f.from.code})` === from;
		if(to) ok = ok && `${f.to.city} (${f.to.code})` === to;
		if(date) ok = ok && f.date === date;
		if(airline) ok = ok && f.airline === airline;
		if(maxPrice) ok = ok && f.price <= Number(maxPrice);
		return ok;
	}

	/** Filters, sorts, and pages flights; renders the results list and pagination. */
	function renderResults(){
		const flightsFiltered = (state.config.flights || []).filter(matchesFilters);

		const flightsSorted = flightsFiltered.slice().sort((a, b) => {
			const dt = departureDateTime(a) - departureDateTime(b);
			if (dt !== 0) return dt;
			const dp = (a.price ?? Infinity) - (b.price ?? Infinity);
			if (dp !== 0) return dp;
			return durationToMin(a.duration) - durationToMin(b.duration);
		});

		const sponsored = flightsSorted.filter(f => f.promoted === true);
		const organic   = flightsSorted.filter(f => !f.promoted);
		const ordered   = [...sponsored, ...organic];

		const total = ordered.length;
		const pageSize = Number.parseInt(state.pageSize, 10) || 5;
		let page = Number.parseInt(state.page, 10) || 1;

		const totalPages = Math.max(1, Math.ceil(total / pageSize));
		page = Math.min(totalPages, Math.max(1, page));
		state.page = page;

		const start = (page - 1) * pageSize;
		const end = Math.min(start + pageSize, total);
		const pageFlights = ordered.slice(start, end);

		if (total === 0) {
			els.resultsCount.textContent = '0 results';
			els.resultsList.innerHTML = '';
			renderPagination(1, 1, 0, 0, 0);
			return;
		}
		els.resultsCount.textContent = `${total} results — page ${page} of ${totalPages}`;

		els.resultsList.innerHTML = '';
		pageFlights.forEach(f => {
			const li = document.createElement('li');
			li.className = 'result-item';

			if (f.promoted) li.setAttribute('data-sponsored', 'true');

			li.innerHTML = `
				<div class="col-route">
					<div class="route"><strong>${f.from.city}</strong> (${f.from.code}) → <strong>${f.to.city}</strong> (${f.to.code})</div>
					<div class="muted">${formatDate(f.date)} • ${f.airline} • ${f.duration} • ${f.stops === 0 ? 'Nonstop' : f.stops + ' stops'}</div>
				</div>

				<div class="col-times">
					<span class="chip">Dep ${f.departure}</span>
					<span class="chip">Arr ${f.arrival}</span>
				</div>

				<div class="col-price">${formatPrice(f.price)}</div>

				<div class="col-cta">
					<a class="buy-btn"
					href="${(f.deepLink || '#')}"
					target="_blank"
					rel="${f.promoted ? 'nofollow sponsored noopener' : 'nofollow noopener'}">
					Select
					</a>
				</div>
			`;

			els.resultsList.appendChild(li);
		});

		renderPagination(page, totalPages, total, start + 1, end);
	}

	/** Renders Prev/Next controls and “showing X–Y of Z” info; wires page navigation. */
	function renderPagination(page, totalPages, total, fromIdx, toIdx){
		const old = document.querySelector('.pagination');
		if (old && old.parentElement) old.parentElement.removeChild(old);
		if (total === 0) return;

		const safeFrom = Number.isFinite(fromIdx) ? fromIdx : 0;
		const safeTo   = Number.isFinite(toIdx)   ? toIdx   : 0;

		const nav = document.createElement('div');
		nav.className = 'pagination';
		nav.innerHTML = `
			<button class="page-btn prev"${page <= 1 ? ' disabled' : ''} aria-label="Previous page">‹ Prev</button>
			<div class="muted page-info">Showing ${safeFrom}–${safeTo} of ${total}</div>
			<button class="page-btn next"${page >= totalPages ? ' disabled' : ''} aria-label="Next page">Next ›</button>
		`;
		(document.querySelector('.results') || els.resultsList.parentElement).appendChild(nav);

		nav.querySelector('.prev')?.addEventListener('click', () => { if (state.page > 1) { state.page--; renderResults(); }});
		nav.querySelector('.next')?.addEventListener('click', () => { if (state.page < totalPages) { state.page++; renderResults(); }});
	}

	/** Formats a number as USD currency with no decimals. */
	function formatPrice(n){
		return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
	}

	/** Formats an ISO YYYY-MM-DD string as a localized date (e.g., “Jan 1, 2026”). */
	function formatDate(s){
		if(!s) return '';
		const d = new Date(s + 'T00:00:00');
		return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
	}

	document.addEventListener('DOMContentLoaded', init);
})(); 