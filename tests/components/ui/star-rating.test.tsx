import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StarRating } from "@/components/ui/star-rating";

afterEach(cleanup);

describe("StarRating", () => {
  it("gives each interactive star button an indexed label and preserves selection", () => {
    const onChange = vi.fn();
    render(<StarRating value={2} onChange={onChange} />);

    const stars = screen.getAllByRole("button");
    expect(stars).toHaveLength(5);
    stars.forEach((button, index) => {
      expect(button.getAttribute("type")).toBe("button");
      expect(button.getAttribute("aria-label")).toBe(`Đánh giá ${index + 1} sao`);
    });

    fireEvent.click(screen.getByRole("button", { name: "Đánh giá 4 sao" }));
    expect(onChange).toHaveBeenCalledWith(4);
  });

  it("labels readonly stars with the rating value and keeps them disabled", () => {
    const onChange = vi.fn();
    render(<StarRating value={4} readonly onChange={onChange} />);

    const stars = screen.getAllByRole("button", {
      name: "Đánh giá 4 trên 5 sao",
    });
    expect(stars).toHaveLength(5);
    stars.forEach((star) => {
      expect((star as HTMLButtonElement).disabled).toBe(true);
    });

    fireEvent.click(stars[4]);
    expect(onChange).not.toHaveBeenCalled();
  });
});
