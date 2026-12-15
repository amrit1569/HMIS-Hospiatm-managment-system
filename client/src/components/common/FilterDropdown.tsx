import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface FilterOption {
  label: string;
  value: string;
}

interface FilterDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
  placeholder?: string;
  allLabel?: string;
  className?: string;
}

export function FilterDropdown({
  value,
  onChange,
  options,
  placeholder = 'Filter',
  allLabel = 'All',
  className = 'w-full sm:w-[180px]',
}: FilterDropdownProps) {
  return (
    <Select value={value || 'ALL'} onValueChange={(val) => onChange(val === 'ALL' ? '' : val)}>
      <SelectTrigger className={`bg-card ${className}`} aria-label={placeholder}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value="ALL">{allLabel}</SelectItem>
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
