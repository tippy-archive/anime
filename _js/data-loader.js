const subMap = {"1": "한국어", "2": "일본어", "3": "통합", "4": "제작중", "5": "없음"};
const typeMap = {"1": "TVA", "2": "영화", "3": "OVA", "4": "라이브"};

const MENU_IMAGE_BASE_URL = "https://lh3.googleusercontent.com/pw/AP1Gcz";
const BOOKMARK_STORAGE_KEY = "tippy_bookmarks";

// 북마크 탭에서 해제된 항목을 탭을 떠날 때 실제 삭제하기 위해 임시 보관
const pendingUnbookmarkUrls = new Set();

const getFullImageUrl = (i) => i.startsWith('data:image') ? i : `${MENU_IMAGE_BASE_URL}${i}`;

function getBookmarks() {
    try {
        return JSON.parse(localStorage.getItem(BOOKMARK_STORAGE_KEY)) || [];
    } catch {
        return [];
    }
}

function saveBookmarks(bookmarks) {
    localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(bookmarks));
}

function isBookmarked(url) {
    return getBookmarks().some(item => item.u === url);
}

function isBookmarkTabActive() {
    const activeFilterBtn = document.querySelector('.year-filter-btn.active');
    return activeFilterBtn && activeFilterBtn.getAttribute('data-year') === 'bookmark';
}

function flushPendingUnbookmarks() {
    if (pendingUnbookmarkUrls.size === 0) return;

    const currentBookmarks = getBookmarks();
    const filtered = currentBookmarks.filter(item => !pendingUnbookmarkUrls.has(item.u));
    saveBookmarks(filtered);
    pendingUnbookmarkUrls.clear();
}

function getBookmarkButtonHTML(item) {
    const activeClass = (isBookmarked(item.u) && !pendingUnbookmarkUrls.has(item.u)) ? 'is-bookmarked' : '';
    const titleText = encodeURIComponent(item.t || '');
    return `
        <button type="button"
            class="bookmark-btn ${activeClass}"
            data-u="${item.u}"
            data-i="${item.i || ''}"
            data-t="${titleText}"
            data-c="${item.c || ''}"
            data-d="${item.d || ''}"
            aria-label="북마크"
            title="북마크">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
            </svg>
        </button>
    `;
}

function renderCardHTML(item, extraClass = '') {
    const hasBadge = (item.c && subMap[item.c]) || (item.d && typeMap[item.d]);
    const itemClass = extraClass ? `list-item ${extraClass}` : 'list-item';

    return `
        <a href="${item.u}" class="${itemClass}" data-c="${item.c || ''}" data-d="${item.d || ''}" data-i="${item.i || ''}">
            <ul class="list-select playlist-main">
                <li class="list-img">
                    ${hasBadge ? `
                    <div class="badge-container">
                        ${(item.d && typeMap[item.d]) ? `<div class="badge-type">${typeMap[item.d]}</div>` : ''}
                        ${(item.c && subMap[item.c]) ? `<div class="badge-sub">${subMap[item.c]}</div>` : ''}
                    </div>
                    ` : ''}
                    ${getBookmarkButtonHTML(item)}
                    <img src="${getFullImageUrl(item.i)}" loading="lazy" alt="${item.t}"/>
                </li>
                <li class="list-title"><p>${item.t}</p></li>
            </ul>
        </a>
    `;
}

window.refreshBookmarkStates = function () {
    const bookmarks = getBookmarks();
    const bookmarkedUrls = new Set(bookmarks.map(b => b.u));

    document.querySelectorAll('.bookmark-btn').forEach(btn => {
        const u = btn.getAttribute('data-u');
        if (bookmarkedUrls.has(u) && !pendingUnbookmarkUrls.has(u)) {
            btn.classList.add('is-bookmarked');
        } else {
            btn.classList.remove('is-bookmarked');
        }
    });
};

function renderBookmarkView() {
    const mainContent = document.getElementById('main-content');
    if (!mainContent) return;

    const bookmarks = getBookmarks();
    mainContent.innerHTML = `
        <div class="main-middle">
            <p id="bookmark">북마크</p>
        </div>
        <div class="main-list">
            ${bookmarks.length > 0
                ? bookmarks.map(item => renderCardHTML(item, 'is-visible')).join('')
                : `<p class="no-result">저장된 북마크가 없습니다.</p>`
            }
        </div>
    `;
}

(function () {
    const CLEAN_VERSION = "v1.5"; 
    if (localStorage.getItem('tippy_recent_items_version') !== CLEAN_VERSION) {
        localStorage.removeItem('tippy_recent_items'); 
        localStorage.setItem('tippy_recent_items_version', CLEAN_VERSION);
    }

    const listContainers = document.querySelectorAll('.main-list[data-json]');
    window.globalData = [];
    window.yearlyDataStore = {};

    window.dataLoader = (async function () {
        for (const container of listContainers) {
            const jsonUrl = container.getAttribute('data-json');
            const fileMatch = jsonUrl.match(/\/(\d+)\.json/);
            let yearKey = fileMatch ? fileMatch[1] : '';
            if (yearKey) {
                if (jsonUrl.includes('00.json')) {
                    yearKey = '~2000';
                } else {
                    yearKey = parseInt(yearKey, 10) <= 30 ? `20${yearKey}` : `19${yearKey}`;
                }
            }

            try {
                const response = await fetch(jsonUrl);
                const data = await response.json();
                
                const validData = data.filter(item => !item.i.includes('data:image/svg+xml'));
                
                window.globalData.push(...validData.map(item => ({ ...item, year: yearKey })));
                window.yearlyDataStore[yearKey] = validData;

                container.innerHTML = renderItemsHTML(validData);

                setTimeout(() => initMobileCollapse(container), 0);
            } catch (error) {
                console.error(`${jsonUrl} 로드 실패:`, error);
            }
        }

        initYearFilter();
    })();

    function renderItemsHTML(items) {
        return items.map(item => renderCardHTML(item)).join('');
    }

    function initMobileCollapse(container) {
        const items = Array.from(container.querySelectorAll('.list-item'));
        if (items.length <= 3) return;

        container.classList.add('is-collapsed');
        updateMobileRandomItems(items);

        const header = container.previousElementSibling;
        if (header && header.classList.contains('main-middle')) {
            header.style.cursor = 'pointer';
            
            header.onclick = function (e) {
                if (window.innerWidth > 480) return; 
                e.preventDefault();
                const isCollapsed = container.classList.toggle('is-collapsed');
                if (isCollapsed) {
                    updateMobileRandomItems(items);
                } else {
                    items.forEach(item => item.classList.add('is-visible'));
                }
            };
        }
    }

    function updateMobileRandomItems(items) {
        items.forEach(item => item.classList.remove('is-visible'));
        const shuffled = [...items].sort(() => 0.5 - Math.random());
        shuffled.slice(0, 3).forEach(item => item.classList.add('is-visible'));
    }

    function initYearFilter() {
        const filterButtons = document.querySelectorAll('.year-filter-btn');
        const mainContent = document.getElementById('main-content');
        if (!mainContent) return;

        const isMobile = window.innerWidth <= 480;

        if (performance && performance.getEntriesByType("navigation")[0]?.type === "reload") {
            history.replaceState(null, null, window.location.pathname);
        }

        const initialHash = window.location.hash.replace('#', '');

        if (initialHash === 'bookmark') {
            filterButtons.forEach(btn => {
                if (btn.getAttribute('data-year') === 'bookmark') {
                    btn.classList.add('active');
                    scrollToCenter(btn);
                } else {
                    btn.classList.remove('active');
                }
            });
            renderBookmarkView();
        } else if (initialHash && (window.yearlyDataStore[initialHash] || initialHash === '2000')) {
            const targetKey = initialHash === '2000' ? '~2000' : initialHash;
            filterButtons.forEach(btn => {
                if (btn.getAttribute('data-year') === initialHash) {
                    btn.classList.add('active');
                    scrollToCenter(btn);
                } else {
                    btn.classList.remove('active');
                }
            });
            applyFilter(targetKey);
        } else if (!isMobile) {
            applyFilter('all');
        } else {
            filterButtons.forEach(btn => {
                if (btn.getAttribute('data-year') === 'all') btn.classList.add('active');
            });
        }

        filterButtons.forEach(btn => {
            btn.addEventListener('click', function (e) {
                if (this.tagName === 'A') {
                    e.preventDefault();
                }

                const selectedYear = this.getAttribute('data-year');

                // 북마크 탭이 아닌 다른 탭으로 넘어갈 때 해제 대기 항목 실제 삭제
                if (selectedYear !== 'bookmark') {
                    flushPendingUnbookmarks();
                }

                filterButtons.forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                
                history.pushState(null, null, `#${selectedYear === 'all' ? '' : selectedYear}`);

                scrollToCenter(this);

                if (selectedYear === 'bookmark') {
                    renderBookmarkView();
                } else if (selectedYear === 'all') {
                    restoreOriginalMobileContent();
                } else {
                    const targetKey = selectedYear === '2000' ? '~2000' : selectedYear;
                    applyFilter(targetKey);
                }
            });
        });

        const sideLinks = document.querySelectorAll('.row-side a[href^="#"]');
        sideLinks.forEach(link => {
            const href = link.getAttribute('href');
            if (href === '#bookmark') {
                link.addEventListener('click', function (e) {
                    e.preventDefault();
                    history.pushState(null, null, href);

                    filterButtons.forEach(btn => {
                        if (btn.getAttribute('data-year') === 'bookmark') {
                            btn.classList.add('active');
                            scrollToCenter(btn);
                        } else {
                            btn.classList.remove('active');
                        }
                    });

                    renderBookmarkView();
                });
            } else if (/^#\d{4}$/.test(href) || href === '#2000') {
                link.addEventListener('click', function (e) {
                    e.preventDefault();
                    flushPendingUnbookmarks();

                    const targetYear = href.replace('#', '');
                    const targetKey = targetYear === '2000' ? '~2000' : targetYear;
                    
                    history.pushState(null, null, href);

                    filterButtons.forEach(btn => {
                        if (btn.getAttribute('data-year') === targetYear) {
                            btn.classList.add('active');
                            scrollToCenter(btn);
                        } else {
                            btn.classList.remove('active');
                        }
                    });

                    applyFilter(targetKey);
                });
            }
        });

        const scrollContainer = document.getElementById('yearFilterScroll');
        if (scrollContainer) {
            scrollContainer.addEventListener('wheel', function (e) {
                if (e.deltaY !== 0) {
                    e.preventDefault();
                    scrollContainer.scrollLeft += e.deltaY;
                }
            }, { passive: false });
        }
    }

    function scrollToCenter(btn) {
        const container = document.getElementById('yearFilterScroll');
        if (!container || !btn) return;

        const containerRect = container.getBoundingClientRect();
        const btnRect = btn.getBoundingClientRect();
        const currentScroll = container.scrollLeft;

        const btnLeftRelative = btnRect.left - containerRect.left + currentScroll;
        const containerWidth = container.clientWidth;
        const btnWidth = btn.offsetWidth;
        
        let scrollTarget = btnLeftRelative - (containerWidth / 2) + (btnWidth / 2);
        
        container.scrollTo({
            left: scrollTarget,
            behavior: 'smooth'
        });
    }

    async function restoreOriginalMobileContent() {
        const mainContent = document.getElementById('main-content');
        if (!mainContent) return;

        let htmlContent = `
            <div id="recent-container" style="display: none;">
                <div class="main-middle"><p>최근 시청한 항목</p></div>
                <div id="recent-list" class="main-list"></div>
            </div>
        `;

        const sortedYearKeys = Object.keys(window.yearlyDataStore).sort((a, b) => {
            if (a === '~2000') return 1;
            if (b === '~2000') return -1;
            return parseInt(b) - parseInt(a);
        });

        for (const yearKey of sortedYearKeys) {
            const validData = window.yearlyDataStore[yearKey];
            
            let filePrefix = '';
            if (yearKey === '~2000') {
                filePrefix = '00';
            } else {
                filePrefix = yearKey.startsWith('20') ? yearKey.slice(2) : yearKey;
            }
            
            const displayLabel = yearKey === '~2000' ? '~2000년' : yearKey + '년';
            const displayId = yearKey === '~2000' ? '2000' : yearKey;

            htmlContent += `
                <div class="main-middle">
                    <p id="${displayId}">${displayLabel}</p>
                </div>
                <div class="main-list" data-json="_data/${filePrefix}.json">
                    ${renderItemsHTML(validData)}
                </div>
            `;
        }

        mainContent.innerHTML = htmlContent;
        loadRecentItems();

        const listContainers = mainContent.querySelectorAll('.main-list[data-json]');
        listContainers.forEach(container => {
            initMobileCollapse(container);
        });
    }

    function applyFilter(year) {
        const mainContent = document.getElementById('main-content');
        if (!mainContent) return;

        if (year === 'all') {
            restoreOriginalMobileContent();
        } else {
            const yearData = window.yearlyDataStore[year] || [];
            const displayLabel = year === '~2000' ? '~2000년' : year + '년';
            mainContent.innerHTML = `
                <div class="main-middle">
                    <p>${displayLabel}</p>
                </div>
                <div class="main-list">
                    ${renderItemsHTML(yearData)}
                </div>
            `;
        }
    }
})();

function loadRecentItems() {
    const recentList = document.getElementById('recent-list');
    const recentContainer = document.getElementById('recent-container');
    if (!recentList || !recentContainer) return;

    const recent = JSON.parse(localStorage.getItem('tippy_recent_items')) || [];

    if (recent.length === 0) {
        recentContainer.style.display = 'none';
        return;
    }

    recentContainer.style.display = 'block';

    recentList.innerHTML = recent.map(item => renderCardHTML(item, 'is-visible')).join('');
}

document.addEventListener('click', function (e) {
    const bookmarkBtn = e.target.closest('.bookmark-btn');
    if (bookmarkBtn) {
        e.preventDefault();
        e.stopPropagation();

        const parentLink = bookmarkBtn.closest('a.list-item');
        const itemData = {
            u: bookmarkBtn.getAttribute('data-u') || (parentLink ? parentLink.getAttribute('href') : ''),
            i: bookmarkBtn.getAttribute('data-i') || (parentLink ? parentLink.getAttribute('data-i') : ''),
            t: decodeURIComponent(bookmarkBtn.getAttribute('data-t') || '') || (parentLink ? parentLink.querySelector('.list-title p').innerHTML : ''),
            c: bookmarkBtn.getAttribute('data-c') || (parentLink ? parentLink.getAttribute('data-c') : ''),
            d: bookmarkBtn.getAttribute('data-d') || (parentLink ? parentLink.getAttribute('data-d') : '')
        };

        if (!itemData.u) return;

        if (isBookmarkTabActive()) {
            // 북마크 탭에서는 바로 삭제하지 않고 해제 대기 상태만 토글
            if (pendingUnbookmarkUrls.has(itemData.u)) {
                pendingUnbookmarkUrls.delete(itemData.u);
            } else {
                pendingUnbookmarkUrls.add(itemData.u);
            }
            window.refreshBookmarkStates();
            return;
        }

        let bookmarks = getBookmarks();
        const existsIndex = bookmarks.findIndex(b => b.u === itemData.u);
        if (existsIndex > -1) {
            bookmarks.splice(existsIndex, 1);
            pendingUnbookmarkUrls.delete(itemData.u);
        } else {
            bookmarks.unshift(itemData);
            pendingUnbookmarkUrls.delete(itemData.u);
        }
        saveBookmarks(bookmarks);
        window.refreshBookmarkStates();
        return;
    }

    const link = e.target.closest('a.list-item');
    if (link) {
        const itemData = {
            u: link.getAttribute('href'),
            i: link.getAttribute('data-i'),
            t: link.querySelector('.list-title p').innerHTML,
            c: link.getAttribute('data-c'),
            d: link.getAttribute('data-d')
        };
        let recent = JSON.parse(localStorage.getItem('tippy_recent_items')) || [];
        recent = recent.filter(item => item.u !== itemData.u);
        recent.unshift(itemData);
        if (recent.length > 3) recent.pop();
        localStorage.setItem('tippy_recent_items', JSON.stringify(recent));

        loadRecentItems();
    }
});

window.addEventListener('DOMContentLoaded', loadRecentItems);