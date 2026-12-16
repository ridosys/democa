export function ProfileNavigation({
  sections,
}: {
  sections: Record<string, string>;
}) {
  return (
    <nav className="flex flex-wrap gap-1 border-b pb-2 print:hidden">
      {Object.entries(sections).map(([id, label]) => (
        <a
          key={id}
          href={"#" + id}
          className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
