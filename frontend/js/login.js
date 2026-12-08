/* =====================================================================
   login.js — DEMO login and registration (index.html)
   No real account is created. We only save the user's name in
   sessionStorage so the other pages can greet them.
   ===================================================================== */

// "login" or "register" — which tab is showing
let formMode = "login";

// If the user is already logged in, go straight to the dashboard.
if (sessionStorage.getItem("ila_user") && sessionStorage.getItem("ila_token")) {
  window.location.href = "dashboard.html";
}

function showLoginForm() {
  formMode = "login";
  document.getElementById("login-tab").classList.add("active");
  document.getElementById("register-tab").classList.remove("active");
  document.getElementById("name-field").classList.add("hidden");
  document.getElementById("form-title").textContent = "Welcome back";
  document.getElementById("submit-button").textContent = "Login";
  document.getElementById("login-error").textContent = "";
}

function showRegisterForm() {
  formMode = "register";
  document.getElementById("register-tab").classList.add("active");
  document.getElementById("login-tab").classList.remove("active");
  document.getElementById("name-field").classList.remove("hidden");
  document.getElementById("form-title").textContent = "Create an account";
  document.getElementById("submit-button").textContent = "Create account";
  document.getElementById("login-error").textContent = "";
}

// Runs when the form is submitted (button click or Enter key).
async function handleLogin(event) {
  event.preventDefault(); // stop the browser from reloading the page

  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const errorBox = document.getElementById("login-error");
  errorBox.textContent = "";

  // Simple checks
  if (formMode === "register" && name === "") {
    errorBox.textContent = "Please enter your name.";
    return;
  }
  if (!email.includes("@")) {
    errorBox.textContent = "Please enter a valid email address.";
    return;
  }
  if (password.length < 4) {
    errorBox.textContent = "Please enter a password (at least 4 characters).";
    return;
  }

  const endpoint = formMode === "register" ? "/api/auth/register" : "/api/auth/login";
  const payload = formMode === "register" ? { name, email, password } : { email, password };

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      errorBox.textContent = data.error || "Authentication failed.";
      return;
    }
    sessionStorage.setItem("ila_token", data.token);
    sessionStorage.setItem("ila_user", data.user.name);
    window.location.href = "dashboard.html";
  } catch (err) {
    errorBox.textContent = "Could not connect to the backend server.";
  }
}

document.getElementById("login-form").addEventListener("submit", handleLogin);
