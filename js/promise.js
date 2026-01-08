fetch("https://jsonplaceholder.typicode.com/users")
  .then(response => {
    if (!response.ok) {
      throw new Error("Network response was not ok");
    }
    return response.json();
  })
  .then(data => {
    console.log("Fetch successful");
    console.log(data);
  })
  .catch(error => {
    console.error("Error fetching data:", error);
  });

fetch("https://jsonplaceholder.typicode.com/posts")
  .then(response => {
    if (!response.ok) {
      throw new Error("Network response was not ok");
    }
    return response.json();
  })
  .then(data => {
    console.log("Fetch successful");
    console.log(data);
  })
  .catch(error => {
    console.error("Error fetching data:", error);
  });

fetch("https://jsonplaceholder.typicode.com/comments")
  .then(response => {
    if (!response.ok) {
      throw new Error("Network response was not ok");
    }
    return response.json();
  })
  .then(data => {
    console.log("Fetch successful");
    console.log(data);
  })
  .catch(error => {
    console.error("Error fetching data:", error);
  });

