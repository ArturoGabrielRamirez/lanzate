interface PrivateHeaderNavScrollContainerProps {
  children: React.ReactNode;
}

/**
 * Centers the nav bar on the page's standard wide container, bounded by a
 * pair of vertical rules at its edges — matching the technical-drawing grid
 * used across the public industrial pages. The solid fill itself lives on
 * PrivateHeaderShell's outer edge-to-edge header, not here.
 */
export function PrivateHeaderNavScrollContainer({
  children,
}: PrivateHeaderNavScrollContainerProps) {
  return (
    <nav className="w-full">
      <div className="container z-10 mx-auto grid h-16 grid-cols-[1fr_auto_auto] items-center border-x border-border px-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        {children}
      </div>
    </nav>
  );
}
