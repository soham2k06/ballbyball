import { cn } from "@/lib/utils";

import { DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

import TeamSelect from "./team-select";

interface StatsDrawerHeaderProps {
  runRate?: number;
  value: string;
  // eslint-disable-next-line no-unused-vars
  onChange: (id: string) => void;
  options: { id: string; name: string }[];
}

function StatsDrawerHeader({ runRate, value, onChange, options }: StatsDrawerHeaderProps) {
  return (
    <DrawerHeader className="relative mb-2 flex items-center justify-between gap-2 pb-4 pt-6">
      <DrawerTitle className="text-xl">
        <span className={cn({ "sr-only": !runRate })}>CRR: {runRate}</span>
      </DrawerTitle>
      <TeamSelect value={value} onChange={onChange} options={options} />
    </DrawerHeader>
  );
}

export default StatsDrawerHeader;
