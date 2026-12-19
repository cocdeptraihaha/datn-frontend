"use client";

import { Check } from "lucide-react";
import { WIZARD_STEPS, type WizardStep } from "./types";

export default function WizardSteps({ step }: { step: WizardStep }) {
  return (
    <div>
      <ol aria-label="Tiến trình tạo cửa hàng" className="flex items-center gap-1.5">
        {WIZARD_STEPS.map((item, index) => {
          const complete = index < step;
          const current = index === step;
          return (
            <li
              key={item.id}
              aria-current={current ? "step" : undefined}
              className="flex min-w-0 flex-1 items-center gap-1.5"
            >
              <span
                aria-hidden="true"
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                  complete || current
                    ? "bg-ml-ink text-white"
                    : "bg-ml-surface text-ml-slate"
                }`}
              >
                {complete ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <span
                className={`hidden min-w-0 truncate text-[11px] font-medium sm:inline sm:text-xs ${
                  current ? "text-ml-ink" : "text-ml-slate"
                }`}
              >
                {item.label}
                <span className="sr-only">
                  {complete ? " (đã hoàn tất)" : current ? " (hiện tại)" : ""}
                </span>
              </span>
              {index < WIZARD_STEPS.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={`ml-auto h-px min-w-2 flex-1 ${complete ? "bg-ml-ink" : "bg-ml-hairline"}`}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-xs font-medium text-ml-slate sm:hidden">
        Bước {step + 1}/{WIZARD_STEPS.length} · {WIZARD_STEPS[step].label}
      </p>
    </div>
  );
}
