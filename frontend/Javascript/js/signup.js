document.addEventListener("DOMContentLoaded", function () {
  // Select the first <form> element on the page
  const form = document.getElementById("signupForm");

  form.addEventListener("submit", async function (e) {
    e.preventDefault(); // prevent default form submission

    clearErrors(); // clear old errors

    // references the input fields specifially
    const usernameEl = document.getElementById("Username");
    const emailEl = document.getElementById("Email");
    const passwordEl = document.getElementById("Password");
    const confirmPasswordEl = document.getElementById("ConfirmPassword");

    //cleans the inputed values by removing extra spaces
    const username = usernameEl.value.trim();
    const email = emailEl.value.trim();
    const password = passwordEl.value.trim();
    const confirmPassword = confirmPasswordEl.value.trim();

    let errors = [];

    //if the username input is empty or less than 8 characters, show an error
    if (username === "" || username.length < 8) {
      showError(usernameEl, "Username must be at least 8 characters");
      errors.push("username");
    }

    // if the email is empty or not a valid one, throw an error
    if (email === "" || !validateEmail(email)) {
      showError(emailEl, "Please enter a valid email");
      errors.push("email");
    }

    // if the password is not upto 8 characters, show an error
    if (password.length < 8) {
      showError(passwordEl, "Password must be at least 8 characters");
      errors.push("password");
    }

    // if the input in the password does not match the confirm password input, show an error
    if (password !== confirmPassword) {
      showError(confirmPasswordEl, "Passwords do not match");
      errors.push("confirm");
    }

    //If there are validation errors, show them and stop
    if (errors.length > 0) return;

    // Save user details in localStorage
    //why is confirm password not saved?
    const user = { username, email, password };

    const response = await fetch("https://eedc-production.up.railway.app/register", {
      method: "POST",
      body: JSON.stringify({
        username: username,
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

    alert("Account created successfully!");// Show success message
    window.location.href = "login.html";//redirect to login page. can the link work?
  });

  function validateEmail(email) {
    return /\S+@\S+\.\S+/.test(email);
  }

  function showError(inputEl, message) {
    inputEl.classList.add("incorrect");
    const errorSpan = document.createElement("span");
    errorSpan.className = "error-message";
    errorSpan.innerText = message;
    inputEl.parentElement.appendChild(errorSpan);
  }

  function clearErrors() {
    document.querySelectorAll(".error-message").forEach((el) => el.remove());
    document
      .querySelectorAll(".incorrect")
      .forEach((el) => el.classList.remove("incorrect"));
  }
});
