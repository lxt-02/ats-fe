export function SkillChips({ skills, max = skills.length }: { skills: string[]; max?: number }) {
  if (skills.length === 0) return <span className="text-sm text-muted-foreground">—</span>
  return (
    <ul className="flex flex-wrap gap-1.5">
      {skills.slice(0, max).map((skill) => (
        <li key={skill} className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
          {skill}
        </li>
      ))}
      {skills.length > max && <li className="px-1 py-1 text-xs text-muted-foreground">+{skills.length - max} kỹ năng khác</li>}
    </ul>
  )
}
