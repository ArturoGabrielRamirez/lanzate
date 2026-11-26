"use client";

/**
 * DropDrawer — NOT part of the official shadcn/ui catalog.
 *
 * Community component by jiaweing (https://github.com/jiaweing/DropDrawer): a drop-in replacement for
 * shadcn's DropdownMenu that becomes a bottom sheet (vaul Drawer) on phones. It was added to the
 * project on 2025-10-12 (commit 4f532b929) and lives here because this is where the shadcn CLI
 * installs registry components. It is adapted: it uses the project's `useIsMobile` hook, and
 * `DropDrawerContent` takes `title` / `description` for the phone sheet and ignores the menu-only
 * `align` / `sideOffset` there. Re-installing it with the CLI would overwrite those changes.
 *
 * Use it through the project's own components when one fits (OptionSelect, NumberFieldUnitSelect,
 * EntityBanner); see agent-os/refactor-log.md.
 */

import { Slot } from "@radix-ui/react-slot";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import * as React from "react";

import { Button } from "@/features/global/components/button/button";
import { useIsInStorefront } from "@/features/global/hooks/use-is-in-storefront";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/features/shadcn/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/features/shadcn/components/ui/dropdown-menu";
import { cn } from "@/features/shadcn/utils/cn";

const DropDrawerContext = React.createContext<{ isMobile: boolean }>({
  isMobile: false,
});

// A DropDrawerLabel tells the phone sheet that it has its own visible title, so the sheet does not
// also render its screen-reader-only "Menu" (two titles for a screen reader).
const LabelPresenceContext = React.createContext<((present: boolean) => void) | null>(null);

const useDropDrawerContext = () => {
  const context = React.useContext(DropDrawerContext);
  if (!context) {
    throw new Error(
      "DropDrawer components cannot be rendered outside the DropDrawer Context"
    );
  }
  return context;
};

function DropDrawer({
  children,
  ...props
}:
  | React.ComponentProps<typeof Drawer>
  | React.ComponentProps<typeof DropdownMenu>) {
  const isMobile = useIsMobile();
  const DropdownComponent = isMobile ? Drawer : DropdownMenu;

  return (
    <DropDrawerContext.Provider value={{ isMobile }}>
      <DropdownComponent
        data-slot="drop-drawer"
        {...(isMobile && { autoFocus: true })}
        {...props}
      >
        {children}
      </DropdownComponent>
    </DropDrawerContext.Provider>
  );
}

function DropDrawerTrigger({
  className,
  children,
  ...props
}:
  | React.ComponentProps<typeof DrawerTrigger>
  | React.ComponentProps<typeof DropdownMenuTrigger>) {
  const { isMobile } = useDropDrawerContext();
  const TriggerComponent = isMobile ? DrawerTrigger : DropdownMenuTrigger;

  return (
    <TriggerComponent
      data-slot="drop-drawer-trigger"
      className={className}
      {...props}
    >
      {children}
    </TriggerComponent>
  );
}

function DropDrawerContent({
  className,
  children,
  title,
  description,
  ...props
}: (
  | React.ComponentProps<typeof DrawerContent>
  | React.ComponentProps<typeof DropdownMenuContent>
) & {
  /** Heading of the bottom sheet on phones (the desktop menu has none). Without it the sheet keeps a screen-reader-only "Menu". */
  title?: string;
  /** Line under the heading of the bottom sheet on phones. */
  description?: string;
}) {
  const { isMobile } = useDropDrawerContext();
  const [hasLabel, setHasLabel] = React.useState(false);
  const [activeSubmenu, setActiveSubmenu] = React.useState<string | null>(null);
  const [submenuTitle, setSubmenuTitle] = React.useState<string | null>(null);
  const [submenuStack, setSubmenuStack] = React.useState<
    { id: string; title: string }[]
  >([]);
  // Add animation direction state
  const [animationDirection, setAnimationDirection] = React.useState<
    "forward" | "backward"
  >("forward");

  // Use state instead of ref to store submenu content (avoids ref access during render)
  const [submenuContentMap, setSubmenuContentMap] = React.useState<Map<string, React.ReactNode[]>>(
    new Map()
  );

  // Function to navigate to a submenu
  const navigateToSubmenu = React.useCallback((id: string, title: string) => {
    // Set animation direction to forward when navigating to a submenu
    setAnimationDirection("forward");
    setActiveSubmenu(id);
    setSubmenuTitle(title);
    setSubmenuStack((prev) => [...prev, { id, title }]);
  }, []);

  // Function to go back to previous menu
  const goBack = React.useCallback(() => {
    // Set animation direction to backward when going back
    setAnimationDirection("backward");

    if (submenuStack.length <= 1) {
      // If we're at the first level, go back to main menu
      setActiveSubmenu(null);
      setSubmenuTitle(null);
      setSubmenuStack([]);
    } else {
      // Go back to previous submenu
      const newStack = [...submenuStack];
      newStack.pop(); // Remove current
      const previous = newStack[newStack.length - 1];
      setActiveSubmenu(previous.id);
      setSubmenuTitle(previous.title);
      setSubmenuStack(newStack);
    }
  }, [submenuStack]);

  // Function to register submenu content
  const registerSubmenuContent = React.useCallback(
    (id: string, content: React.ReactNode[]) => {
      setSubmenuContentMap((prev) => {
        const newMap = new Map(prev);
        newMap.set(id, content);
        return newMap;
      });
    },
    []
  );

  // Function to extract submenu content
  const extractSubmenuContent = React.useCallback(
    (elements: React.ReactNode, targetId: string): React.ReactNode[] => {
      const result: React.ReactNode[] = [];

      // Recursive function to search through all children
      const findSubmenuContent = (node: React.ReactNode) => {
        // Skip if not a valid element
        if (!React.isValidElement(node)) return;

        const element = node as React.ReactElement;
        // Use a more specific type to avoid 'any'
        const props = element.props as {
          id?: string;
          "data-submenu-id"?: string;
          children?: React.ReactNode;
        };

        // Check if this is a DropDrawerSub
        if (element.type === DropDrawerSub) {
          // Get all possible ID values
          const elementId = props.id;
          const dataSubmenuId = props["data-submenu-id"];

          // If this is the submenu we're looking for
          if (elementId === targetId || dataSubmenuId === targetId) {
            // Find the SubContent within this Sub
            if (props.children) {
              React.Children.forEach(props.children, (child) => {
                if (
                  React.isValidElement(child) &&
                  child.type === DropDrawerSubContent
                ) {
                  // Add all children of the SubContent to the result
                  const subContentProps = child.props as {
                    children?: React.ReactNode;
                  };
                  if (subContentProps.children) {
                    React.Children.forEach(
                      subContentProps.children,
                      (contentChild) => {
                        result.push(contentChild);
                      }
                    );
                  }
                }
              });
            }
            return; // Found what we needed, no need to search deeper
          }
        }

        // If this element has children, search through them
        if (props.children) {
          if (Array.isArray(props.children)) {
            props.children.forEach((child: React.ReactNode) =>
              findSubmenuContent(child)
            );
          } else {
            findSubmenuContent(props.children);
          }
        }
      };

      // Start the search from the root elements
      if (Array.isArray(elements)) {
        elements.forEach((child) => findSubmenuContent(child));
      } else {
        findSubmenuContent(elements);
      }

      return result;
    },
    []
  );

  // Pre-process submenu content when activeSubmenu changes
  // This ensures we don't access refs during render
  React.useEffect(() => {
    if (activeSubmenu && !submenuContentMap.has(activeSubmenu)) {
      const submenuContent = extractSubmenuContent(children, activeSubmenu);
      if (submenuContent.length > 0) {
        setSubmenuContentMap((prev) => {
          const newMap = new Map(prev);
          newMap.set(activeSubmenu, submenuContent);
          return newMap;
        });
      }
    }
  }, [activeSubmenu, children, extractSubmenuContent, submenuContentMap]);

  // Get submenu content from state (safe to use during render since it's state, not ref)
  const getSubmenuContent = React.useCallback(
    (id: string) => {
      return submenuContentMap.get(id || "") || [];
    },
    [submenuContentMap]
  );

  // Animation variants for Framer Motion
  const variants = {
    enter: (direction: "forward" | "backward") => ({
      x: direction === "forward" ? "100%" : "-100%",
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
    },
    exit: (direction: "forward" | "backward") => ({
      x: direction === "forward" ? "-100%" : "100%",
      opacity: 0,
    }),
  };

  // Animation transition
  const transition = {
    duration: 0.3,
    ease: [0.25, 0.1, 0.25, 1.0] as const, // cubic-bezier easing
  };

  if (isMobile) {
    // The menu-only positioning props (`align`, `sideOffset`) mean nothing on the bottom sheet.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { align, sideOffset, ...sheetProps } = props as React.ComponentProps<typeof DropdownMenuContent>;
    return (
      <SubmenuContext.Provider
        value={{
          activeSubmenu,
          setActiveSubmenu: (id) => {
            if (id === null) {
              setActiveSubmenu(null);
              setSubmenuTitle(null);
              setSubmenuStack([]);
            }
          },
          submenuTitle,
          setSubmenuTitle,
          navigateToSubmenu,
          registerSubmenuContent,
        }}
      >
        <DrawerContent
          data-slot="drop-drawer-content"
          className={cn("bg-card", className)}
          {...sheetProps}
        >
          <LabelPresenceContext.Provider value={setHasLabel}>
          {activeSubmenu ? (
            <>
              {/* Title centered like every other sheet; the back button sits at the left edge */}
              <DrawerHeader>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  rounded
                  onClick={goBack}
                  aria-label="Back"
                  className="absolute left-4 top-1/2 -translate-y-1/2"
                >
                  <ChevronLeftIcon />
                </Button>
                <DrawerTitle className="px-8">{submenuTitle || "Submenu"}</DrawerTitle>
              </DrawerHeader>
              <div className="flex-1 relative overflow-y-auto max-h-[70dvh]">
                {/* Use AnimatePresence to handle exit animations */}
                <AnimatePresence
                  initial={false}
                  mode="wait"
                  custom={animationDirection}
                >
                  <motion.div
                    key={activeSubmenu || "main"}
                    custom={animationDirection}
                    variants={variants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={transition}
                    className="pb-6 space-y-1.5 w-full h-full"
                  >
                    {activeSubmenu
                      ? getSubmenuContent(activeSubmenu)
                      : children}
                  </motion.div>
                </AnimatePresence>
              </div>
            </>
          ) : (
            <>
              {(title || !hasLabel) && (
                <DrawerHeader className={title ? "mb-1 border-b border-border pb-3" : "sr-only"}>
                  <DrawerTitle>{title ?? "Menu"}</DrawerTitle>
                  {title && description && <DrawerDescription>{description}</DrawerDescription>}
                </DrawerHeader>
              )}
              <div className="overflow-y-auto max-h-[70dvh]">
                <AnimatePresence
                  initial={false}
                  mode="wait"
                  custom={animationDirection}
                >
                  <motion.div
                    key="main-menu"
                    custom={animationDirection}
                    variants={variants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={transition}
                    className="pb-6 space-y-1.5 w-full"
                  >
                    {children}
                  </motion.div>
                </AnimatePresence>
              </div>
            </>
          )}
          </LabelPresenceContext.Provider>
        </DrawerContent>
      </SubmenuContext.Provider>
    );
  }

  return (
    <SubmenuContext.Provider
      value={{
        activeSubmenu,
        setActiveSubmenu,
        submenuTitle,
        setSubmenuTitle,
        registerSubmenuContent,
      }}
    >
      <DropdownMenuContent
        data-slot="drop-drawer-content"
        align="end"
        sideOffset={4}
        className={cn(
          "max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-[220px] overflow-y-auto bg-card shadow-sm",
          className
        )}
        {...props}
      >
        {children}
      </DropdownMenuContent>
    </SubmenuContext.Provider>
  );
}

function DropDrawerItem({
  className,
  children,
  onSelect,
  onClick,
  icon,
  variant = "default",
  inset,
  disabled,
  asChild,
  ...props
}: React.ComponentProps<typeof DropdownMenuItem> & {
  icon?: React.ReactNode;
}) {
  const { isMobile } = useDropDrawerContext();

  if (isMobile) {
    const handleClick = (e: React.MouseEvent<HTMLElement>) => {
      if (disabled) return;
      if (onClick) onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
      if (onSelect) onSelect(e as unknown as Event);
    };

    const sharedProps = {
      "data-slot": "drop-drawer-item",
      "data-variant": variant,
      "data-inset": inset,
      "data-disabled": disabled,
      className: cn(
        "flex cursor-pointer items-center px-4 py-4 border-b border-border last:border-b-0 active:bg-muted transition-colors",
        !asChild && "justify-between",
        inset && "pl-8",
        variant === "destructive" && "text-destructive dark:text-destructive",
        disabled && "pointer-events-none opacity-50",
        className
      ),
      onClick: handleClick,
      "aria-disabled": disabled,
      ...props,
    } as const;

    const content = asChild ? (
      <Slot {...sharedProps}>{children}</Slot>
    ) : (
      <div {...sharedProps}>
        <div className="flex items-center gap-2">{children}</div>
        {icon && <div className="flex-shrink-0">{icon}</div>}
      </div>
    );

    // Check if this is inside a submenu
    const isInSubmenu =
      (props as Record<string, unknown>)["data-parent-submenu-id"] ||
      (props as Record<string, unknown>)["data-parent-submenu"];

    if (isInSubmenu) {
      return content;
    }

    return <DrawerClose asChild>{content}</DrawerClose>;
  }

  return (
    <DropdownMenuItem
      data-slot="drop-drawer-item"
      data-variant={variant}
      data-inset={inset}
      className={className}
      onSelect={onSelect}
      onClick={onClick as React.MouseEventHandler<HTMLElement>}
      variant={variant}
      inset={inset}
      disabled={disabled}
      asChild={asChild}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex items-center gap-2">{children}</div>
          {icon && <div className="flex items-center shrink-0">{icon}</div>}
        </div>
      )}
    </DropdownMenuItem>
  );
}

function DropDrawerSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuSeparator>) {
  const { isMobile } = useDropDrawerContext();

  // For mobile, render a simple divider
  if (isMobile) {
    return null;
  }

  // For desktop, use the standard dropdown separator
  return (
    <DropdownMenuSeparator
      data-slot="drop-drawer-separator"
      className={className}
      {...props}
    />
  );
}

/**
 * Heading of the menu: the title (children) and an optional `description` under it.
 * Phone sheet: the standard centered title block (like every other sheet). Menu: the title in
 * mono and the description in small muted text.
 * Pass plain text: a custom layout inside (`flex-col`, `Typography`, which defaults to `text-left`)
 * breaks the centering.
 */
function DropDrawerLabel({
  className,
  children,
  description,
  ...props
}: (
  | React.ComponentProps<typeof DropdownMenuLabel>
  | React.ComponentProps<typeof DrawerTitle>
) & { description?: React.ReactNode }) {
  const { isMobile } = useDropDrawerContext();
  const inStorefront = useIsInStorefront();
  const setLabelPresent = React.useContext(LabelPresenceContext);
  React.useEffect(() => {
    if (!isMobile || inStorefront || !setLabelPresent) return;
    setLabelPresent(true);
    return () => setLabelPresent(false);
  }, [isMobile, inStorefront, setLabelPresent]);

  if (isMobile && inStorefront) {
    // Public store: the original look (features/storefront is not touched)
    return (
      <DrawerHeader className="p-0 border-b border-border pb-2 mb-1">
        <DrawerTitle
          data-slot="drop-drawer-label"
          className={cn(
            "px-4 py-2 text-sm font-medium text-muted-foreground",
            className
          )}
          {...props}
        >
          {children}
        </DrawerTitle>
      </DrawerHeader>
    );
  }

  if (isMobile) {
    return (
      <DrawerHeader className="mb-1 border-b border-border pb-3">
        <DrawerTitle data-slot="drop-drawer-label" className={className} {...props}>
          {children}
        </DrawerTitle>
        {description && <DrawerDescription>{description}</DrawerDescription>}
      </DrawerHeader>
    );
  }

  return (
    <DropdownMenuLabel
      data-slot="drop-drawer-label"
      className={cn(description && "flex flex-col gap-0.5", className)}
      {...props}
    >
      {description ? (
        <>
          <span className="font-mono text-lg font-semibold leading-tight">{children}</span>
          <span className="font-mono text-xs font-normal text-muted-foreground">{description}</span>
        </>
      ) : (
        children
      )}
    </DropdownMenuLabel>
  );
}

function DropDrawerFooter({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerFooter> | React.ComponentProps<"div">) {
  const { isMobile } = useDropDrawerContext();

  if (isMobile) {
    return (
      <DrawerFooter
        data-slot="drop-drawer-footer"
        className={cn("p-4", className)}
        {...props}
      >
        {children}
      </DrawerFooter>
    );
  }

  // No direct equivalent in DropdownMenu, so we'll just render a div
  return (
    <div
      data-slot="drop-drawer-footer"
      className={cn("p-2", className)}
      {...props}
    >
      {children}
    </div>
  );
}

function DropDrawerGroup({
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  children: React.ReactNode;
}) {
  const { isMobile } = useDropDrawerContext();

  if (isMobile) {
    // Items supply their own border-b divider now, so the group is just a
    // logical/spacing wrapper — no extra background, no manual separators.
    return (
      <DropDrawerGroupContext.Provider value={true}>
        <div
          data-drop-drawer-group
          data-slot="drop-drawer-group"
          role="group"
          className={cn("my-1", className)}
          {...props}
        >
          {children}
        </div>
      </DropDrawerGroupContext.Provider>
    );
  }

  // On desktop, use a div with proper role and attributes
  return (
    <div
      data-drop-drawer-group
      data-slot="drop-drawer-group"
      role="group"
      className={className}
      {...props}
    >
      {children}
    </div>
  );
}

// Context for communicating group membership to items without DOM traversal
const DropDrawerGroupContext = React.createContext(false);

// Context for managing submenu state on mobile
interface SubmenuContextType {
  activeSubmenu: string | null;
  setActiveSubmenu: (id: string | null) => void;
  submenuTitle: string | null;
  setSubmenuTitle: (title: string | null) => void;
  navigateToSubmenu?: (id: string, title: string) => void;
  registerSubmenuContent?: (id: string, content: React.ReactNode[]) => void;
}

const SubmenuContext = React.createContext<SubmenuContextType>({
  activeSubmenu: null,
  setActiveSubmenu: () => { },
  submenuTitle: null,
  setSubmenuTitle: () => { },
  navigateToSubmenu: undefined,
  registerSubmenuContent: undefined,
});

// Submenu components
// Counter for generating simple numeric IDs
let submenuIdCounter = 0;

function DropDrawerSub({
  children,
  id,
  ...props
}: React.ComponentProps<typeof DropdownMenuSub> & {
  id?: string;
}) {
  const { isMobile } = useDropDrawerContext();
  const { registerSubmenuContent } = React.useContext(SubmenuContext);

  // Generate a simple numeric ID instead of using React.useId()
  const [generatedId] = React.useState(() => `submenu-${submenuIdCounter++}`);
  const submenuId = id || generatedId;

  // Extract submenu content to register with parent
  React.useEffect(() => {
    if (!registerSubmenuContent) return;

    // Find the SubContent within this Sub
    const contentItems: React.ReactNode[] = [];
    React.Children.forEach(children, (child) => {
      if (React.isValidElement(child) && child.type === DropDrawerSubContent) {
        // Add all children of the SubContent to the result
        React.Children.forEach(
          (child.props as { children?: React.ReactNode }).children,
          (contentChild) => {
            contentItems.push(contentChild);
          }
        );
      }
    });

    // Register the content with the parent
    if (contentItems.length > 0) {
      registerSubmenuContent(submenuId, contentItems);
    }
  }, [children, registerSubmenuContent, submenuId]);

  if (isMobile) {
    // For mobile, we'll use the context to manage submenu state
    // Process children to pass the submenu ID to the trigger and content
    const processedChildren = React.Children.map(children, (child) => {
      if (!React.isValidElement(child)) return child;

      if (child.type === DropDrawerSubTrigger) {
        return React.cloneElement(
          child as React.ReactElement,
          {
            ...(child.props as object),
            "data-parent-submenu-id": submenuId,
            "data-submenu-id": submenuId,
            // Use only data attributes, not custom props
            "data-parent-submenu": submenuId,
          } as React.HTMLAttributes<HTMLElement>
        );
      }

      if (child.type === DropDrawerSubContent) {
        return React.cloneElement(
          child as React.ReactElement,
          {
            ...(child.props as object),
            "data-parent-submenu-id": submenuId,
            "data-submenu-id": submenuId,
            // Use only data attributes, not custom props
            "data-parent-submenu": submenuId,
          } as React.HTMLAttributes<HTMLElement>
        );
      }

      return child;
    });

    return (
      <div
        data-slot="drop-drawer-sub"
        data-submenu-id={submenuId}
        id={submenuId}
      >
        {processedChildren}
      </div>
    );
  }

  // For desktop, pass the generated ID to the DropdownMenuSub
  return (
    <DropdownMenuSub
      data-slot="drop-drawer-sub"
      data-submenu-id={submenuId}
      // Don't pass id to DropdownMenuSub as it doesn't accept this prop
      {...props}
    >
      {children}
    </DropdownMenuSub>
  );
}

function DropDrawerSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuSubTrigger> & {
  icon?: React.ReactNode;
}) {
  const { isMobile } = useDropDrawerContext();
  const { navigateToSubmenu } = React.useContext(SubmenuContext);

  if (isMobile) {
    // Find the parent submenu ID
    const handleClick = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();

      // Get the closest parent with data-submenu-id attribute
      const element = e.currentTarget as HTMLElement;
      let submenuId: string | null = null;

      // First check if the element itself has the data attribute
      if (element.closest("[data-submenu-id]")) {
        const closestElement = element.closest("[data-submenu-id]");
        const id = closestElement?.getAttribute("data-submenu-id");
        if (id) {
          submenuId = id;
        }
      }

      // If not found, try props
      if (!submenuId) {
        submenuId =
          ((props as Record<string, unknown>)[
            "data-parent-submenu-id"
          ] as string) ||
          ((props as Record<string, unknown>)["data-parent-submenu"] as string);
      }

      if (!submenuId) {
        return;
      }

      // Get the title
      const title = typeof children === "string" ? children : "Submenu";

      // Navigate to the submenu
      if (navigateToSubmenu) {
        navigateToSubmenu(submenuId, title);
      }
    };

    // Combine onClick handlers
    const combinedOnClick = (e: React.MouseEvent) => {
      // Call the original onClick if provided
      const typedProps = props as Record<string, unknown>;
      if (typedProps.onClick) {
        const originalOnClick =
          typedProps.onClick as React.MouseEventHandler<HTMLDivElement>;
        originalOnClick(e as React.MouseEvent<HTMLDivElement>);
      }

      // Call our navigation handler
      handleClick(e);
    };

    // Remove onClick from props to avoid duplicate handlers
    const { ...restProps } = props as Record<string, unknown>;

    // Don't wrap in DrawerClose for submenu triggers
    return (
      <div
        data-slot="drop-drawer-sub-trigger"
        data-inset={inset}
        className={cn(
          "flex cursor-pointer items-center justify-between px-4 py-4 border-b border-border last:border-b-0 active:bg-muted transition-colors",
          inset && "pl-8",
          className
        )}
        onClick={combinedOnClick}
        {...restProps}
      >
        <div className="flex items-center gap-2">{children}</div>
        <ChevronRightIcon className="h-5 w-5" />
      </div>
    );
  }

  return (
    <DropdownMenuSubTrigger
      data-slot="drop-drawer-sub-trigger"
      data-inset={inset}
      className={className}
      inset={inset}
      {...props}
    >
      {children}
    </DropdownMenuSubTrigger>
  );
}

function DropDrawerSubContent({
  className,
  sideOffset = 4,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuSubContent>) {
  const { isMobile } = useDropDrawerContext();

  if (isMobile) {
    // For mobile, we don't render the content directly
    // It will be rendered by the DropDrawerContent component when active
    return null;
  }

  return (
    <DropdownMenuSubContent
      data-slot="drop-drawer-sub-content"
      sideOffset={sideOffset}
      className={cn(
        "z-50 min-w-[8rem] overflow-hidden rounded-md border bg-card p-1 shadow-sm",
        className
      )}
      {...props}
    >
      {children}
    </DropdownMenuSubContent>
  );
}

export {
  DropDrawer,
  DropDrawerContent,
  DropDrawerFooter,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerSeparator,
  DropDrawerSub,
  DropDrawerSubContent,
  DropDrawerSubTrigger,
  DropDrawerTrigger,
};
