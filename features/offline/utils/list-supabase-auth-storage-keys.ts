function isSupabaseAuthName(name: string): boolean {
  return /^sb-.+-auth-token(?:\.\d+)?$/.test(name) || /^sb-.+-code-verifier$/.test(name)
}

export function listSupabaseAuthStorageKeys(): string[] {
  const keys: string[] = []

  if (typeof localStorage !== 'undefined') {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (key && isSupabaseAuthName(key)) {
        keys.push(key)
      }
    }
  }

  return keys
}
