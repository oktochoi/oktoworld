export function EmptyState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  /** 다음에 할 수 있는 동작. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-start border-t border-ink py-7">
      <p className="text-lg font-bold leading-snug">{title}</p>
      <p className="mt-1 text-muted-foreground">{description}</p>
      {children && <div className="mt-4 flex flex-wrap gap-3">{children}</div>}
    </div>
  );
}
