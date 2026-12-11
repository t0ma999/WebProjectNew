import type { Recipe } from "./types.js";
export declare function identity<T>(value: T): T;
export declare function getProperty<T extends object, K extends keyof T>(object: T, key: K): T[K];
export declare function pair<T, U>(first: T, second: U): [T, U];
export type ApiResult<T, E = string> = {
    ok: true;
    data: T;
} | {
    ok: false;
    error: E;
};
export declare function updateById<T, Id>(items: T[], getId: (item: T) => Id, targetId: Id, update: (item: T) => T): T[];
export declare function groupBy<T>(items: T[], getKey: (item: T) => string): Record<string, T[]>;
export declare function groupRecipesByCategory(recipes: Recipe[]): Record<string, Recipe[]>;
//# sourceMappingURL=generics.d.ts.map