import Icon from "@/components/shared/Icon";
import { AiSpendMeterProps } from "@/types/ai";
import { cn } from "@/lib/utils";
import { AiLimitLevel, IconName } from "@/utils/enum";

// A month's AI spend against its allowance or cap: violet while within it,
// amber from the warning level, red once reached, with the message in words.
export default function AiSpendMeter({ label, percent, level, message }: AiSpendMeterProps) {
  const filled = Math.min(100, percent);
  return (
    <>
      <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={filled} aria-valuetext={`${percent}%`} className="h-3 overflow-hidden rounded-full bg-cf1f5f9">
        <div
          className={cn("h-full rounded-full", level === AiLimitLevel.Reached ? "bg-cb42318" : level === AiLimitLevel.Warning ? "bg-ca24b0b" : "bg-c5b21b6")}
          style={{ width: `${filled}%` }}
        />
      </div>
      {level === AiLimitLevel.Ok ? (
        <p className="text-c14 text-c334155">{message}</p>
      ) : (
        <p
          role="status"
          className={cn(
            "flex gap-2 rounded-c12 border px-4 py-3 text-c14 font-inter-500",
            level === AiLimitLevel.Warning ? "border-cf3d58a bg-cfff6df text-c7a4a04" : "border-cb42318/30 bg-cfdeceb text-cb42318"
          )}
        >
          <Icon name={IconName.Alert} className="mt-0.5 size-4" />
          {message}
        </p>
      )}
    </>
  );
}
