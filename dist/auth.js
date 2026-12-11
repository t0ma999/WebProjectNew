const AUTH_URL = "http://localhost:3001/api/auth";
async function authRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            ...(options.headers ?? {})
        }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data.error ?? "Ошибка авторизации.");
    }
    return data;
}
export async function register(name, email, password) {
    const data = await authRequest(`${AUTH_URL}/register`, {
        method: "POST",
        body: JSON.stringify({ name, email, password })
    });
    if (!data.user)
        throw new Error("Сервер не вернул пользователя.");
    return data.user;
}
export async function login(email, password) {
    const data = await authRequest(`${AUTH_URL}/login`, {
        method: "POST",
        body: JSON.stringify({ email, password })
    });
    if (!data.user)
        throw new Error("Сервер не вернул пользователя.");
    return data.user;
}
export async function getCurrentUser() {
    try {
        const data = await authRequest(`${AUTH_URL}/me`);
        return data.user ?? null;
    }
    catch (error) {
        if (error instanceof Error && error.message.includes("Необходимо"))
            return null;
        throw error;
    }
}
export async function logout() {
    await authRequest(`${AUTH_URL}/logout`, { method: "POST" });
}
export function initAuth(onAuthenticated) {
    const authSection = document.querySelector("#auth-section");
    const appContent = document.querySelector("#app-content");
    const userPanel = document.querySelector("#user-panel");
    const userName = document.querySelector("#user-name");
    const loginForm = document.querySelector("#login-form");
    const registerForm = document.querySelector("#register-form");
    const loginMessage = document.querySelector("#login-message");
    const registerMessage = document.querySelector("#register-message");
    const showLogin = document.querySelector("#show-login");
    const showRegister = document.querySelector("#show-register");
    const logoutButton = document.querySelector("#logout-button");
    function showUser(user) {
        authSection.hidden = true;
        userPanel.hidden = false;
        appContent.hidden = false;
        userName.textContent = `Вы вошли как: ${user.name}`;
        onAuthenticated();
    }
    function showAuth() {
        authSection.hidden = false;
        userPanel.hidden = true;
        appContent.hidden = true;
    }
    showLogin.addEventListener("click", () => {
        loginForm.hidden = false;
        registerForm.hidden = true;
        showLogin.classList.add("active");
        showRegister.classList.remove("active");
    });
    showRegister.addEventListener("click", () => {
        loginForm.hidden = true;
        registerForm.hidden = false;
        showLogin.classList.remove("active");
        showRegister.classList.add("active");
    });
    loginForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const formData = new FormData(loginForm);
        const email = String(formData.get("email") ?? "").trim();
        const password = String(formData.get("password") ?? "");
        void login(email, password)
            .then((user) => {
            loginMessage.textContent = "";
            loginForm.reset();
            showUser(user);
        })
            .catch((error) => {
            loginMessage.textContent = error instanceof Error
                ? error.message
                : "Ошибка входа.";
        });
    });
    registerForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const formData = new FormData(registerForm);
        const name = String(formData.get("name") ?? "").trim();
        const email = String(formData.get("email") ?? "").trim();
        const password = String(formData.get("password") ?? "");
        void register(name, email, password)
            .then((user) => {
            registerMessage.textContent = "";
            registerForm.reset();
            showUser(user);
        })
            .catch((error) => {
            registerMessage.textContent = error instanceof Error
                ? error.message
                : "Ошибка регистрации.";
        });
    });
    logoutButton.addEventListener("click", () => {
        void logout()
            .then(showAuth)
            .catch((error) => {
            userName.textContent = error instanceof Error
                ? error.message
                : "Не удалось выйти.";
        });
    });
    void getCurrentUser()
        .then((user) => {
        if (user)
            showUser(user);
        else
            showAuth();
    })
        .catch(() => showAuth());
}
//# sourceMappingURL=auth.js.map