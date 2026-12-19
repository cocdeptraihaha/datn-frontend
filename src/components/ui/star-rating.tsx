"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  readonly?: boolean;
}

export function StarRating({ value, onChange, readonly = false }: StarRatingProps) {
  const [hover, setHover] = useState<number>(0);

  return (
    <div className="flex items-center space-x-1">
      {[1, 2, 3, 4, 5].map((star) => {
        const active = readonly ? star <= value : star <= (hover || value);
        return (
          <button
            key={star}
            type="button"
            disabled={readonly}
            aria-label={
              readonly
                ? `Đánh giá ${value} trên 5 sao`
                : `Đánh giá ${star} sao`
            }
            className={cn(
              "focus:outline-none",
              readonly ? "cursor-default" : "cursor-pointer transition-colors"
            )}
            onClick={() => !readonly && onChange?.(star)}
            onMouseEnter={() => !readonly && setHover(star)}
            onMouseLeave={() => !readonly && setHover(0)}
          >
            <Star
              className={cn(
                "h-5 w-5",
                active ? "fill-yellow-400 text-yellow-400" : "fill-muted text-muted"
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
