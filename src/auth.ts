export interface AuthUser {
    id: number;
    name: string;
    email: string;
    created_at?: string;
}

const AUTH_URL = "http://localhost:3001/api/auth";

async function authRequest(
    url: string,
    options: RequestInit = {}
): Promise<{ user?: AuthUser; message?: string }> {
    const response = await fetch(url, {
        ...options,
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            ...(options.headers ?? {})
        }
    });
    const data = await response.json().catch(() => ({})) as
        | { user?: AuthUser; message?: string; error?: string };
    if (!response.ok) {
        throw new Error(data.error ?? "Ошибка авторизации.");
    }
    return data;
}

export async function register(
    name: string,
    email: string,
    password: string
): Promise<AuthUser> {
    const data = await authRequest(`${AUTH_URL}/register`, {
        method: "POST",
        body: JSON.stringify({ name, email, password })
    });
    if (!data.user) throw new Error("Сервер не вернул пользователя.");
    return data.user;
}

export async function login(
    email: string,
    password: string
): Promise<AuthUser> {
    const data = await authRequest(`${AUTH_URL}/login`, {
        method: "POST",
        body: JSON.stringify({ email, password })
    });
    if (!data.user) throw new Error("Сервер не вернул пользователя.");
    return data.user;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
    try {
        const data = await authRequest(`${AUTH_URL}/me`);
        return data.user ?? null;
    } catch (error: unknown) {
        if (error instanceof Error && error.message.includes("Необходимо")) return null;
        throw error;
    }
}

export async function logout(): Promise<void> {
    await authRequest(`${AUTH_URL}/logout`, { method: "POST" });
}

export function initAuth(onAuthenticated: () => void): void {
    const authSection = document.querySelector<HTMLElement>("#auth-section")!;
    const appContent = document.querySelector<HTMLElement>("#app-content")!;
    const userPanel = document.querySelector<HTMLElement>("#user-panel")!;
    const userName = document.querySelector<HTMLElement>("#user-name")!;
    const loginForm = document.querySelector<HTMLFormElement>("#login-form")!;
    const registerForm = document.querySelector<HTMLFormElement>("#register-form")!;
    const loginMessage = document.querySelector<HTMLElement>("#login-message")!;
    const registerMessage = document.querySelector<HTMLElement>("#register-message")!;
    const showLogin = document.querySelector<HTMLButtonElement>("#show-login")!;
    const showRegister = document.querySelector<HTMLButtonElement>("#show-register")!;
    const logoutButton = document.querySelector<HTMLButtonElement>("#logout-button")!;

    function showUser(user: AuthUser): void {
        authSection.hidden = true;
        userPanel.hidden = false;
        appContent.hidden = false;
        userName.textContent = `Вы вошли как: ${user.name}`;
        onAuthenticated();
    }

    function showAuth(): void {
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
            .catch((error: unknown) => {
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
            .catch((error: unknown) => {
                registerMessage.textContent = error instanceof Error
                    ? error.message
                    : "Ошибка регистрации.";
            });
    });

    logoutButton.addEventListener("click", () => {
        void logout()
            .then(showAuth)
            .catch((error: unknown) => {
                userName.textContent = error instanceof Error
                    ? error.message
                    : "Не удалось выйти.";
            });
    });

    void getCurrentUser()
        .then((user) => {
            if (user) showUser(user);
            else showAuth();
        })
        .catch(() => showAuth());
}
