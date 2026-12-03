document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('searchInput');
    const clearBtn = document.getElementById('clearBtn');
    const autocompleteList = document.getElementById('autocomplete-list');
    const mainContent = document.getElementById('main-content');
    const searchResults = document.getElementById('search-results');
    const subMap = {"1": "한국어", "2": "일본어", "3": "통합", "4": "제작중", "5": "없음"};
    const typeMap = {"1": "TVA", "2": "영화", "3": "OVA", "4": "라이브"};

    let debounceTimer;
    const AUTOCOMPLETE_LIMIT = 5;

    searchInput.addEventListener('input', (e) => {
        const keyword = e.target.value.trim().toLowerCase();

        clearBtn.style.display = keyword.length > 0 ? 'flex' : 'none';

        if (keyword === "") {
            clearTimeout(debounceTimer);
            resetSearch();
            return;
        }

        showAutocomplete(keyword);

        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            executeSearch(keyword);
        }, 200);
    });

    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();

            const keyword = searchInput.value.trim();

            clearTimeout(debounceTimer);

            autocompleteList.innerHTML = '';
            autocompleteList.style.display = 'none';

            executeSearch(keyword);

            searchInput.blur();
        }
    });

    clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearBtn.style.display = 'none';
        resetSearch();
        searchInput.focus();
    });

    function executeSearch(keyword) {
        if (!keyword) return;

        mainContent.style.display = 'none';
        searchResults.style.display = 'block';

        const k = keyword.toLowerCase();

        const filtered = window.globalData.filter(item => {
            let gString = "";
            if (Array.isArray(item.g)) {
                gString = item.g.filter(tag => tag !== "null").join(' ');
            } else if (item.g && item.g !== "null") {
                gString = item.g;
            }

            const finalG = gString.toLowerCase();

            return (
                (item.s && item.s.toLowerCase().includes(k)) ||
                (item.m && item.m.toLowerCase().includes(k)) ||
                (finalG.includes(k))
            );
        });

        renderWithAnimation(filtered);
    }

    function showAutocomplete(keyword) {
        const k = keyword.toLowerCase();

        const matches = window.globalData
            .filter(item => {
                let gString = "";
                if (Array.isArray(item.g)) {
                    gString = item.g.filter(tag => tag !== "null").join(' ');
                } else if (item.g && item.g !== "null") {
                    gString = item.g;
                }

                const finalG = gString.toLowerCase();

                return (
                    (item.s && item.s.toLowerCase().includes(k)) ||
                    (item.m && item.m.toLowerCase().includes(k)) ||
                    (finalG.includes(k))
                );
            })
            .slice(0, AUTOCOMPLETE_LIMIT);

        if (matches.length === 0) {
            autocompleteList.innerHTML = '';
            autocompleteList.style.display = 'none';
            return;
        }

        autocompleteList.style.display = 'block';
        autocompleteList.innerHTML = matches.map(item => `
            <div class="autocomplete-item" data-title="${item.s}">${item.s}</div>
        `).join('');

        document.querySelectorAll('.autocomplete-item').forEach(item => {
            item.onclick = (e) => {
                e.stopPropagation();
                const selectedTitle = item.dataset.title;

                searchInput.value = selectedTitle;

                autocompleteList.innerHTML = '';
                autocompleteList.style.display = 'none';

                clearBtn.style.display = 'flex';

                clearTimeout(debounceTimer);
                executeSearch(selectedTitle);
            };
        });
    }

    function renderWithAnimation(data) {
        searchResults.innerHTML = '';

        if (data.length === 0) {
            const noResultMsg = document.createElement('p');
            noResultMsg.className = 'no-result';
            noResultMsg.textContent = '검색 결과가 없습니다.';
            searchResults.appendChild(noResultMsg);
            return;
        }

        const bookmarks = JSON.parse(localStorage.getItem('tippy_bookmarks')) || [];
        const bookmarkedUrls = new Set(bookmarks.map(b => b.u));

        data.forEach((item) => {
            const wrapper = document.createElement('div');
            wrapper.className = 'search-item-animated';

            const imgUrl = item.i.startsWith('data:image') 
                ? item.i 
                : `https://lh3.googleusercontent.com/pw/AP1Gcz${item.i}`;

            const isMarked = bookmarkedUrls.has(item.u) ? 'is-bookmarked' : '';
            const titleEncoded = encodeURIComponent(item.t || '');

            wrapper.innerHTML = `
        <a href="${item.u}" class="list-item" data-c="${item.c || ''}" data-d="${item.d || ''}" data-i="${item.i || ''}">
            <ul class="list-select playlist-main">
                <li class="list-img">
                    ${(item.c || item.d) ? `
                    <div class="badge-container">
                        ${item.d ? `<div class="badge-type">${typeMap[item.d]}</div>` : ''}
                        ${item.c ? `<div class="badge-sub">${subMap[item.c]}</div>` : ''}
                    </div>
                    ` : ''}
                    <button type="button"
                        class="bookmark-btn ${isMarked}"
                        data-u="${item.u}"
                        data-i="${item.i || ''}"
                        data-t="${titleEncoded}"
                        data-c="${item.c || ''}"
                        data-d="${item.d || ''}"
                        aria-label="북마크"
                        title="북마크">
                        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
                        </svg>
                    </button>
                    <img src="${imgUrl}" loading="lazy" alt="${item.t}"/>
                </li>
                <li class="list-title"><p>${item.t}</p></li>
            </ul>
        </a>`;
            searchResults.appendChild(wrapper);
        });
    }

    function resetSearch() {
        if (mainContent) mainContent.style.display = 'block';

        if (searchResults) {
            searchResults.style.display = 'none';

            searchResults.innerHTML = '';
        }

        if (autocompleteList) {
            autocompleteList.innerHTML = '';
            autocompleteList.style.display = 'none';
        }
    }

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-box')) {
            autocompleteList.innerHTML = '';
            autocompleteList.style.display = 'none';
        }
    });
});