'use client';

import { memo } from 'react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';

type ThemeProviderProps = React.ComponentProps<typeof NextThemesProvider>;

// memo(() => true) prevents re-renders caused by prop changes (e.g. locale
// navigation changing children), which would make React 19 warn about the
// sync <script> next-themes injects. Internal state changes (user switching
// theme) still trigger re-renders because they bypass memo.
const ThemeProvider = memo(
  function ThemeProvider({ children, ...props }: ThemeProviderProps) {
    return (
      <NextThemesProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem
        disableTransitionOnChange
        {...props}
      >
        {children}
      </NextThemesProvider>
    );
  },
  () => true,
);

export { ThemeProvider };
