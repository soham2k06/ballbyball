import { Select } from "@/components/ui/select";

interface TeamSelectProps {
  /** Selected option id. */
  value: string;
  // eslint-disable-next-line no-unused-vars
  onChange: (id: string) => void;
  options: { id: string; name: string }[];
}

function TeamSelect({ value, onChange, options }: TeamSelectProps) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} className="w-fit">
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </Select>
  );
}

export default TeamSelect;
