import * as React from "react";

import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";

import { cn } from "@/lib/utils";

type WithClassName<P> = Omit<P, "className"> & { className?: string };

type SwipeDirection = NonNullable<DrawerPrimitive.Root.Props["swipeDirection"]>;

const DrawerDirectionContext = React.createContext<SwipeDirection>("down");

/** Bottom sheet by default; pass `swipeDirection="right"` for a side panel. */
function Drawer({
  swipeDirection = "down",
  ...props
}: DrawerPrimitive.Root.Props) {
  return (
    <DrawerDirectionContext.Provider value={swipeDirection}>
      <DrawerPrimitive.Root swipeDirection={swipeDirection} {...props} />
    </DrawerDirectionContext.Provider>
  );
}

// Plain classes (not data-variants) so a call site's className can override
// them, e.g. a wider side panel with `w-80`.
const directionClasses: Partial<Record<SwipeDirection, string>> = {
  down: "inset-x-0 bottom-0 mt-24 rounded-t-[10px] data-[ending-style]:[transform:translate3d(0,100%,0)] data-[starting-style]:[transform:translate3d(0,100%,0)]",
  right:
    "inset-y-0 right-0 ml-24 w-60 rounded-l-[10px] data-[ending-style]:[transform:translate3d(100%,0,0)] data-[starting-style]:[transform:translate3d(100%,0,0)]",
};

const DrawerTrigger = DrawerPrimitive.Trigger;

const DrawerPortal = DrawerPrimitive.Portal;

const DrawerClose = DrawerPrimitive.Close;

function DrawerOverlay({
  className,
  ...props
}: WithClassName<DrawerPrimitive.Backdrop.Props>) {
  return (
    <DrawerPrimitive.Backdrop
      data-slot="drawer-overlay"
      className={cn(
        // Fades with the swipe, and in/out with the drawer.
        "fixed inset-0 z-50 bg-black/80 transition-opacity [opacity:calc(1-var(--drawer-swipe-progress,0))] [transition-duration:450ms] [transition-timing-function:cubic-bezier(0.32,0.72,0,1)] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 data-[ending-style]:[transition-duration:calc(var(--drawer-swipe-strength,1)*400ms)]",
        className,
      )}
      {...props}
    />
  );
}

function DrawerContent({
  className,
  children,
  ...props
}: WithClassName<DrawerPrimitive.Popup.Props>) {
  const direction = React.useContext(DrawerDirectionContext);
  return (
    <DrawerPortal>
      <DrawerOverlay />
      <DrawerPrimitive.Viewport
        data-slot="drawer-viewport"
        className="fixed inset-0 z-50"
      >
        <DrawerPrimitive.Popup
          data-slot="drawer-content"
          className={cn(
            "fixed z-50 flex h-auto flex-col border bg-background outline-none",
            // Follow the finger while swiping, slide in/out otherwise.
            "transition-transform [transform:translate3d(var(--drawer-swipe-movement-x,0px),var(--drawer-swipe-movement-y,0px),0)] [transition-duration:450ms] [transition-timing-function:cubic-bezier(0.32,0.72,0,1)] data-[swiping]:[transition-duration:0ms] data-[ending-style]:[transition-duration:calc(var(--drawer-swipe-strength,1)*400ms)]",
            directionClasses[direction],
            className,
          )}
          {...props}
        >
          {direction === "down" && (
            <div
              aria-hidden
              className="mx-auto mt-4 h-2 w-[100px] shrink-0 rounded-full bg-muted"
            />
          )}
          <DrawerPrimitive.Content
            data-slot="drawer-body"
            className="flex min-h-0 flex-1 flex-col"
          >
            {children}
          </DrawerPrimitive.Content>
        </DrawerPrimitive.Popup>
      </DrawerPrimitive.Viewport>
    </DrawerPortal>
  );
}

const DrawerHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "mx-auto grid w-full max-w-7xl gap-1.5 text-center max-[1300px]:p-4 sm:text-left",
      className,
    )}
    {...props}
  />
);
DrawerHeader.displayName = "DrawerHeader";

const DrawerFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("mt-auto flex flex-col gap-2 p-4", className)}
    {...props}
  />
);
DrawerFooter.displayName = "DrawerFooter";

function DrawerTitle({
  className,
  ...props
}: WithClassName<DrawerPrimitive.Title.Props>) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn(
        "text-lg font-semibold leading-none tracking-tight",
        className,
      )}
      {...props}
    />
  );
}

function DrawerDescription({
  className,
  ...props
}: WithClassName<DrawerPrimitive.Description.Props>) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
};
