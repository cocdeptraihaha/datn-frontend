import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import ProductDetailFallback from '@/app/(storefront)/[store]/products/[identifier]/ProductDetailFallback';
import { useAddCartItemMutation, useBuyNowCheckout, useCartQuery } from "@/features/cart/queries";
import { useProductQuery } from "@/features/catalog/queries";

const { pushMock, mutateAsyncMock, buyNowMock, tenantInfoMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  mutateAsyncMock: vi.fn(async () => undefined),
  buyNowMock: vi.fn(),
  tenantInfoMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/components/storefront/StoreHeader', () => ({ default: () => null }));
vi.mock('@/components/storefront/CartDrawer', () => ({ default: () => null }));
vi.mock('@/components/storefront/ProductReviews', () => ({ ProductReviews: () => null }));

vi.mock("@/features/catalog/queries", () => ({
  useProductQuery: vi.fn(),
  useTenantInfoQuery: (enabled?: boolean) => tenantInfoMock(enabled)
}));
vi.mock("@/features/cart/queries", () => ({
  useCartQuery: vi.fn(),
  useAddCartItemMutation: vi.fn(),
  useBuyNowCheckout: vi.fn()
}));

type Variant = {
  id: number;
  sku: string;
  price: number;
  stock_quantity: number;
  options_summary: Record<string, string>;
};

const variants: Variant[] = [
  {
    id: 11,
    sku: 'TEST-256-WHITE',
    price: 1000000,
    stock_quantity: 10,
    options_summary: { 'Dung lượng': '256 GB', 'Màu sắc': 'Trắng' },
  },
  {
    id: 12,
    sku: 'TEST-256-BLACK',
    price: 1100000,
    stock_quantity: 10,
    options_summary: { 'Dung lượng': '256 GB', 'Màu sắc': 'Đen' },
  },
  {
    id: 13,
    sku: 'TEST-512-WHITE',
    price: 1200000,
    stock_quantity: 10,
    options_summary: { 'Dung lượng': '512 GB', 'Màu sắc': 'Trắng' },
  },
];

const buildProduct = (items: Variant[]) => ({
  id: 1,
  name: 'Test phone',
  slug: 'test-phone',
  base_price: 1000000,
  thumbnail: { media: { url: '/test.jpg' } },
  variants: items,
});

const renderPageWithProduct = async (product: Record<string, unknown>) => {
  (useProductQuery as Mock).mockReturnValue({
    data: { data: product },
    isLoading: false,
  });
  (useCartQuery as Mock).mockReturnValue({ data: { data: { items: [] } } });
  (useAddCartItemMutation as Mock).mockReturnValue({
    isPending: false,
    mutateAsync: mutateAsyncMock,
  });
  (useBuyNowCheckout as Mock).mockReturnValue(buyNowMock);

  let result: ReturnType<typeof render> | undefined;
  await act(async () => {
    result = render(<ProductDetailFallback identifier="test-phone" />);
  });
  return result as ReturnType<typeof render>;
};

const renderPage = async (items: Variant[]) =>
  renderPageWithProduct(buildProduct(items) as unknown as Record<string, unknown>);

const byRole = (name: string) => screen.getByRole('button', { name });

describe('ProductDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tenantInfoMock.mockReset();
    tenantInfoMock.mockReturnValue({
      data: { data: { status: 'active', open_for_sales: true, notice: null } },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('chọn tổ hợp hợp lệ và chỉ thêm vào giỏ một lần', async () => {
    await renderPage(variants);
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    fireEvent.click(byRole('Đen'));
    expect(byRole('512 GB')).toHaveProperty('disabled', true);

    fireEvent.click(byRole('Thêm vào giỏ'));
    expect(mutateAsyncMock).toHaveBeenCalledTimes(1);
    expect(mutateAsyncMock).toHaveBeenCalledWith(expect.objectContaining({ variant_id: 12 }));

    fireEvent.click(byRole('Trắng'));
    fireEvent.click(byRole('512 GB'));
    expect(byRole('Đen')).toHaveProperty('disabled', true);
    expect(byRole('Mua ngay')).toHaveProperty('disabled', false);

    fireEvent.click(byRole('Thêm vào giỏ'));
    expect(mutateAsyncMock).toHaveBeenCalledTimes(2);
    expect(mutateAsyncMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ variant_id: 13 }),
    );
  });

  it('yêu cầu chọn đúng tổ hợp trước khi thêm vào giỏ', async () => {
    await renderPage(variants.slice(1));
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    const clearButtons = screen.getAllByRole('button', { name: 'Bỏ lựa chọn' });
    fireEvent.click(clearButtons[0] as HTMLElement);
    expect(byRole('Thêm vào giỏ')).toHaveProperty('disabled', true);
    expect(byRole('Mua ngay')).toHaveProperty('disabled', true);

    fireEvent.click(byRole('512 GB'));
    fireEvent.click(byRole('Trắng'));
    expect(byRole('Thêm vào giỏ')).toHaveProperty('disabled', false);

    fireEvent.click(byRole('Thêm vào giỏ'));
    expect(mutateAsyncMock).toHaveBeenCalledTimes(1);
    expect(mutateAsyncMock).toHaveBeenCalledWith(expect.objectContaining({ variant_id: 13 }));
  });

  it('không thêm vào giỏ hoặc mua ngay khi cửa hàng tạm dừng', async () => {
    tenantInfoMock.mockReturnValue({
      data: { data: { status: 'suspended', open_for_sales: false, notice: null } },
    });

    await renderPage(variants);
    const addButton = await screen.findByRole('button', { name: 'Thêm vào giỏ' });
    const buyButton = screen.getByRole('button', { name: 'Mua ngay' });

    expect(addButton).toHaveProperty('disabled', true);
    expect(buyButton).toHaveProperty('disabled', true);

    fireEvent.click(addButton);
    fireEvent.click(buyButton);

    expect(mutateAsyncMock).not.toHaveBeenCalled();
    expect(buyNowMock).not.toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('shows an unavailable variant as out of stock and blocks purchase', async () => {
    await renderPage([
      {
        id: 21,
        sku: 'OUT-OF-STOCK',
        price: 1000000,
        stock_quantity: 0,
        options_summary: {},
      },
    ]);
    const addButton = await screen.findByRole('button', { name: 'Thêm vào giỏ' });
    const buyButton = screen.getByRole('button', { name: 'Mua ngay' });

    expect(screen.getByText('Tạm hết hàng')).toBeTruthy();
    expect(addButton).toHaveProperty('disabled', true);
    expect(buyButton).toHaveProperty('disabled', true);

    fireEvent.click(addButton);
    fireEvent.click(buyButton);

    expect(mutateAsyncMock).not.toHaveBeenCalled();
    expect(buyNowMock).not.toHaveBeenCalled();
  });

  it('uses tenant palette tokens for product detail surfaces, actions and links', async () => {
    const product = {
      ...buildProduct(variants),
      brand: 'Test Brand',
      category: { id: 7, name: 'Điện thoại', slug: 'dien-thoai' },
      description: 'Mô tả chi tiết',
      specs: { 'Bảo hành': '12 tháng' },
      images: [{ media: { url: '/test-2.jpg' } }],
    };
    const { container } = await renderPageWithProduct(product);
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    const html = container.innerHTML;
    expect(html).not.toMatch(/\b(?:slate|gray|zinc|neutral|blue)-\d+/);
    expect(html).not.toMatch(/\b(?:bg-white|text-white|bg-black|text-black)\b/);
    expect(container.querySelector('.sf-canvas')).toBeTruthy();

    const brand = screen.getByText('Test Brand');
    expect(brand.className).toContain('bg-tenant-primary');
    expect(brand.className).toContain('text-tenant-primary-foreground');

    const homeLink = screen.getByRole('link', { name: /Trang chủ/ });
    expect(homeLink.className).toContain('hover:text-tenant-foreground');
    expect(homeLink.className).toContain('hover:underline');
    expect(homeLink.className).not.toContain('hover:text-tenant-primary');

    const addButton = byRole('Thêm vào giỏ');
    expect(addButton.className).toContain('bg-tenant-primary/10');
    expect(addButton.className).toContain('text-tenant-foreground');
    expect(addButton.className).not.toContain('text-tenant-primary');

    const buyButton = byRole('Mua ngay');
    expect(buyButton.className).toContain('bg-tenant-primary');
    expect(buyButton.className).toContain('text-tenant-primary-foreground');

    const stock = container.querySelector('.bg-emerald-50');
    expect(stock?.className).toContain('text-emerald-700');

    expect(container.querySelector('.prose')?.className).toContain('sf-muted');
    expect(screen.getByText('Bảo hành:').className).toContain('sf-muted');
  });

  it('keeps loading and not-found states on tenant tokens with readable status backing', async () => {
    (useProductQuery as Mock).mockReturnValue({ data: undefined, isLoading: true });
    (useCartQuery as Mock).mockReturnValue({ data: { data: { items: [] } } });
    (useAddCartItemMutation as Mock).mockReturnValue({
      isPending: false,
      mutateAsync: mutateAsyncMock,
    });
    (useBuyNowCheckout as Mock).mockReturnValue(buyNowMock);

    const loading = render(<ProductDetailFallback identifier="test-phone" />);
    const spinner = loading.container.querySelector('.animate-spin');
    expect(spinner?.getAttribute('class')).toContain('text-tenant-foreground');
    expect(loading.container.innerHTML).not.toMatch(/\b(?:slate|gray|zinc|neutral|blue)-\d+/);
    loading.unmount();

    (useProductQuery as Mock).mockReturnValue({ data: { data: null }, isLoading: false });
    const empty = render(<ProductDetailFallback identifier="test-phone" />);
    expect(empty.container.innerHTML).not.toMatch(/\b(?:slate|gray|zinc|neutral|blue)-\d+/);
    expect(screen.getByText(/Sản phẩm có thể đã bị xóa/).className).toContain('sf-muted');
    expect(empty.container.querySelector('.bg-rose-50')?.getAttribute('class')).toContain(
      'text-rose-600',
    );
    const backLink = screen.getByRole('link', { name: 'Quay lại cửa hàng' });
    expect(backLink.className).toContain('bg-tenant-primary');
    expect(backLink.className).toContain('text-tenant-primary-foreground');
  });

  it('uses mobile text sizes and touch targets on the fallback product page', async () => {
    const product = {
      ...buildProduct(variants),
      brand: 'Test Brand',
      category: { id: 7, name: 'Điện thoại', slug: 'dien-thoai' },
      description: 'Mô tả chi tiết',
      specs: { 'Bảo hành': '12 tháng' },
      images: [{ media: { url: '/test-2.jpg' } }],
    };
    const { container } = await renderPageWithProduct(product);
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.className).toContain('text-2xl');
    expect(heading.className).toContain('max-sm:break-words');

    const price = screen.getByText(/1\.000\.000/);
    expect(price.className).toContain('text-3xl');
    expect(price.className).toContain('max-sm:leading-tight');

    const option = byRole('Đen');
    expect(option.className).toContain('max-sm:min-h-12');
    expect(option.className).toContain('max-sm:min-w-12');
    expect(option.className).toContain('max-sm:text-base');
    expect(byRole('Bỏ lựa chọn').className).toContain('max-sm:min-h-11');

    const quantityButtons = screen
      .getAllByRole('button')
      .filter((button) => button.textContent === '-' || button.textContent === '+');
    expect(quantityButtons).toHaveLength(2);
    expect(quantityButtons[0]?.className).toContain('max-sm:h-12');
    expect(quantityButtons[0]?.className).toContain('max-sm:w-12');
    expect(quantityButtons[1]?.className).toContain('max-sm:h-12');
    expect(quantityButtons[1]?.className).toContain('max-sm:w-12');

    const addButton = byRole('Thêm vào giỏ');
    const buyButton = byRole('Mua ngay');
    expect(addButton.className).toContain('max-sm:min-h-14');
    expect(buyButton.className).toContain('max-sm:min-h-14');
    expect(addButton.className).toContain('max-sm:text-base');
    expect(buyButton.className).toContain('max-sm:text-base');

    expect(screen.getByText('Giao toàn quốc').parentElement?.parentElement?.className).toContain(
      'max-sm:text-sm',
    );
    expect(container.querySelector('.divide-y')?.className).toContain('max-sm:text-sm');

    fireEvent.click(byRole('Bỏ lựa chọn'));
    const placeholder = screen.getByText('Chọn phiên bản để xem giá');
    expect(placeholder.className).toContain('text-3xl');
    expect(placeholder.className).toContain('max-sm:text-base');
  });
});