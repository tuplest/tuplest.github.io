const ordered = [...posts].sort((a, b) => b.date.localeCompare(a.date));
const categories = [...new Set(ordered.map(post => post.category))];
const tags = [...new Set(ordered.flatMap(post => post.tags))];
const main = document.querySelector("#main");
document.querySelector("#github").href = profile.github;
document.querySelector("#brand-name").textContent = profile.home.title;
document.querySelector("#footer-text").textContent = profile.footer;
document.querySelector('meta[name="description"]').content = profile.home.description;

const escape = value => String(value).replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));
const route = (page, value) => "#" + page + (value ? "/" + encodeURIComponent(value) : "");
const current = active => active ? ' aria-current="true"' : "";
let homeQuery = "";
const postsPerPage = 8;

function searchBox() {
  return '<div class="home-search" role="search" aria-label="블로그 글 검색">' +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">' +
    '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5" stroke-linecap="round"/></svg>' +
    '<input id="home-query" type="search" aria-label="글 검색" aria-controls="home-results" ' +
    'placeholder="글 검색" maxlength="120" value="' + escape(homeQuery) + '">' +
    '<span id="search-announcement" class="search-announcement" role="status"></span></div>';
}

function highlightMatch(text, pattern) {
  let start = 0;
  let html = "";
  for (const match of text.matchAll(pattern)) {
    html += escape(text.slice(start, match.index)) + "<mark>" + escape(match[0]) + "</mark>";
    start = match.index + match[0].length;
  }
  return html + escape(text.slice(start));
}

function searchExcerpt(post, pattern) {
  const body = post.searchText || "";
  const text = post.summary.search(pattern) !== -1 ? post.summary : body.search(pattern) !== -1 ? body : post.summary || body;
  const matchAt = Math.max(0, text.search(pattern));
  const start = Math.max(0, matchAt - 55);
  const end = Math.min(text.length, start + 180);
  return (start ? "…" : "") + highlightMatch(text.slice(start, end), pattern) + (end < text.length ? "…" : "");
}

function updateHomeResults() {
  const results = document.querySelector("#home-results");
  const terms = [...new Set(homeQuery.trim().split(/\s+/u).filter(Boolean))];
  if (!terms.length) {
    results.innerHTML = recentPosts(location.hash.split("/")[1]);
    document.querySelector("#search-announcement").textContent = "";
    return;
  }
  const patterns = terms.sort((a, b) => b.length - a.length)
    .map(term => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const required = patterns.map(term => new RegExp(term, "iu"));
  const highlight = new RegExp(patterns.join("|"), "giu");
  const hits = ordered.filter(post => {
    const text = [post.title, post.summary, post.searchText].join(" ");
    return required.every(term => term.test(text));
  });
  const entries = hits.map(post =>
    '<article class="entry search-hit"><h3><a href="' + route("post", post.id) + '">' +
    highlightMatch(post.title, highlight) + '</a></h3><p class="summary">' +
    searchExcerpt(post, highlight) + '</p></article>'
  ).join("");
  results.innerHTML = postList(hits, "검색 결과", entries);
  document.querySelector("#search-announcement").textContent = "검색 결과 " + hits.length + "개";
}

function hero(label, title, description = "", article = false) {
  return '<header class="hero' + (article ? ' post-width' : '') + '"><div class="eyebrow">' + escape(label) + '</div><h1' +
    (article ? ' class="article-title"' : "") + '>' + title + '</h1>' +
    (description ? '<p>' + escape(description) + '</p>' : "") + '</header>';
}

function tagLinks(values, selected) {
  return '<div class="tags">' + values.map(tag =>
    '<a class="chip" href="' + route("tag", tag) + '"' + current(tag === selected) + '>#' + escape(tag) + '</a>'
  ).join("") + '</div>';
}

function entry(post) {
  return '<article class="entry"><div class="entry-top"><a class="category" href="' +
    route("category", post.category) + '">' + escape(post.category) + '</a><time datetime="' +
    escape(post.date) + '">' + escape(post.date.replaceAll("-", ".")) + '</time></div><h3><a href="' +
    route("post", post.id) + '">' + escape(post.title) + '</a></h3><p class="summary">' +
    escape(post.summary) + '</p>' + tagLinks(post.tags) + '</article>';
}

function postList(posts, label, entries = posts.map(entry).join("")) {
  return '<div class="list-heading"><h2 class="section-heading">' + label +
    '</h2><span class="count">' + posts.length + ' posts</span></div>' +
    (entries || '<p class="summary">해당하는 글이 없습니다.</p>');
}

function recentPosts(requestedPage) {
  const pageCount = Math.max(1, Math.ceil(ordered.length / postsPerPage));
  const page = /^\d+$/.test(requestedPage) ? Math.min(pageCount, Math.max(1, Number(requestedPage))) : 1;
  const start = (page - 1) * postsPerPage;
  const list = postList(ordered, "최근 글", ordered.slice(start, start + postsPerPage).map(entry).join(""));
  if (pageCount === 1) return list;

  const arrow = (target, label, symbol) => target < 1 || target > pageCount
    ? '<span class="pagination-arrow" aria-disabled="true" aria-label="' + label + '">' + symbol + '</span>'
    : '<a class="pagination-arrow" href="' + route("home", target) + '" aria-label="' + label + '">' + symbol + '</a>';
  const numbers = Array.from({ length: pageCount }, (_, index) => {
    const number = index + 1;
    return '<a href="' + route("home", number) + '" aria-label="' + number + ' 페이지"' +
      (number === page ? ' aria-current="page"' : '') + '>' + number + '</a>';
  }).join("");
  return list + '<nav class="pagination" aria-label="최근 글 페이지">' + arrow(page - 1, "이전 페이지", "‹") +
    '<div class="page-numbers">' + numbers + '</div>' + arrow(page + 1, "다음 페이지", "›") + '</nav>';
}

function sidebar(page, value) {
  return '<aside class="sidebar" aria-label="글 필터"><section><h2>Categories</h2>' +
    categories.map(category => '<a class="category-filter" href="' + route("category", category) + '"' +
      current(page === "category" && value === category) + '><span>' + escape(category) +
      '</span><span class="count">' + ordered.filter(post => post.category === category).length + '</span></a>').join("") +
    '</section><section><h2>Tags</h2>' + tagLinks(tags, page === "tag" ? value : undefined) + '</section></aside>';
}

function tableOfContents(post, section) {
  if (!post.headings?.length) return "";
  const baseLevel = Math.min(...post.headings.map(item => item.level));
  return '<nav class="post-toc" aria-label="목차"><h2>목차</h2><ol>' +
    post.headings.map(item => '<li style="--depth:' + (item.level - baseLevel) + '"><a href="' +
      route("post", post.id) + "/" + encodeURIComponent(item.id) + '"' +
      (section === item.id ? ' aria-current="location"' : "") + '>' +
      escape(item.label) + '</a></li>').join("") + '</ol></nav>';
}

function focusTarget(target, block) {
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block });
}

function archiveTimeline() {
  if (!ordered.length) return '<p class="summary">아직 발행된 글이 없습니다.</p>';
  const groups = new Map();
  for (const post of ordered) {
    const year = post.date.slice(0, 4);
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(post);
  }
  return '<div class="archive-timeline">' + [...groups].map(([year, items]) =>
    '<section><header class="archive-year"><h2>' + escape(year) + '</h2><span class="axis" aria-hidden="true"></span>' +
    '<span class="count">' + items.length + '편</span></header><ul>' + items.map(post =>
      '<li class="archive-row"><time datetime="' + escape(post.date) + '">' + escape(post.date.slice(5)) + '</time>' +
      '<span class="axis" aria-hidden="true"></span><a class="archive-title" href="' + route("post", post.id) + '">' +
      escape(post.title) + '</a><span class="archive-tags">' +
      post.tags.map(tag => '<a href="' + route("tag", tag) + '">#' + escape(tag) + '</a>').join(' ') +
      '</span></li>').join('') + '</ul></section>').join('') + '</div>';
}

const repositories = new Map();

async function showRepository(card) {
  const repo = new URL(card.href).pathname.slice(1);
  if (!repositories.has(repo)) {
    repositories.set(repo, fetch("https://api.github.com/repos/" + repo, {
      signal: AbortSignal.timeout(5000),
    }).then(response => {
      if (!response.ok) throw Error("GitHub metadata unavailable");
      return response.json();
    }).catch(() => {
      repositories.delete(repo);
      return null;
    }));
  }
  const data = await repositories.get(repo);
  if (!data || !card.isConnected) return;
  const description = document.createElement("span");
  description.textContent = data.description || "";
  const info = document.createElement("small");
  const number = new Intl.NumberFormat(document.documentElement.lang);
  info.textContent = [
    data.language,
    "스타 " + number.format(data.stargazers_count),
    "포크 " + number.format(data.forks_count),
    "이슈 " + number.format(data.open_issues_count),
  ].filter(Boolean).join(" · ");
  if (description.textContent) card.append(description);
  card.append(info);
}

function render(moveFocus = false) {
  const [page, encoded, encodedSection] = (location.hash.slice(1) || "home").split("/");
  main.dataset.page = page;
  let value = "";
  let section = "";
  try { value = decodeURIComponent(encoded || ""); } catch { /* Malformed links show an empty result. */ }
  try { section = decodeURIComponent(encodedSection || ""); } catch { /* Open the post at the top. */ }
  let sectionTarget;
  const activePage = ["archive", "about"].includes(page) ? page : "home";
  document.querySelectorAll("nav [data-page]").forEach(link => {
    if (link.dataset.page === activePage) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  let heading = profile.home.title;
  if (page === "archive") {
    heading = profile.archive.title;
    main.innerHTML = hero(profile.archive.label, escape(heading) + "<em>.</em>", profile.archive.description) +
      archiveTimeline();
  } else if (page === "about") {
    heading = aboutPage.title;
    main.innerHTML = hero("ABOUT", escape(heading) + "<em>.</em>") +
      '<article class="prose markdown">' + aboutPage.html + '</article>';
  } else if (page === "post") {
    const post = ordered.find(item => item.id === value);
    heading = post?.title || "글을 찾을 수 없습니다";
    main.innerHTML = hero("POST", escape(heading), post?.summary, true) + '<article class="prose post-width">' +
      (post ? '<div class="article-meta"><a class="category" href="' + route("category", post.category) + '">' +
        escape(post.category) + '</a><time datetime="' + escape(post.date) + '">' + escape(post.date) +
        '</time></div>' + tagLinks(post.tags) + tableOfContents(post, section) +
        '<div class="markdown">' + post.html + '</div>' : "") +
      '<a class="reset" href="#home">전체 글 보기</a></article>';
    if (post?.headings?.some(item => item.id === section)) sectionTarget = document.getElementById(section);
  } else {
    const filtered = page === "category" || page === "tag";
    const matches = filtered ? ordered.filter(post =>
      page === "category" ? post.category === value : post.tags.includes(value)
    ) : ordered;
    if (filtered) heading = (page === "tag" ? "#" : "") + value;
    main.innerHTML = (filtered
      ? hero(page === "tag" ? "TAG" : "CATEGORY", escape(heading) + "<em>.</em>")
      : hero(profile.home.label, escape(profile.home.title) + "<em>.</em>", profile.home.description) + searchBox()) +
      '<div class="columns"><section' + (filtered ? '><a class="reset" href="#home">전체 글 보기</a>' : ' id="home-results">') +
      (filtered ? postList(matches, "모아보기") : recentPosts(value)) +
      '</section>' + sidebar(page, value) + '</div>';
    if (!filtered && homeQuery) updateHomeResults();
    if (page === "home" && value) sectionTarget = main.querySelector("#home-results .section-heading");
  }
  document.title = heading === profile.home.title ? heading : heading + " — " + profile.home.title;
  main.querySelectorAll(".markdown a.repo-card").forEach(showRepository);
  if (sectionTarget) {
    focusTarget(sectionTarget, "start");
  } else if (moveFocus) {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}

window.addEventListener("hashchange", () => render(true));
main.addEventListener("input", event => {
  if (event.target.id !== "home-query") return;
  homeQuery = event.target.value;
  updateHomeResults();
});
const copyFeedbackTimers = new WeakMap();
main.addEventListener("click", async event => {
  const button = event.target.closest(".code-copy");
  if (!button) return;
  const block = button.closest(".code-block");
  const source = block.querySelector("pre code").textContent;
  let copied = false;
  try {
    await navigator.clipboard.writeText(source);
    copied = true;
  } catch {
    const field = document.createElement("textarea");
    field.value = source;
    field.readOnly = true;
    field.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
    document.body.append(field);
    field.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    } finally {
      field.remove();
      button.focus({ preventScroll: true });
    }
  }
  const status = block.querySelector(".code-copy-status");
  clearTimeout(copyFeedbackTimers.get(button));
  button.dataset.state = copied ? "success" : "error";
  status.textContent = copied ? "코드를 복사했습니다." : "코드를 복사하지 못했습니다.";
  copyFeedbackTimers.set(button, setTimeout(() => {
    delete button.dataset.state;
    status.textContent = "";
  }, 1500));
});
main.addEventListener("click", event => {
  const link = event.target.closest("a[data-footnote-ref], a[data-footnote-backref]");
  if (!link) return;
  const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
  if (!target) return;
  event.preventDefault();
  focusTarget(target, "nearest");
});
render();
