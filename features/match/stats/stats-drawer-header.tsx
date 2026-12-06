import type { ReactNode } from "react";

import { DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

import TeamSelect from "./team-select";

interface StatsDrawerHeaderProps {
  title: string;
  description?: ReactNode;
  value: string;
  // eslint-disable-next-line no-unused-vars
  onChange: (id: string) => void;
  options: { id: string; name: string }[];
}

/** Title on the left, innings switch on the right. */
function StatsDrawerHeader({ title, description, value, onChange, options }: StatsDrawerHeaderProps) {
  return (
    <DrawerHeader className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 pb-3 pt-4 text-left">
      <div className="min-w-0 space-y-0.5">
        <DrawerTitle className="text-lg">{title}</DrawerTitle>
        {description && <DrawerDescription className="tabular-nums">{description}</DrawerDescription>}
      </div>
      <TeamSelect value={value} onChange={onChange} options={options} />
    </DrawerHeader>
  );
}

export default StatsDrawerHeader;
