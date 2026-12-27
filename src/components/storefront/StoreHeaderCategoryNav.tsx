"use client";

import { useRef, useState, type PointerEvent } from "react";

interface StoreHeaderCategoryNavProps {
  categories: Array<{ id: number; name: string; slug: string }>;
  selectedCategory: string;
  onSelectCategory?: (slug: string) => void;
}

const DRAG_THRESHOLD = 6;

type MouseDrag = {
  pointerId: number;
  startX: number;
  startY: number;
  startScroll: number;
  moved: boolean;
};

export default function StoreHeaderCategoryNav({
  categories,
  selectedCategory,
  onSelectCategory,
}: StoreHeaderCategoryNavProps) {
  const dragRef = useRef<MouseDrag | null>(null);
  const suppressClickRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  const endDrag = (event: PointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    const nav = event.currentTarget;
    if (nav.hasPointerCapture?.(event.pointerId)) {
      nav.releasePointerCapture(event.pointerId);
    }
  };

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClickRef.current = false;
    const nav = event.currentTarget;
    // Leave touch swipes and the native scrollbar to the browser.
    if (event.pointerType !== "mouse" || nav.scrollWidth <= nav.clientWidth) return;
    const bottom = nav.getBoundingClientRect().top + nav.clientTop + nav.clientHeight;
    if (event.clientY >= bottom) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startScroll: nav.scrollLeft,
      moved: false,
    };
  };

  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!(event.buttons & 1)) {
      endDrag(event);
      return;
    }
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.abs(deltaX) < DRAG_THRESHOLD) return;
      if (Math.abs(deltaX) <= Math.abs(deltaY)) return;
      drag.moved = true;
      suppressClickRef.current = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      setDragging(true);
    }
    event.preventDefault();
    event.currentTarget.scrollLeft = drag.startScroll - deltaX;
  };

  if (categories.length === 0) {
    return null;
  }

  const allSelected = selectedCategory === "all";

  return (
    <nav
      aria-label="Danh mục sản phẩm"
      data-dragging={dragging ? "true" : undefined}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onPointerLeave={(event) => {
        if (!dragRef.current?.moved) endDrag(event);
      }}
      onClickCapture={(event) => {
        // A mouse click after a drag must not open a category. Keyboard
        // activation has detail=0 and remains available.
        if (suppressClickRef.current && event.detail > 0) {
          suppressClickRef.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      className="sf-category-scroll flex min-w-0 max-w-full cursor-grab select-none items-center gap-2 overflow-x-auto overscroll-x-contain whitespace-nowrap px-0.5 pt-0.5 pb-1.5"
    >
      <button
        type="button"
        aria-current={allSelected ? "page" : undefined}
        onClick={() => onSelectCategory?.("")}
        className={`shrink-0 max-sm:min-h-11 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
          allSelected
            ? "bg-tenant-primary text-tenant-primary-foreground shadow-sm shadow-tenant-primary/25"
            : "bg-tenant-background text-tenant-foreground/70 hover:bg-tenant-primary hover:text-tenant-primary-foreground"
        }`}
      >
        Tất cả
      </button>
      {categories.map((cat) => (
        <button
          key={cat.id}
          type="button"
          aria-current={selectedCategory === cat.slug ? "page" : undefined}
          onClick={() => onSelectCategory?.(cat.slug)}
          className={`shrink-0 max-sm:min-h-11 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary ${
            selectedCategory === cat.slug
              ? "bg-tenant-primary text-tenant-primary-foreground shadow-sm shadow-tenant-primary/25"
              : "bg-tenant-background text-tenant-foreground/70 hover:bg-tenant-primary hover:text-tenant-primary-foreground"
          }`}
        >
          {cat.name}
        </button>
      ))}
    </nav>
  );
}
