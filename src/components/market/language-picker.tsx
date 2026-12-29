import { Languages } from "lucide-react";
import { languages, selectLanguage, useLanguage, translate } from "@/lib/language";
export function LanguagePicker() {
  const current = useLanguage();
  return (
    <label className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground">
      <Languages aria-hidden="true" size={15} />
      <select
        className="cursor-pointer bg-background text-foreground"
        aria-label={translate("Language")}
        value={current}
        onChange={(event) => selectLanguage(event.target.value === "da" ? "da" : "en")}
      >
        <option value="da" lang="da">
          {languages.da}
        </option>
        <option value="en" lang="en">
          {languages.en}
        </option>
      </select>
    </label>
  );
}
