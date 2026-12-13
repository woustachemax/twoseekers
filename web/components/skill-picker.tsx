"use client";

import { useState } from "react";
import { LayoutGroup } from "motion/react";
import {
  MAX_SKILLS,
  isFamilySkill,
  resolveSkillInput,
  skillLabel,
  skillOptionsFor,
  type SkillScope,
} from "@two-seekers/shared";
import { Chip } from "./chip";
import { RollingNumber } from "./numbers";
import { field } from "./ui";

type SkillPickerProps = {
  scope: SkillScope;
  value: string[];
  onChange: (next: string[]) => void;
};

export function SkillPicker({ scope, value, onChange }: SkillPickerProps) {
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const full = value.length >= MAX_SKILLS;
  const customUsed = value.some((v) => !isFamilySkill(scope, v));
  const q = query.trim().toLowerCase();
  const options = skillOptionsFor(scope);
  const matches = options.filter((s) => !value.includes(s.id) && (!q || s.label.toLowerCase().includes(q)));
  const exact = options.some((s) => s.label.toLowerCase() === q);
  const canAddCustom = q.length > 0 && !exact && !customUsed && !full;

  const toggle = (id: string) => {
    setError(null);
    if (value.includes(id)) onChange(value.filter((v) => v !== id));
    else if (!full) onChange([...value, id]);
  };

  const addCustom = () => {
    const result = resolveSkillInput(query, scope);
    if (!result.ok) return setError(result.error);
    if (value.includes(result.value)) return setError("Already added");
    if (result.custom && customUsed) return setError("You can add one custom skill");
    onChange([...value, result.value]);
    setQuery("");
    setError(null);
  };

  return (
    <LayoutGroup>
      <div className="flex flex-col gap-5">
        <div className="flex min-h-11 flex-wrap items-center gap-2">
          {value.map((id) => (
            <Chip
              key={id}
              layoutId={`skill-${id}`}
              label={`${skillLabel(id)}${isFamilySkill(scope, id) ? "" : " (custom)"}`}
              selected
              removable
              onClick={() => toggle(id)}
            />
          ))}
          <span className="ml-auto text-sm text-subtle">
            <RollingNumber value={value.length} /> of {MAX_SKILLS}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (matches.length === 1) {
                toggle(matches[0].id);
                setQuery("");
              } else if (canAddCustom) addCustom();
            }}
            placeholder={full ? `You picked ${MAX_SKILLS}. Remove one to change.` : "Search skills or type your own"}
            disabled={full}
            aria-label="Search skills"
            className={`${field} disabled:opacity-50`}
          />
          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
        <div className="flex max-h-72 flex-wrap gap-2 overflow-y-auto p-0.5">
          {matches.map((s) => (
            <Chip key={s.id} layoutId={`skill-${s.id}`} label={s.label} disabled={full} onClick={() => toggle(s.id)} />
          ))}
          {canAddCustom && (
            <button
              type="button"
              onClick={addCustom}
              className="press rounded-control border border-dashed border-line-strong px-4 py-2 text-sm text-fg"
            >
              + Add “{query.trim().toLowerCase().replace(/\s+/g, " ")}” as your own skill
            </button>
          )}
          {q && matches.length === 0 && !canAddCustom && (
            <p className="text-sm text-subtle">
              {customUsed ? "No tags match. You already added your own skill." : `No tags match “${query}”.`}
            </p>
          )}
        </div>
      </div>
    </LayoutGroup>
  );
}
