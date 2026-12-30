import { cn } from "@/lib/utils";

/** 본문 폭 1160px과 좌우 여백을 정한다. */
export function Container({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[1196px] px-[18px] md:max-w-[1224px] md:px-8",
        className,
      )}
      {...props}
    />
  );
}
