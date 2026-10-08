const NEW_USER_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isNewUser(createdAt: Date): boolean {
    return Date.now() - createdAt.getTime() < NEW_USER_WINDOW_MS;
}
