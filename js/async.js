const asyncFunction = async () => {
  try {
    const users = await fetch("https://jsonplaceholder.typicode.com/users")
    const posts = await fetch("https://jsonplaceholder.typicode.com/posts")
    const comments = await fetch("https://jsonplaceholder.typicode.com/comments")

    if (users.ok) {
      console.log("Fetch successful")
      const data = await users.json()
      console.log(data)
    }

    if (posts.ok) {
      console.log("Fetch successful")
      const data = await posts.json()
      console.log(data)
    }

    if (comments.ok) {
      console.log("Fetch successful")
      const data = await comments.json()
      console.log(data)
    }

  } catch (error) {
    console.error("Error fetching data:", error)
  }
}

asyncFunction()

// Users: https://jsonplaceholder.typicode.com/users
// Posts: https://jsonplaceholder.typicode.com/posts
// Comments: https://jsonplaceholder.typicode.com/comments