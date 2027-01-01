import { cn } from "@/lib/utils";

import { TabsList, TabsTrigger } from "@/components/ui/tabs";

/** Underlined tabs, spread over the width on phones. Goes inside `Tabs`. */
function TabBar({
  tabs,
  className,
}: {
  tabs: readonly { id: string; label: string }[];
  className?: string;
}) {
  return (
    <TabsList
      className={cn(
        "flex h-auto w-full justify-start overflow-x-auto overflow-y-hidden rounded-none bg-transparent p-0 [scrollbar-width:none]",
        className,
      )}
    >
      {tabs.map((t) => (
        <TabsTrigger
          key={t.id}
          value={t.id}
          className="h-11 flex-1 rounded-none border-b-2 border-transparent px-2 focus-visible:ring-inset focus-visible:ring-offset-0 data-[active]:border-primary data-[active]:bg-transparent data-[active]:font-semibold data-[active]:text-primary data-[active]:shadow-none sm:flex-none sm:px-5"
        >
          {t.label}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}

export default TabBar;
