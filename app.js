/* =========================
       GLOBAL STATE
========================= */
let mode = "async";
let successCount = 0;
let failCount = 0;

let USERS_URL = "https://jsonplaceholder.typicode.com/users";
let POSTS_URL = "https://jsonplaceholder.typicode.com/posts";
let COMMENTS_URL = "https://jsonplaceholder.typicode.com/comments";
let FETCH_TIMEOUT = 5000;

let selectedPostId = null;
let currentPostPage = 1;
const POSTS_PER_PAGE = 10;

let allUsersCache = [];
let allPostsCache = [];
let allCommentsCache = [];

/* =========================
       RETRY WITH EXPONENTIAL BACKOFF
========================= */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fetchWithRetry = async (url, maxRetries = 2) => {
  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      if (attempt > 0) {
        const backoffTime = 300 * Math.pow(2, attempt - 1);
        console.log(`Retry attempt ${attempt} after ${backoffTime}ms`);
        await sleep(backoffTime);
      }

      const response = await fetchWithTimeout(url);
      return response;
    } catch (error) {
      lastError = error;
      console.log(`Attempt ${attempt + 1} failed:`, error.message);

      if (attempt === maxRetries) {
        throw lastError;
      }
    }
  }
};

/* =========================
       FETCH WITH TIMEOUT
========================= */
const fetchWithTimeout = (url) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

  return fetch(url, { signal: controller.signal })
    .then((res) => {
      clearTimeout(timer);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
      return res;
    })
    .catch((err) => {
      clearTimeout(timer);
      throw err;
    });
};

/* =========================
       PROMISE-BASED RETRY
========================= */
const fetchWithRetryPromise = (url, maxRetries = 2) => {
  const attemptFetch = (attempt) => {
    return fetchWithTimeout(url).catch((error) => {
      if (attempt >= maxRetries) {
        throw error;
      }
      const backoffTime = 300 * Math.pow(2, attempt);
      console.log(
        `Promise retry attempt ${attempt + 1} after ${backoffTime}ms`
      );
      return sleep(backoffTime).then(() => attemptFetch(attempt + 1));
    });
  };

  return attemptFetch(0);
};

/* =========================
       UI HELPERS
========================= */
const setStatus = (state, error = "—") => {
  document.getElementById("mode").textContent =
    mode === "async" ? "Async/Await" : "Promise";
  document.getElementById("state").textContent = state;
  document.getElementById("time").textContent = new Date().toLocaleTimeString();
  document.getElementById(
    "count"
  ).textContent = `${successCount} / ${failCount}`;

  const errorEl = document.getElementById("error");
  errorEl.textContent = error;
  errorEl.className =
    state === "error"
      ? "error-message"
      : state === "success"
      ? "success-message"
      : "";
};

const renderUsers = (users) => {
  const ul = document.getElementById("users");
  ul.innerHTML = "";

  if (!users || users.length === 0) {
    ul.innerHTML = '<li class="empty-state">No users available</li>';
    return;
  }

  users.forEach((u) => {
    ul.innerHTML += `<li class="user-item"><strong>${u.name}</strong><br><small>${u.email}</small></li>`;
  });
};

const renderPosts = (posts, users, comments) => {
  const ul = document.getElementById("posts");
  ul.innerHTML = "";

  if (!posts || posts.length === 0) {
    ul.innerHTML = '<li class="empty-state">No posts available</li>';
    return;
  }

  const start = (currentPostPage - 1) * POSTS_PER_PAGE;
  const pagePosts = posts.slice(start, start + POSTS_PER_PAGE);

  pagePosts.forEach((post) => {
    const author = users?.find((u) => u.id === post.userId)?.name || "Unknown";

    let commentPreview = "";
    if (comments) {
      const postComments = comments.filter((c) => c.postId === post.id);
      const top3 = postComments.slice(0, 3);

      if (top3.length > 0) {
        commentPreview = `<div class="comment-preview">💬 ${
          postComments.length
        } comments<br>${top3[0].body.slice(0, 60)}...</div>`;
      }
    }

    const isSelected = selectedPostId === post.id ? "selected" : "";
    ul.innerHTML += `
          <li class="post-item ${isSelected}" data-id="${post.id}">
            <strong>${post.title}</strong>
            <div class="author">By ${author}</div>
            ${commentPreview}
          </li>
        `;
  });

  document.querySelectorAll(".post-item").forEach((item) => {
    item.onclick = () => {
      document
        .querySelectorAll(".post-item")
        .forEach((p) => p.classList.remove("selected"));
      item.classList.add("selected");
      selectedPostId = Number(item.dataset.id);
      renderComments(allCommentsCache, selectedPostId);
    };
  });

  document.getElementById(
    "postPage"
  ).textContent = `Page ${currentPostPage} of ${Math.ceil(
    posts.length / POSTS_PER_PAGE
  )}`;

  document.getElementById("prevPosts").disabled = currentPostPage === 1;
  document.getElementById("nextPosts").disabled =
    currentPostPage * POSTS_PER_PAGE >= posts.length;
};

const renderComments = (comments, postId = selectedPostId) => {
  const ul = document.getElementById("comments");
  ul.innerHTML = "";

  if (!postId) {
    ul.innerHTML =
      '<li class="empty-state">Select a post to view comments</li>';
    return;
  }

  if (!comments) {
    ul.innerHTML = '<li class="empty-state">Comments unavailable</li>';
    return;
  }

  const postComments = comments.filter((c) => c.postId === postId);

  if (postComments.length === 0) {
    ul.innerHTML = '<li class="empty-state">No comments for this post</li>';
    return;
  }

  postComments.forEach((c) => {
    ul.innerHTML += `<li class="comment-item"><strong>${c.name}</strong><br>${c.body}</li>`;
  });
};

/* =========================
       LOAD DASHBOARD (ASYNC)
    ========================= */
const loadDashboardAsync = async () => {
  setStatus("loading");
  const startTime = Date.now();

  try {
    const results = await Promise.allSettled([
      fetchWithRetry(USERS_URL),
      fetchWithRetry(POSTS_URL),
      fetchWithRetry(COMMENTS_URL),
    ]);

    const [usersResult, postsResult, commentsResult] = results;

    if (
      usersResult.status === "rejected" &&
      postsResult.status === "rejected"
    ) {
      throw new Error("Critical failure: Both users and posts failed to load");
    }

    let users = [];
    let posts = [];
    let comments = null;
    let failedEndpoints = [];

    if (usersResult.status === "fulfilled") {
      try {
        users = await usersResult.value.json();
        allUsersCache = users;
        successCount++;
      } catch (jsonErr) {
        failCount++;
        failedEndpoints.push("users (JSON parse error)");
      }
    } else {
      failCount++;
      failedEndpoints.push("users");
    }

    if (postsResult.status === "fulfilled") {
      try {
        posts = await postsResult.value.json();
        allPostsCache = posts;
        successCount++;
      } catch (jsonErr) {
        failCount++;
        failedEndpoints.push("posts (JSON parse error)");
      }
    } else {
      failCount++;
      failedEndpoints.push("posts");
    }

    if (commentsResult.status === "fulfilled") {
      try {
        comments = await commentsResult.value.json();
        allCommentsCache = comments;
        successCount++;
      } catch (jsonErr) {
        failCount++;
        failedEndpoints.push("comments (JSON parse error)");
      }
    } else {
      failCount++;
      failedEndpoints.push("comments");
    }

    renderUsers(users);
    renderPosts(posts, users, comments);
    renderComments(comments);

    const duration = Date.now() - startTime;
    if (failedEndpoints.length > 0) {
      setStatus(
        "partial",
        `Failed: ${failedEndpoints.join(", ")} (${duration}ms)`
      );
    } else {
      setStatus("success", `All data loaded successfully (${duration}ms)`);
    }
  } catch (err) {
    failCount++;
    const duration = Date.now() - startTime;
    const errorMsg =
      err.name === "AbortError"
        ? `Request timed out (${duration}ms)`
        : `${err.message} (${duration}ms)`;
    setStatus("error", errorMsg);
  }
};

/* =========================
       LOAD DASHBOARD (PROMISE)
    ========================= */
const loadDashboardPromise = () => {
  setStatus("loading");
  const startTime = Date.now();

  Promise.allSettled([
    fetchWithRetryPromise(USERS_URL),
    fetchWithRetryPromise(POSTS_URL),
    fetchWithRetryPromise(COMMENTS_URL),
  ])
    .then((results) => {
      const [usersResult, postsResult, commentsResult] = results;

      if (
        usersResult.status === "rejected" &&
        postsResult.status === "rejected"
      ) {
        throw new Error(
          "Critical failure: Both users and posts failed to load"
        );
      }

      let users = [];
      let posts = [];
      let comments = null;
      let failedEndpoints = [];

      const promises = [];

      if (usersResult.status === "fulfilled") {
        promises.push(
          usersResult.value
            .json()
            .then((data) => {
              users = data;
              allUsersCache = data;
              successCount++;
            })
            .catch(() => {
              failCount++;
              failedEndpoints.push("users (JSON parse error)");
            })
        );
      } else {
        failCount++;
        failedEndpoints.push("users");
      }

      if (postsResult.status === "fulfilled") {
        promises.push(
          postsResult.value
            .json()
            .then((data) => {
              posts = data;
              allPostsCache = data;
              successCount++;
            })
            .catch(() => {
              failCount++;
              failedEndpoints.push("posts (JSON parse error)");
            })
        );
      } else {
        failCount++;
        failedEndpoints.push("posts");
      }

      if (commentsResult.status === "fulfilled") {
        promises.push(
          commentsResult.value
            .json()
            .then((data) => {
              comments = data;
              allCommentsCache = data;
              successCount++;
            })
            .catch(() => {
              failCount++;
              failedEndpoints.push("comments (JSON parse error)");
            })
        );
      } else {
        failCount++;
        failedEndpoints.push("comments");
      }

      return Promise.all(promises).then(() => ({
        users,
        posts,
        comments,
        failedEndpoints,
      }));
    })
    .then(({ users, posts, comments, failedEndpoints }) => {
      renderUsers(users);
      renderPosts(posts, users, comments);
      renderComments(comments);

      const duration = Date.now() - startTime;
      if (failedEndpoints.length > 0) {
        setStatus(
          "partial",
          `Failed: ${failedEndpoints.join(", ")} (${duration}ms)`
        );
      } else {
        setStatus("success", `All data loaded successfully (${duration}ms)`);
      }
    })
    .catch((err) => {
      failCount++;
      const duration = Date.now() - startTime;
      const errorMsg =
        err.name === "AbortError"
          ? `Request timed out (${duration}ms)`
          : `${err.message} (${duration}ms)`;
      setStatus("error", errorMsg);
    })
    .finally(() => {
      console.log("Promise chain completed");
    });
};

/* =========================
       MAIN CONTROLS
    ========================= */
document.getElementById("loadBtn").onclick = () => {
  mode === "async" ? loadDashboardAsync() : loadDashboardPromise();
};

document.getElementById("refreshBtn").onclick = () => {
  successCount = 0;
  failCount = 0;
  mode === "async" ? loadDashboardAsync() : loadDashboardPromise();
};

document.getElementById("toggleBtn").onclick = () => {
  mode = mode === "async" ? "promise" : "async";
  setStatus("idle", "Mode switched");
};

/* =========================
       POST PAGINATION
    ========================= */
document.getElementById("nextPosts").onclick = () => {
  if (currentPostPage * POSTS_PER_PAGE < allPostsCache.length) {
    currentPostPage++;
    renderPosts(allPostsCache, allUsersCache, allCommentsCache);
  }
};

document.getElementById("prevPosts").onclick = () => {
  if (currentPostPage > 1) {
    currentPostPage--;
    renderPosts(allPostsCache, allUsersCache, allCommentsCache);
  }
};

/* =========================
       TEST SCENARIOS
    ========================= */
const resetURLs = () => {
  USERS_URL = "https://jsonplaceholder.typicode.com/users";
  POSTS_URL = "https://jsonplaceholder.typicode.com/posts";
  COMMENTS_URL = "https://jsonplaceholder.typicode.com/comments";
  FETCH_TIMEOUT = 5000;
};

document.getElementById("testNormal").onclick = () => {
  resetURLs();
  successCount = 0;
  failCount = 0;
  currentPostPage = 1;
  mode === "async" ? loadDashboardAsync() : loadDashboardPromise();
};

document.getElementById("test404").onclick = () => {
  resetURLs();
  USERS_URL = "https://jsonplaceholder.typicode.com/userss";
  successCount = 0;
  failCount = 0;
  mode === "async" ? loadDashboardAsync() : loadDashboardPromise();
};

document.getElementById("test500").onclick = () => {
  resetURLs();
  POSTS_URL = "https://httpstat.us/500";
  successCount = 0;
  failCount = 0;
  mode === "async" ? loadDashboardAsync() : loadDashboardPromise();
};

document.getElementById("testTimeout").onclick = () => {
  resetURLs();
  FETCH_TIMEOUT = 1;
  successCount = 0;
  failCount = 0;
  mode === "async" ? loadDashboardAsync() : loadDashboardPromise();
};

document.getElementById("testPartial").onclick = () => {
  resetURLs();
  COMMENTS_URL = "https://jsonplaceholder.typicode.com/commentss";
  successCount = 0;
  failCount = 0;
  mode === "async" ? loadDashboardAsync() : loadDashboardPromise();
};

document.getElementById("testBadJSON").onclick = () => {
  resetURLs();
  USERS_URL = "https://httpstat.us/200";
  successCount = 0;
  failCount = 0;
  mode === "async" ? loadDashboardAsync() : loadDashboardPromise();
};

setStatus("idle", "Ready to load data");
