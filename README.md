# 📊 Data Dashboard - README

## How to Run

1. Save the HTML file as `index.html`
2. Open it in your browser (double-click the file)
3. Click "Load Dashboard"

That's it! No server needed.

## Endpoints Used

- **Users**: `https://jsonplaceholder.typicode.com/users`
- **Posts**: `https://jsonplaceholder.typicode.com/posts`
- **Comments**: `https://jsonplaceholder.typicode.com/comments`

The app combines this data:
- Shows author names on posts (matches `post.userId` to `user.id`)
- Shows comment counts per post (matches `comment.postId` to `post.id`)

## How Promise Mode Works

Uses `.then()` and `.catch()` chains:

```javascript
Promise.allSettled([fetchUsers, fetchPosts, fetchComments])
  .then(results => {
    // Parse the JSON
    return Promise.all([...])
  })
  .then(data => {
    // Render to screen
  })
  .catch(error => {
    // Show error message
  });
```

**Key points:**
- `Promise.allSettled()` lets some requests fail while others succeed
- `.then()` chains process data step by step
- If a request fails, it retries up to 2 times with delays (300ms, 600ms)

## How Async/Await Mode Works

Uses `async/await` with `try/catch`:

```javascript
const loadDashboard = async () => {
  try {
    const results = await Promise.allSettled([fetchUsers, fetchPosts, fetchComments]);
    
    // Parse JSON
    const users = await results[0].value.json();
    
    // Render to screen
    renderUsers(users);
    
  } catch (error) {
    // Show error message
  }
};
```

**Key points:**
- `await` makes code look synchronous and easier to read
- `try/catch` handles errors in one place
- Same retry logic as Promise mode (up to 2 retries with delays)

## Test Scenarios

### 1. ✓ Normal Load
- Click "Normal Load" button
- All 3 endpoints work
- Shows: 10 users, 10 posts with authors, comments

### 2. ⚠ 404 Error
- Click "404 Error" button
- Users endpoint fails (wrong URL)
- App retries 3 times, then shows error
- Posts and comments still load (partial success)

### 3. ⚠ 500 Error
- Click "500 Error" button
- Server error simulation
- Retries 3 times with backoff
- Shows error message

### 4. ⏱ Timeout
- Click "Timeout" button
- Sets timeout to 1ms (too short)
- Request gets cancelled
- Shows "Request timed out" message

### 5. ⚡ Partial Failure
- Click "Partial Failure" button
- Comments endpoint fails
- Users and posts still display
- Status shows "partial" with failed endpoint

### 6. 📝 Invalid JSON
- Click "Invalid JSON" button
- Server returns HTML instead of JSON
- JSON parse fails
- Shows "JSON parse error" message

## Quick Feature Summary

✅ Two modes: Promise vs Async/Await (toggle with button)  
✅ Timeout handling (5 seconds default)  
✅ Retry logic (2 retries with exponential backoff)  
✅ Partial failure support (some data still shows)  
✅ Pagination (10 posts per page)  
✅ Click posts to see comments  
✅ Status panel shows what's happening  
✅ All test scenarios with one click  

## Error Handling

The app handles:
- Network failures (no internet)
- HTTP errors (404, 500)
- Timeouts (slow requests)
- Invalid JSON (bad data)
- Partial failures (some endpoints fail)

When errors happen:
1. First try: Immediate request
2. Second try: Wait 300ms, retry
3. Third try: Wait 600ms, retry
4. Give up: Show error message

If users/posts fail → show error  
If only comments fail → show "partial success"