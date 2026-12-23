/* =====================================================================
   login.js — login for all three roles, and registration for clients
   Used by three pages, which differ only in <body data-role="…">:
     index.html           data-role="client"    (Login + Register tabs)
     advocate-login.html  data-role="advocate"  (Login only)
     admin-login.html     data-role="admin"     (Login only)
   The server checks the password (hashed in SQLite) AND that the account
   has this role, then sends back a token. We keep the token, name and
   role in sessionStorage and open that role's first page.
   ===================================================================== */

// Which login page this is: "client", "advocate" or "admin"
const LOGIN_ROLE = document.body.dataset.role || "client";

// "login" or "register" — which tab is showing (only clients can register)
let formMode = "login";

// If someone is already logged in, go straight to their first page.
if (getUserName() && getAuthToken()) {
  window.location.href = HOME_PAGE[getUserRole()];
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
  const payload = formMode === "register" ? { name, email, password } : { email, password, role: LOGIN_ROLE };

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
    sessionStorage.setItem("ila_role", data.user.role);
    window.location.href = HOME_PAGE[data.user.role];
  } catch (err) {
    errorBox.textContent = "Could not connect to the backend server.";
  }
}

document.getElementById("login-form").addEventListener("submit", handleLogin);
