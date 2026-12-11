export interface AuthUser {
    id: number;
    name: string;
    email: string;
    created_at?: string;
}
export declare function register(name: string, email: string, password: string): Promise<AuthUser>;
export declare function login(email: string, password: string): Promise<AuthUser>;
export declare function getCurrentUser(): Promise<AuthUser | null>;
export declare function logout(): Promise<void>;
export declare function initAuth(onAuthenticated: () => void): void;
//# sourceMappingURL=auth.d.ts.map