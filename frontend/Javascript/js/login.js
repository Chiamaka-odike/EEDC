document.addEventListener("DOMContentLoaded", function () {
  //select the first <form> element on the page
  const form = document.getElementById("loginForm");

  // Add event listener for form submission
  form.addEventListener("submit", async function (e) {
    e.preventDefault(); // prevent default form submission
    clearErrors(); // clear old error messages

    // Grab references to the username and password input fields
    const emailEl = document.getElementById("Email");
    const passwordEl = document.getElementById("Password");

    //cleans the input values by removing spaces
    const email = emailEl.value.trim();
    const password = passwordEl.value.trim();

    //retrieves the stored account from local storage
    const response = await fetch("https://eedc-production.up.railway.app/login", {
      method: "POST",
      body: JSON.stringify({
        email: email,
        password: password,
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errorData = await response.json();
      alert("Error: " + errorData.message);
      return;
    }
    const userData = await response.json();
    localStorage.setItem("user", JSON.stringify(userData));
    alert("Login successful!");

    window.location.href = "index.html"; // Redirect to the landing page
  });

  function showError(inputEl, message) {
    inputEl.classList.add("incorrect"); // Add a CSS class to highlight the input field
    const errorSpan = document.createElement("span");
    errorSpan.className = "error-message";
    errorSpan.innerText = message;
    inputEl.parentElement.appendChild(errorSpan);
  }

  function clearErrors() {
    document.querySelectorAll(".error-message").forEach((el) => el.remove()); // Remove all elements with class "error-message"
    document
      .querySelectorAll(".incorrect")
      .forEach((el) => el.classList.remove("incorrect"));
  }
});
